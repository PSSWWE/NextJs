import type { NextRequest } from "next/server";
import type ExcelJS from "exceljs";
import type { ZodType } from "zod";
import { Country } from "country-state-city";
import * as i18nCountries from "i18n-iso-countries";
import enLocale from "i18n-iso-countries/langs/en.json";
import { PDFParse } from "pdf-parse";
import { CanvasFactory } from "pdf-parse/worker";
import { prisma } from "@/lib/prisma";
import { getFirstWorksheet, parseCsvWorkbook, parseWorkbook, sheetToMatrix } from "@/lib/excel";
import { money } from "@/lib/core/format";
import { orgData, orgWhere } from "@/lib/core/tenant";
import type { SessionPayload } from "@/lib/core/auth";
import { createHandler, fail, HttpError, ok, verifyCallerPassword, type RateLimitOption } from "@/lib/api/handler";
import { checkBranchLimit } from "@/lib/billing/usage";
import { ensureZoneIsActiveColumn } from "@/lib/rates/zoneSchemaGuard";
import {
  getServiceDeliveryTimesMap,
  resolveServiceDeliveryTime,
} from "@/lib/rates/serviceDeliveryTimes";
import {
  appliesForDelivery,
  appliesForPickup,
  formatServiceTierSurcharge,
  mergeSurchargeValues,
  normalizeSurchargeValue,
  parseServiceTierSurcharge,
} from "@/lib/remoteAreas/remoteAreaUtils";
import { lookupVendorRate } from "@/lib/server/ledger";

export interface RemoteAreaParseDiagnostics {
  detectedSurchargeColumns: boolean;
  detectedTierColumns: boolean;
  headerPreview: string[];
  withOriginCount: number;
  withDestinationCount: number;
  withSurchargeCount: number;
  withTieredCount: number;
}

export interface RemoteAreaEntry {
  company: string;
  country: string;
  iataCode: string;
  low: string;
  high: string;
  city: string | null;
  originSurcharge: string | null;
  destinationSurcharge: string | null;
  filename: string;
}
export interface ParsedRateEntry {
  weight: number; vendor: string; service: string; zone: string; price: number; docType: string;
}
export interface ParsedZoneEntry {
  code: string; country: string; zone: string; service: string; phoneCode: string;
}
export interface ParsedFixedChargeEntry { weight: number; fixedCharge: number }
export interface RemoteAreaRecord {
  country?: string | null;
  iataCode?: string | null;
  low?: string | null;
  high?: string | null;
  city?: string | null;
  originSurcharge?: string | null;
  destinationSurcharge?: string | null;
  company?: string | null;
}

export const EXCEL_MIME_TYPES = [
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
];
export const isExcelMime = (file: File): boolean => EXCEL_MIME_TYPES.includes(file.type);

// ─── Country Normalization Cache ─────────────────────────────────────────────

const NOT_COUNTRY_WORDS = new Set(
  "LIST REMOTE AREA BY COUNTRY EFFECTIVE DATE DEFINED POST CODE CODES TOWN TOWNS PICKUP DELIVERY WOULD ATTRACT SURCHARGE REFER SERVICE GUIDE IMPORT EXPRESS SHIPMENTS SAME DIFFICULT SERVE CURRENCY PLEASE THE A AN OF AND OR IN TO FOR IS AS".split(" ")
);
const NOT_DATA_TOKENS = new Set(
  "REMOTE AREA LIST 2025 OF THE A AN ONE WOULD ATTRACT SURCHARGE REFER SERVICE GUIDE AMOUNT LOCAL CURRENCY IN AS OR AND TO FOR FROM SAME POST CODES TOWNS DELIVERY PICKUP IMPORT EXPRESS SHIPMENTS DEFINED ABSENCE SUBURB TOWN NAME DIFFICULT SERVE FOLLOWING PLEASE PAGE".split(" ")
);
const CUSTOM_COUNTRY_SYNONYMS = [
  "BAHAMAS", "GAMBIA", "USA", "US", "UNITED STATES", "UK", "UNITED KINGDOM", "UAE", "VIETNAM", "RUSSIA",
  "SYRIA", "SOUTH KOREA", "KOREA", "MOLDOVA", "TANZANIA", "VENEZUELA", "BOLIVIA", "BRUNEI", "IRAN", "LAOS",
  "MICRONESIA", "CZECH REPUBLIC", "SWAZILAND", "DR CONGO", "CONGO", "IVORY COAST",
];

let cachedCountryNames: Set<string> | null = null;

function getCountryNamesUpper(): Set<string> {
  if (cachedCountryNames) return cachedCountryNames;
  const set = new Set<string>(CUSTOM_COUNTRY_SYNONYMS);
  try { i18nCountries.registerLocale(enLocale); } catch { /* already registered */ }
  const add = (raw: string) => { const u = raw.toUpperCase(); set.add(u); set.add(u.replace(/[,.]/g, "")); };
  for (const c of Country.getAllCountries()) add(c.name);
  try {
    for (const val of Object.values(i18nCountries.getNames("en"))) {
      for (const n of Array.isArray(val) ? val : [val]) add(String(n));
    }
  } catch { /* ignore */ }
  for (const name of Array.from(set)) {
    if (name.startsWith("THE ")) set.add(name.slice(4));
    if (name.includes("REPUBLIC OF ")) set.add(name.replace("REPUBLIC OF ", ""));
    if (name.includes(",")) set.add(name.split(",")[0].trim());
    if (name.includes("(")) set.add(name.split("(")[0].trim());
  }
  return (cachedCountryNames = set);
}

const isKnownCountry = (raw: string): boolean => {
  const upper = raw.toUpperCase().replace(/[,.]/g, "");
  return getCountryNamesUpper().has(upper) && !NOT_COUNTRY_WORDS.has(upper);
};

// ─── Remote Area Parsing (PDF / Standard Excel & CSV / DHL Excel) ────────────

const COMPANY_STRIP = [/remote[-_\s]?areas?/i, /remote/i, /areas?/i, /lookup/i, /data/i, /list/i];

export function extractCompanyName(filename: string): string {
  const base = filename.replace(/\.(xlsx|xls|pdf|csv)$/i, "");
  let cleaned = base;
  for (const p of COMPANY_STRIP) cleaned = cleaned.replace(p, "");
  cleaned = cleaned.replace(/[-_\s]+/g, " ").trim();
  return cleaned || base || "Unknown";
}

function preprocessPdfTokens(tokens: string[]): string[] {
  const pass1: string[] = [];
  for (let i = 0; i < tokens.length; ) {
    if (/^[A-Za-z]\d[A-Za-z]$/.test(tokens[i]) && i + 1 < tokens.length && /^\d[A-Za-z0-9]{2}$/.test(tokens[i + 1])) {
      pass1.push(`${tokens[i]} ${tokens[i + 1]}`);
      i += 2;
    } else pass1.push(tokens[i++]);
  }
  const out: string[] = [];
  for (let i = 0; i < pass1.length; ) {
    if (out.length > 0 && (pass1[i] === "-" || pass1[i] === "–") && i + 1 < pass1.length) {
      out.push(`${out.pop()!}-${pass1[i + 1]}`);
      i += 2;
    } else out.push(pass1[i++]);
  }
  return out;
}

const PDF_SKIP_PHRASES = [
  "remote area by country", "effective date", "a remote area is defined",
  "please refer to your service guide", "remote area list", "surcharge amount in local currency",
];

async function parseDhlStylePdf(buffer: Buffer, company: string, filename: string): Promise<RemoteAreaEntry[]> {
  const parser = new PDFParse({ data: buffer, CanvasFactory });
  const result = await parser.getText();
  await parser.destroy();
  const text = (result?.text ?? "").replace(/(\d+)\s*[-–]\s*(\d+)/g, "$1-$2");

  const countries = getCountryNamesUpper();
  const isHeader = (t: string) => NOT_DATA_TOKENS.has(t.toUpperCase().replace(/[,.]/g, ""));
  const isZipOrRange = (t: string) => /[-–]/.test(t) || /^[\d.]+$/.test(t) || /^[A-Za-z0-9\s]+$/.test(t);
  const parsed: RemoteAreaEntry[] = [];
  let currentCountry = "";
  const push = (low: string, high: string, city: string | null = null) =>
    parsed.push({
      company,
      country: currentCountry,
      iataCode: currentCountry,
      low,
      high,
      city,
      originSurcharge: null,
      destinationSurcharge: null,
      filename,
    });

  for (const line of text.split(/\r?\n/)) {
    const l = line.toLowerCase().trim();
    if (!l || PDF_SKIP_PHRASES.some((p) => l.includes(p)) || (/^(\d{4}\s+)?\d{1,3}$/.test(l) && l.length <= 5) || /^remote\s*area\s*list\s*\d*$/i.test(l)) continue;

    const tokens = preprocessPdfTokens(line.trim().split(/\s+/).filter(Boolean));
    if (tokens.length === 0) continue;
    if (isKnownCountry(tokens[0])) currentCountry = tokens.shift()!.toUpperCase().replace(/[,.]/g, "");
    if (!currentCountry) continue;

    for (let i = 0; i < tokens.length; ) {
      const token = tokens[i];
      if (token === "-" || token === "–") { i += 1; continue; }
      const range = token.match(/^(.+?)\s*[-–]\s*(.+)$/);
      if (range) {
        const low = range[1].trim(), high = range[2].trim();
        if (low && high && !isHeader(low) && !isHeader(high)) push(low, high);
        i += 1;
      } else if (/^[\d.]+$/.test(token) || /^[A-Za-z0-9\s]+$/.test(token)) {
        if (!isHeader(token)) push(token, token);
        i += 1;
      } else {
        const parts = [token];
        i += 1;
        while (i < tokens.length && !isZipOrRange(tokens[i]) && !countries.has(tokens[i].toUpperCase())) parts.push(tokens[i++]);
        const city = parts.filter((p) => !isHeader(p)).join(" ").replace(/[,.]/g, "").trim();
        if (city && !/^\d{1,4}$/.test(city)) push("0", "0", city);
      }
    }
  }
  return parsed;
}

function parseDhlStyleExcel(workbook: ExcelJS.Workbook, company: string, filename: string): RemoteAreaEntry[] {
  const result: RemoteAreaEntry[] = [];
  for (const sheet of workbook.worksheets) {
    const raw = sheetToMatrix(sheet);
    const maxCols = raw.reduce((m, r) => Math.max(m, r.length), 0);
    for (let col = 0; col < maxCols; col++) {
      let currentCountry = "";
      for (const row of raw) {
        const rawCell = row[col];
        if (rawCell === undefined || rawCell === null || rawCell === "") continue;
        const val = String(rawCell).trim();
        const l = val.toLowerCase();
        if (!val || l.includes("remote area") || l.includes("effective date") || l.includes("please refer")) continue;
        if (isKnownCountry(val)) { currentCountry = val.toUpperCase().replace(/[,.]/g, ""); continue; }
        if (!currentCountry) continue;

        const range = val.match(/^([A-Za-z0-9.\s]+?)\s*[-–]\s*([A-Za-z0-9.\s]+)$/);
        const base = {
          company,
          country: currentCountry,
          iataCode: currentCountry,
          originSurcharge: null,
          destinationSurcharge: null,
          filename,
        };
        if (range) result.push({ ...base, low: range[1].trim(), high: range[2].trim(), city: null });
        else if (typeof rawCell === "number" || /^[\d.]+$/.test(val) || /^[A-Za-z0-9\s]+$/.test(val)) result.push({ ...base, low: val, high: val, city: null });
        else result.push({ ...base, low: "0", high: "0", city: val });
      }
    }
  }
  return result;
}

function normalizeHeaderCell(cell: unknown): string {
  return String(cell ?? "").toLowerCase().replace(/\s+/g, " ").trim();
}

function isProseHeaderCell(norm: string): boolean {
  return (
    !norm ||
    norm.length > 60 ||
    norm.includes("will apply") ||
    norm.includes("listed below") ||
    norm.includes("if the ")
  );
}

function findHeaderCol(
  headers: string[],
  terms: string[],
  excludeTerms: string[] = []
): number {
  const normalized = headers.map(normalizeHeaderCell);
  for (const term of terms) {
    const exactIdx = normalized.findIndex(
      (cell) => !isProseHeaderCell(cell) && cell === term
    );
    if (exactIdx !== -1) return exactIdx;
  }
  for (const term of terms) {
    const partialIdx = normalized.findIndex(
      (cell) =>
        !isProseHeaderCell(cell) &&
        cell.includes(term) &&
        !excludeTerms.some((ex) => cell.includes(ex))
    );
    if (partialIdx !== -1) return partialIdx;
  }
  return -1;
}

function isSurchargeGroupHeader(norm: string): boolean {
  if (isProseHeaderCell(norm)) return false;
  return (
    norm.includes("origin") ||
    norm.includes("destination") ||
    norm.includes("dest surcharge") ||
    norm.includes("pickup") ||
    norm.includes("delivery") ||
    /\bopa\b/.test(norm) ||
    /\boda\b/.test(norm) ||
    norm.includes("out of pickup") ||
    norm.includes("out-of-pickup") ||
    norm.includes("out of delivery") ||
    norm.includes("out-of-delivery")
  );
}

function isServiceTierSubHeader(norm: string): boolean {
  if (!norm) return false;
  return norm.includes("parcel") || norm.includes("freight");
}

function isRowMostlyBlank(row?: unknown[]): boolean {
  if (!row || row.length === 0) return true;
  return row.every((c) => !String(c ?? "").trim());
}

function hasAnyGroupHeader(row?: unknown[]): boolean {
  if (!row || row.length === 0) return false;
  return row.some((c) => isSurchargeGroupHeader(normalizeHeaderCell(c)));
}

function combineGroupedHeaders(currentRow: unknown[], prevRow?: unknown[]): string[] {
  const cur = currentRow.map((c) => String(c ?? ""));
  if (!prevRow || prevRow.length === 0) return cur;

  const out = [...cur];
  let activeGroup = "";
  for (let col = 0; col < cur.length; col++) {
    const rawGroup = String(prevRow[col] ?? "").trim();
    const normGroup = normalizeHeaderCell(rawGroup);
    const rawSub = String(cur[col] ?? "").trim();
    const normSub = normalizeHeaderCell(rawSub);

    if (isSurchargeGroupHeader(normGroup)) {
      activeGroup = rawGroup;
    } else if (rawGroup && !isServiceTierSubHeader(normSub)) {
      activeGroup = "";
    }

    if (isServiceTierSubHeader(normSub) && activeGroup) {
      out[col] = `${activeGroup} ${rawSub}`;
    } else if (!isServiceTierSubHeader(normSub)) {
      activeGroup = "";
    }
  }
  return out;
}

function resolveHeaderRow(
  raw: unknown[][],
  i: number
): { headers: string[]; dataStartIdx: number } {
  const currentRow = raw[i] ?? [];
  let headers = currentRow.map((c) => String(c ?? ""));
  let dataStartIdx = i + 1;

  // Group row directly above, or separated by a blank row (common in FedEx sheets).
  const prevRow =
    i > 0 && hasAnyGroupHeader(raw[i - 1])
      ? raw[i - 1]
      : i > 1 && isRowMostlyBlank(raw[i - 1]) && hasAnyGroupHeader(raw[i - 2])
        ? raw[i - 2]
        : undefined;
  if (prevRow) {
    headers = combineGroupedHeaders(currentRow, prevRow);
  }

  // Inverted 2-row header: current row carries Country + Origin/Destination groups,
  // and next row carries Parcel / Freight sub-headers with empty (or merged) Country.
  const nextRow = i + 1 < raw.length ? raw[i + 1] : undefined;
  if (nextRow && hasAnyGroupHeader(currentRow)) {
    const nextHasServiceSub = nextRow.some((c) =>
      isServiceTierSubHeader(normalizeHeaderCell(c))
    );
    if (nextHasServiceSub) {
      const curCols = detectRemoteAreaColumns(headers);
      const curCountryNorm =
        curCols.countryIdx === -1 ? "" : normalizeHeaderCell(currentRow[curCols.countryIdx]);
      const nextCountryNorm =
        curCols.countryIdx === -1 ? "" : normalizeHeaderCell(nextRow[curCols.countryIdx]);
      const nextCountryOk =
        !nextCountryNorm || (curCountryNorm !== "" && nextCountryNorm === curCountryNorm);
      if (nextCountryOk) {
        const mergedNext = combineGroupedHeaders(nextRow, currentRow);
        const combined = [...headers];
        const maxLen = Math.max(combined.length, mergedNext.length);
        for (let col = 0; col < maxLen; col++) {
          const sub = normalizeHeaderCell(nextRow[col]);
          if (isServiceTierSubHeader(sub) && mergedNext[col]) {
            combined[col] = mergedNext[col];
          }
        }
        headers = combined;
        dataStartIdx = i + 2;
      }
    }
  }

  return { headers, dataStartIdx };
}

function detectRemoteAreaColumns(headers: string[]) {
  const countryIdx = findHeaderCol(
    headers,
    ["country or territory", "country name", "country", "territory"],
    ["code", "iso", "iata"]
  );
  const countryFallbackIdx =
    countryIdx !== -1 ? countryIdx : findHeaderCol(headers, ["country code"]);
  const iataIdx = findHeaderCol(
    headers,
    ["iata code", "iata", "country code", "iso code", "iso2", "iso3", "iso", "territory code"],
    ["postal", "zip", "surcharge"]
  );
  const lowIdx = findHeaderCol(
    headers,
    [
      "low postal code",
      "postal code low",
      "low postal",
      "postal low",
      "low zip",
      "zip low",
      "from postal code",
      "start postal code",
      "low",
      "postal code",
      "zip code",
      "postal",
      "zip",
    ],
    ["high", "end", "to postal", "surcharge", "country"]
  );
  const highIdx = findHeaderCol(
    headers,
    [
      "high postal code",
      "postal code high",
      "high postal",
      "postal high",
      "high zip",
      "zip high",
      "to postal code",
      "end postal code",
      "high",
    ],
    ["low", "start", "from postal", "surcharge", "country"]
  );
  const cityIdx = findHeaderCol(
    headers,
    ["city name", "city", "town name", "town", "suburb"],
    ["surcharge", "postal", "zip", "country"]
  );

  // Detect FedEx-style 2-tier Parcel / Freight columns under Origin / Destination / OPA / ODA
  const normalized = headers.map(normalizeHeaderCell);
  const matchesDirTerm = (cell: string, term: string) =>
    term.length <= 3 ? new RegExp(`\\b${term}\\b`, "i").test(cell) : cell.includes(term);
  const findTierCol = (dirTerms: string[], excludeDirTerms: string[], serviceTerm: string) =>
    normalized.findIndex(
      (cell) =>
        !isProseHeaderCell(cell) &&
        cell.includes(serviceTerm) &&
        dirTerms.some((d) => matchesDirTerm(cell, d)) &&
        !excludeDirTerms.some((e) => matchesDirTerm(cell, e))
    );

  const originDirTerms = ["origin", "pickup", "opa", "out of pickup", "out-of-pickup"];
  const destDirTerms = ["destination", "dest", "delivery", "oda", "out of delivery", "out-of-delivery"];

  const originParcelIdx = findTierCol(originDirTerms, destDirTerms, "parcel");
  const originFreightIdx = findTierCol(originDirTerms, destDirTerms, "freight");
  const destParcelIdx = findTierCol(destDirTerms, originDirTerms, "parcel");
  const destFreightIdx = findTierCol(destDirTerms, originDirTerms, "freight");

  const originSurchargeIdx = findHeaderCol(
    headers,
    [
      "origin surcharge",
      "origin area surcharge",
      "origin tier",
      "pickup surcharge",
      "pickup tier",
      "opa surcharge",
      "opa tier",
      "origin extended",
      "origin remote",
      "origin",
    ],
    ["country", "postal", "zip", "city", "code", "destination", "dest", "delivery", "oda", "parcel", "freight"]
  );
  const destinationSurchargeIdx = findHeaderCol(
    headers,
    [
      "destination surcharge",
      "destination area surcharge",
      "destination tier",
      "delivery surcharge",
      "delivery tier",
      "dest surcharge",
      "oda surcharge",
      "oda tier",
      "destination extended",
      "destination remote",
      "destination",
    ],
    ["country", "postal", "zip", "city", "code", "origin", "pickup", "opa", "parcel", "freight"]
  );
  const companyIdx = findHeaderCol(headers, ["company name", "company", "carrier"]);

  return {
    countryIdx: countryFallbackIdx,
    iataIdx,
    lowIdx: lowIdx === highIdx ? -1 : lowIdx,
    highIdx,
    cityIdx,
    originSurchargeIdx,
    destinationSurchargeIdx,
    originParcelIdx,
    originFreightIdx,
    destParcelIdx,
    destFreightIdx,
    companyIdx,
  };
}

function resolveCountryCode(country: string): string {
  const trimmed = country.trim();
  const lower = trimmed.toLowerCase();
  const match = Country.getAllCountries().find(
    (c) => c.isoCode.toLowerCase() === lower || c.name.toLowerCase() === lower
  );
  return match?.isoCode || trimmed.slice(0, 3).toUpperCase();
}

function buildRemoteAreaDedupKey(entry: {
  company: string;
  country: string;
  iataCode: string;
  low: string;
  high: string;
  city: string | null;
}): string {
  const normPostalKey = (v: string) => {
    const t = v.trim().toUpperCase().replace(/\s+/g, " ");
    return /^\d+$/.test(t) ? t.replace(/^0+(\d)/, "$1") : t;
  };
  return [
    entry.company.trim().toLowerCase(),
    entry.country.trim().toLowerCase(),
    entry.iataCode.trim().toLowerCase(),
    normPostalKey(entry.low),
    normPostalKey(entry.high),
    (entry.city ?? "").trim().toLowerCase(),
  ].join("|");
}

function appendOrMergeRemoteAreaEntry(
  entries: RemoteAreaEntry[],
  indexByKey: Map<string, number>,
  entry: RemoteAreaEntry
): void {
  const key = buildRemoteAreaDedupKey(entry);
  const existingIdx = indexByKey.get(key);
  if (existingIdx === undefined) {
    indexByKey.set(key, entries.length);
    entries.push(entry);
    return;
  }
  const existing = entries[existingIdx];
  existing.originSurcharge = mergeSurchargeValues(
    existing.originSurcharge,
    entry.originSurcharge
  );
  existing.destinationSurcharge = mergeSurchargeValues(
    existing.destinationSurcharge,
    entry.destinationSurcharge
  );
  // Prefer zero-padded display form when merging e.g. "2539" with "02539".
  if (entry.low.length > existing.low.length) existing.low = entry.low;
  if (entry.high.length > existing.high.length) existing.high = entry.high;
}

export async function parseRemoteAreaFile(
  buffer: Buffer,
  filename: string,
  opts: { isPdf: boolean; isCsv: boolean; companyOverride?: string }
): Promise<{ company: string; entries: RemoteAreaEntry[]; diagnostics?: RemoteAreaParseDiagnostics }> {
  const company = opts.companyOverride?.trim() || extractCompanyName(filename);
  if (opts.isPdf) return { company, entries: await parseDhlStylePdf(buffer, company, filename) };

  const workbook = opts.isCsv ? await parseCsvWorkbook(buffer) : await parseWorkbook(buffer);
  const entries: RemoteAreaEntry[] = [];
  const entryIndexByKey = new Map<string, number>();
  let standardCount = 0;
  let detectedSurchargeColumns = false;
  let detectedTierColumns = false;
  let headerPreview: string[] = [];

  for (const sheet of workbook.worksheets) {
    const raw = sheetToMatrix(sheet);
    if (raw.length === 0) continue;

    // Scan up to 30 rows to skip UPS/carrier definition prose above the actual column headers.
    let bestDataStartIdx = -1;
    let bestScore = 0;
    let bestCols: ReturnType<typeof detectRemoteAreaColumns> | null = null;
    let bestHeaders: string[] = [];

    for (let i = 0; i < Math.min(30, raw.length); i++) {
      const { headers, dataStartIdx } = resolveHeaderRow(raw, i);
      const cols = detectRemoteAreaColumns(headers);
      if (cols.countryIdx === -1) continue;
      const otherHits = [
        cols.iataIdx,
        cols.lowIdx,
        cols.highIdx,
        cols.cityIdx,
        cols.originSurchargeIdx,
        cols.destinationSurchargeIdx,
        cols.originParcelIdx,
        cols.originFreightIdx,
        cols.destParcelIdx,
        cols.destFreightIdx,
      ].filter((idx) => idx !== -1).length;
      if (otherHits === 0) continue;
      const surchargeHits = [
        cols.originSurchargeIdx,
        cols.destinationSurchargeIdx,
        cols.originParcelIdx,
        cols.originFreightIdx,
        cols.destParcelIdx,
        cols.destFreightIdx,
      ].filter((idx) => idx !== -1).length;
      const score = 1 + otherHits + surchargeHits;
      if (score > bestScore) {
        bestScore = score;
        bestDataStartIdx = dataStartIdx;
        bestCols = cols;
        bestHeaders = headers;
      }
    }

    if (bestDataStartIdx === -1 || !bestCols) continue;

    const {
      countryIdx,
      iataIdx,
      lowIdx,
      highIdx,
      cityIdx,
      originSurchargeIdx,
      destinationSurchargeIdx,
      originParcelIdx,
      originFreightIdx,
      destParcelIdx,
      destFreightIdx,
      companyIdx,
    } = bestCols;
    const hasOriginTiers = originParcelIdx !== -1 || originFreightIdx !== -1;
    const hasDestTiers = destParcelIdx !== -1 || destFreightIdx !== -1;
    const hasSurchargeCols =
      originSurchargeIdx !== -1 ||
      destinationSurchargeIdx !== -1 ||
      hasOriginTiers ||
      hasDestTiers;

    if (hasSurchargeCols) detectedSurchargeColumns = true;
    if (hasOriginTiers || hasDestTiers) detectedTierColumns = true;
    if (headerPreview.length === 0) {
      headerPreview = bestHeaders
        .map((h) => String(h ?? "").replace(/\s+/g, " ").trim())
        .filter(Boolean)
        .slice(0, 12);
    }

    for (let i = bestDataStartIdx; i < raw.length; i++) {
      const row = raw[i];
      if (!row?.length) continue;
      const country = String(row[countryIdx] ?? "").trim();
      if (!country || isProseHeaderCell(normalizeHeaderCell(country))) continue;

      const rawLow = lowIdx !== -1 ? String(row[lowIdx] ?? "").trim() : "";
      const rawHigh = highIdx !== -1 ? String(row[highIdx] ?? "").trim() : "";
      const city = cityIdx !== -1 ? String(row[cityIdx] ?? "").trim() : null;
      const hasPostalData = Boolean((rawLow && rawLow !== "0") || (rawHigh && rawHigh !== "0"));
      const hasCityData = Boolean(city && city.toLowerCase() !== "null");
      if (!hasPostalData && !hasCityData) continue;

      const rowCompany =
        opts.companyOverride?.trim() ||
        (companyIdx !== -1 ? String(row[companyIdx] ?? "").trim() : "") ||
        company;

      const originSurcharge = hasOriginTiers
        ? formatServiceTierSurcharge(
            originParcelIdx !== -1 ? row[originParcelIdx] : null,
            originFreightIdx !== -1 ? row[originFreightIdx] : null
          )
        : originSurchargeIdx !== -1
          ? normalizeSurchargeValue(row[originSurchargeIdx])
          : null;
      const destinationSurcharge = hasDestTiers
        ? formatServiceTierSurcharge(
            destParcelIdx !== -1 ? row[destParcelIdx] : null,
            destFreightIdx !== -1 ? row[destFreightIdx] : null
          )
        : destinationSurchargeIdx !== -1
          ? normalizeSurchargeValue(row[destinationSurchargeIdx])
          : null;

      // UPS rule: when surcharge columns are present, only rows with an origin and/or
      // destination surcharge listed actually trigger a pickup or delivery surcharge.
      // FedEx rule: apply the same filter when 2-tier Parcel/Freight columns are present
      // (preserving legacy FedEx rows without surcharge values in mixed-carrier templates).
      const upperCompany = rowCompany.toUpperCase();
      const shouldFilterBlankSurcharge =
        (hasSurchargeCols && upperCompany.includes("UPS")) ||
        ((hasOriginTiers || hasDestTiers) && upperCompany.includes("FEDEX"));
      if (shouldFilterBlankSurcharge && !originSurcharge && !destinationSurcharge) {
        continue;
      }

      const rawIata = iataIdx !== -1 ? String(row[iataIdx] ?? "").trim() : "";
      const iataCode = rawIata || resolveCountryCode(country);

      appendOrMergeRemoteAreaEntry(entries, entryIndexByKey, {
        company: rowCompany,
        country,
        iataCode,
        low: hasPostalData ? rawLow || rawHigh : "0",
        high: hasPostalData ? rawHigh || rawLow : "0",
        city: hasCityData ? city : null,
        originSurcharge,
        destinationSurcharge,
        filename,
      });
      standardCount++;
    }
  }
  if (standardCount === 0) entries.push(...parseDhlStyleExcel(workbook, company, filename));

  let withOriginCount = 0;
  let withDestinationCount = 0;
  let withSurchargeCount = 0;
  let withTieredCount = 0;
  for (const e of entries) {
    const hasOrigin = Boolean(e.originSurcharge);
    const hasDest = Boolean(e.destinationSurcharge);
    if (hasOrigin) withOriginCount++;
    if (hasDest) withDestinationCount++;
    if (hasOrigin || hasDest) withSurchargeCount++;
    if (
      parseServiceTierSurcharge(e.originSurcharge).hasServiceTiers ||
      parseServiceTierSurcharge(e.destinationSurcharge).hasServiceTiers
    ) {
      withTieredCount++;
    }
  }

  return {
    company,
    entries,
    diagnostics: {
      detectedSurchargeColumns,
      detectedTierColumns,
      headerPreview,
      withOriginCount,
      withDestinationCount,
      withSurchargeCount,
      withTieredCount,
    },
  };
}

// ─── Remote-Area Matching Helper ─────────────────────────────────────────────

export function computeRemoteAreaStatus(
  remoteAreas: RemoteAreaRecord[],
  country: string,
  city?: string | null,
  zip?: string | null,
  opts?: { scope?: "any" | "delivery" | "pickup" }
): { isRemote: boolean; companies: string[] } {
  if (!country) return { isRemote: false, companies: [] };
  const scope = opts?.scope ?? "any";
  const nameLower = (Country.getCountryByCode(country)?.name || country).toLowerCase();
  const codeLower = country.toLowerCase();

  let matching = remoteAreas.filter((a) => {
    const ac = (a.country?.toLowerCase() || "").trim();
    const ai = (a.iataCode?.toLowerCase() || "").trim();
    return ac === codeLower || ac === nameLower || ai === codeLower || ac.includes(nameLower) || nameLower.includes(ac);
  });
  if (!matching.length) matching = remoteAreas.filter((a) => (a.iataCode?.toLowerCase() || "").trim() === codeLower);
  if (!matching.length) return { isRemote: false, companies: [] };

  const inScope = (a: RemoteAreaRecord) => {
    if (scope === "delivery") return appliesForDelivery(a);
    if (scope === "pickup") return appliesForPickup(a);
    return true;
  };

  const matched = new Set<string>();
  const zipTrim = zip?.trim();
  if (zipTrim) {
    const zipNum = parseFloat(zipTrim);
    for (const a of matching) {
      if (!a.company || !inScope(a)) continue;
      const lowStr = String(a.low ?? "").trim(), highStr = String(a.high ?? "").trim();
      if (!Number.isNaN(zipNum)) {
        const low = parseFloat(lowStr), high = parseFloat(highStr);
        if (!Number.isNaN(low) && !Number.isNaN(high) && zipNum >= low && zipNum <= high) { matched.add(a.company); continue; }
      }
      if (lowStr.includes(zipTrim) || highStr.includes(zipTrim)) matched.add(a.company);
    }
  }
  const cityLower = city?.trim().toLowerCase();
  if (cityLower) {
    for (const a of matching) {
      if (a.company && inScope(a) && a.city?.toLowerCase() === cityLower) matched.add(a.company);
    }
  }
  const companies = Array.from(matched);
  return { isRemote: companies.length > 0, companies };
}

export const formatRemoteCompanies = (companies: string[]): string | null =>
  companies.length > 0 ? JSON.stringify(companies) : null;

// ─── Rate / Zone / Fixed-Charge Excel Parsers ────────────────────────────────

const DOC_SECTION_MAP: Record<string, string> = {
  document: "Document", "non document": "Non Document", "fedex pak": "FedEx Pak", envelope: "Envelope",
};
const extractZoneLabel = (h: string): string =>
  (h.match(/Zone\s*(\d+[A-Za-z]?)/i) || h.match(/(\d+[A-Za-z]?)/))?.[1] || "";

export async function parseRatesWorkbook(buffer: Buffer, vendor: string, service: string): Promise<ParsedRateEntry[]> {
  const sheet = getFirstWorksheet(await parseWorkbook(buffer));
  const raw = sheet ? sheetToMatrix(sheet) : [];
  const parsed: ParsedRateEntry[] = [];
  let docType = "", weightIdx = -1;
  let zoneCols: { zoneStr: string; index: number }[] = [];

  for (const row of raw) {
    if (!row || row.every((c) => c === null || c === undefined || c === "")) continue;
    const first = String(row[0] ?? "").trim().toLowerCase();
    if (DOC_SECTION_MAP[first]) { docType = DOC_SECTION_MAP[first]; weightIdx = -1; zoneCols = []; continue; }

    if (row.some((c) => typeof c === "string" && (c.toLowerCase().includes("weight") || c.toLowerCase().includes("zone")))) {
      const headers = row.map((c) => String(c ?? "").trim());
      weightIdx = headers.findIndex((h) => h.toLowerCase().includes("weight"));
      zoneCols = headers
        .map((header, index) => ({ header, index }))
        .filter(({ header }) => header.toLowerCase().includes("zone") && /\d+/.test(header))
        .sort((a, b) => {
          const an = extractZoneLabel(a.header), bn = extractZoneLabel(b.header);
          return (parseInt(an.replace(/\D/g, "") || "0", 10) - parseInt(bn.replace(/\D/g, "") || "0", 10)) || an.localeCompare(bn, undefined, { numeric: true });
        })
        .map(({ header, index }) => ({ zoneStr: extractZoneLabel(header) || header.replace(/^Zone\s*/i, "").trim() || header, index }));
      continue;
    }

    if (!docType || weightIdx === -1 || !zoneCols.length) continue;
    const weight = parseFloat(String(row[weightIdx] ?? ""));
    if (Number.isNaN(weight)) continue;

    for (const { zoneStr, index } of zoneCols) {
      const cell = row[index];
      if (cell === null || cell === undefined || cell === "") continue;
      const price = parseFloat(typeof cell === "string" ? cell.replace(/,/g, "") : String(cell));
      if (!Number.isNaN(price)) parsed.push({ docType, weight, vendor, service, zone: zoneStr, price: Math.round(price) });
    }
  }
  return parsed;
}

export async function parseZonesWorkbook(buffer: Buffer, service: string): Promise<ParsedZoneEntry[]> {
  const sheet = getFirstWorksheet(await parseWorkbook(buffer));
  const raw = sheet ? sheetToMatrix(sheet, { defval: "" }) : [];
  const maxCol = raw[0]?.length ?? 0;
  const countryByLower = new Map(Country.getAllCountries().map((c) => [c.name.toLowerCase(), c]));
  const svc = service.toLowerCase();
  const parsed: ParsedZoneEntry[] = [];

  for (let col = 0; col < maxCol; col++) {
    let zoneName = String(raw[0]?.[col] ?? "").trim().replace(/\s+/g, " ");
    if (!zoneName && raw[1]) zoneName = String(raw[1][col] ?? "").trim().replace(/\s+/g, " ");
    if (!zoneName || !(/^Zone\s*\d+[A-Za-z]?$/i.test(zoneName) || /^\d+[A-Za-z]?$/.test(zoneName) || zoneName.toLowerCase().startsWith("zone"))) continue;
    if (/^\d+[A-Za-z]?$/.test(zoneName)) zoneName = `Zone ${zoneName}`;

    for (let r = 1; r < raw.length; r++) {
      const country = String(raw[r]?.[col] ?? "").trim();
      if (!country) continue;
      const hit = countryByLower.get(country.toLowerCase());
      parsed.push({ code: hit?.isoCode || "", country, zone: zoneName, service: svc, phoneCode: hit?.phonecode || "" });
    }
  }
  return parsed;
}

export async function parseFixedChargesWorkbook(buffer: Buffer): Promise<ParsedFixedChargeEntry[]> {
  const sheet = getFirstWorksheet(await parseWorkbook(buffer));
  const raw = sheet ? sheetToMatrix(sheet) : [];
  const entries: ParsedFixedChargeEntry[] = [];
  for (let i = 1; i < raw.length; i++) {
    const row = raw[i];
    if (!row || row.length < 2 || row.every((c) => c === null || c === undefined || c === "")) continue;
    const weight = parseFloat(String(row[0])), fixedCharge = parseFloat(String(row[1]));
    if (!Number.isNaN(weight) && !Number.isNaN(fixedCharge)) entries.push({ weight, fixedCharge });
  }
  return entries;
}

export async function upsertRateFilename(
  organizationId: number, vendor: string, service: string, fileType: "rate" | "zone", filename: string, uploadedAt = new Date()
): Promise<void> {
  await prisma.filename
    .upsert({
      where: { organizationId_vendor_service_fileType: { organizationId, vendor, service, fileType } },
      update: { filename, uploadedAt },
      create: { organizationId, filename, vendor, service, fileType, uploadedAt },
    })
    .catch((err) => console.warn(`Failed to store ${fileType} filename:`, err));
}

// ─── Rate Calculators (/api/rates/calc & /api/rate-calc) ─────────────────────

export function normalizeRateZoneKey(raw: string): string {
  const m = raw.match(/Zone\s*(\d+[A-Za-z]?)/i);
  const stripped = m ? m[1] : raw.replace(/^Zone\s*/i, "").trim() || raw;
  return stripped.replace(/^0+(\d)/, "$1");
}

export async function calculateSingleVendorRate(
  session: SessionPayload,
  body: Record<string, unknown>
): Promise<{ status: number; payload: Record<string, unknown> }> {
  const { weight, vendor, serviceMode, destination, fuelSurcharge = 0, discount = 0, packaging, profitPercentage = 0 } = body;
  if (!weight) return { status: 400, payload: { error: "Weight is required." } };
  const weightNumber = parseFloat(String(weight));
  if (Number.isNaN(weightNumber) || weightNumber <= 0) return { status: 400, payload: { error: "Weight must be a valid positive number." } };
  if (!destination) return { status: 400, payload: { error: "Destination is required." } };

  const [match, deliveryTimesMap] = await Promise.all([
    lookupVendorRate(prisma, {
      organizationId: session.organizationId,
      vendor: vendor ? String(vendor) : undefined,
      serviceMode: serviceMode ? String(serviceMode) : undefined,
      destination: String(destination),
      packaging: packaging ? String(packaging) : undefined,
      weight: weightNumber,
    }),
    getServiceDeliveryTimesMap(session.organizationId),
  ]);
  if (!match || match.vendorPrice <= 0) {
    let error = `No rates found for destination: ${destination} and weight: ${weightNumber}kg`;
    if (vendor && String(vendor).trim()) error += `, vendor: ${vendor}`;
    if (serviceMode && String(serviceMode).trim()) error += `, service: ${serviceMode}`;
    return { status: 404, payload: { error } };
  }

  const originalPrice = match.vendorPrice;
  const fixedCharge = match.fixedCharge || 0;
  const fuel = parseFloat(String(fuelSurcharge)) || 0;
  const discountPercentage = parseFloat(String(discount)) || 0;
  const profitPct = parseFloat(String(profitPercentage)) || 0;
  const discountAmount = (originalPrice * discountPercentage) / 100;
  const originalCost = originalPrice + fuel - discountAmount + fixedCharge;
  const profitPercentageAmount = (originalCost * profitPct) / 100;
  const totalCost = originalCost + profitPercentageAmount;

  return {
    status: 200,
    payload: {
      success: true, price: originalPrice, weight: match.weight, service: match.service, vendor: match.vendor, zone: match.zone,
      deliveryTime: resolveServiceDeliveryTime(deliveryTimesMap, match.service),
      fuelSurcharge: fuel, discountPercentage, discountAmount, originalCost, profitPercentage: profitPct,
      profitPercentageAmount, totalCost, fixedCharge, vendorPrice: originalPrice,
      calculation: { originalPrice, fuelSurcharge: fuel, discountPercentage, discountAmount, totalCost, fixedCharge, vendorPrice: originalPrice },
    },
  };
}

export async function calculateMultiVendorRates(
  session: SessionPayload,
  body: Record<string, unknown>
): Promise<{ status: number; payload: Record<string, unknown> }> {
  const { origin, destination, weight, docType, height, width, length, profitPercentage } = body;
  if (!origin || !destination || !weight || !docType) {
    return { status: 400, payload: { error: "Origin, destination, weight, and document type are required." } };
  }
  const profitPercent = Number(profitPercentage) || 0;
  const profitMultiplier = 1 + profitPercent / 100;
  const volume = (Number(height) * Number(width) * Number(length)) / 5000;
  const weightNumber = volume > Number(weight) ? Math.ceil(volume) : parseFloat(String(weight));
  if (Number.isNaN(weightNumber) || weightNumber <= 0) return { status: 400, payload: { error: "Weight must be a valid positive number." } };

  const hasIsActive = await ensureZoneIsActiveColumn();
  const [fixedCharge, zoneRows, vendorServices, deliveryTimesMap] = await Promise.all([
    prisma.fixedCharge.findFirst({ where: orgWhere(session, { weight: weightNumber }), orderBy: { weight: "asc" } }),
    prisma.zone.findMany({ where: orgWhere(session, { country: { contains: String(destination) }, ...(hasIsActive ? { isActive: true } : {}) }), select: { zone: true, country: true, service: true } }),
    prisma.vendorservice.findMany({ where: orgWhere(session), select: { service: true } }),
    getServiceDeliveryTimesMap(session.organizationId),
  ]);
  if (!zoneRows.length) return { status: 404, payload: { error: `No zones found for destination: ${destination}` } };

  const activeServices = new Set(vendorServices.map((vs) => vs.service.toLowerCase()));
  const matchedServices = Array.from(
    new Set(zoneRows.map((z) => z.service).filter((s) => activeServices.has(s.toLowerCase())))
  );
  if (!matchedServices.length) {
    return { status: 404, payload: { error: `No rates found for destination: ${destination}, document type: ${docType}, and weight: ${weightNumber}kg` } };
  }

  const allDbRates = await prisma.rate.findMany({
    where: orgWhere(session, {
      service: { in: matchedServices },
      docType: String(docType),
      weight: { gte: weightNumber },
    }),
    select: { service: true, zone: true, vendor: true, weight: true, price: true },
    orderBy: { weight: "asc" },
  });
  const rateIndex = new Map<string, (typeof allDbRates)[0][]>();
  for (const r of allDbRates) {
    const key = `${r.service.toLowerCase()}|${normalizeRateZoneKey(r.zone)}`;
    const bucket = rateIndex.get(key) ?? [];
    if (!bucket.some((b) => b.vendor.toLowerCase() === r.vendor.toLowerCase())) bucket.push(r);
    rateIndex.set(key, bucket);
  }

  const matched: { zoneKey: string; country: string; service: string; vendor: string; weight: number; price: number }[] = [];
  for (const z of zoneRows) {
    const svc = z.service.toLowerCase();
    if (!activeServices.has(svc)) continue;
    const zoneKey = normalizeRateZoneKey(z.zone);
    for (const rate of rateIndex.get(`${svc}|${zoneKey}`) ?? []) {
      matched.push({ zoneKey, country: z.country, service: svc, vendor: rate.vendor, weight: rate.weight, price: rate.price });
    }
  }
  if (!matched.length) {
    return { status: 404, payload: { error: `No rates found for destination: ${destination}, document type: ${docType}, and weight: ${weightNumber}kg` } };
  }

  matched.sort((a, b) => a.price - b.price);
  const fc = money(fixedCharge?.fixedCharge);
  const priceOf = (base: number) => {
    const total = money(base) + fc;
    return { price: Math.round(total * profitMultiplier), originalPrice: total };
  };

  const allRates = matched.map((r) => ({
    zone: r.zoneKey,
    weight: r.weight,
    vendor: r.vendor,
    service: r.service,
    deliveryTime: resolveServiceDeliveryTime(deliveryTimesMap, r.service),
    ...priceOf(r.price),
  }));
  const zones = matched.map((r) => ({
    zone: r.zoneKey,
    country: r.country,
    service: r.service,
    deliveryTime: resolveServiceDeliveryTime(deliveryTimesMap, r.service),
    bestRate: { weight: r.weight, vendor: r.vendor, ...priceOf(r.price) },
  }));
  const top3Rates = allRates.slice(0, 3).map((r, i) => ({
    rank: i + 1,
    zone: r.zone,
    country: matched[i]?.country || "Unknown",
    service: r.service,
    deliveryTime: r.deliveryTime,
    bestRate: { weight: r.weight, price: r.price, vendor: r.vendor, originalPrice: r.originalPrice },
  }));
  const best = top3Rates[0];

  return {
    status: 200,
    payload: {
      success: true, profitPercentage: profitPercent,
      fixedCharge: fixedCharge ? { weight: fixedCharge.weight, amount: fc } : null,
      zones, top3Rates,
      bestOverallRate: { zone: best.zone, country: best.country, service: best.service, deliveryTime: best.deliveryTime, bestRate: best.bestRate },
      allRates,
    },
  };
}

// ─── Shared Directory, Party & Branch Route Helpers ──────────────────────────

export function buildCountrySearchOr(search: string, fields: readonly string[], includeCountry = true): Record<string, unknown>[] {
  const or: Record<string, unknown>[] = fields.map((f) => ({ [f]: { contains: search } }));
  if (includeCountry) {
    const q = search.toLowerCase();
    const codes = Country.getAllCountries()
      .filter((c) => c.name.toLowerCase().includes(q) || c.isoCode.toLowerCase().includes(q))
      .map((c) => c.isoCode);
    if (codes.length > 0) or.push({ Country: { in: codes } });
  }
  return or;
}

export function resolveListSort(
  searchParams: URLSearchParams, validFields: readonly string[], defaultField = "id", defaultOrder: "asc" | "desc" = "desc"
): Record<string, "asc" | "desc"> {
  const field = searchParams.get("sortField") || defaultField;
  const order = searchParams.get("sortOrder") || defaultOrder;
  return { [validFields.includes(field) ? field : defaultField]: order === "asc" || order === "desc" ? order : defaultOrder };
}

export interface PartyBaseBody {
  companyname?: string; personname?: string; email?: string; phone?: string;
  country?: string; state?: string; city?: string; zip?: string; address?: string;
}

export const mapPartyFields = (b: PartyBaseBody) => ({
  CompanyName: b.companyname, PersonName: b.personname, Email: b.email, Phone: b.phone,
  Country: b.country, State: b.state, City: b.city, Zip: b.zip, Address: b.address,
});

export async function requirePasswordConfirmed(req: NextRequest, session: SessionPayload): Promise<void> {
  const body = (await req.json().catch(() => ({}))) as { password?: string };
  if (!body?.password) throw new HttpError(400, "Password is required for deletion");
  if (!(await verifyCallerPassword(session.userId, body.password))) throw new HttpError(401, "Incorrect password");
}

export function validateRequiredPartyFields(body: { companyname?: unknown; personname?: unknown; country?: unknown }): string | null {
  if (!body.companyname || String(body.companyname).trim() === "") return "Company Name is required.";
  if (!body.personname || String(body.personname).trim() === "") return "Person Name is required.";
  if (!body.country || String(body.country).trim() === "") return "Country is required.";
  return null;
}

export async function parseFlexibleBody(req: NextRequest): Promise<Record<string, unknown>> {
  const ct = req.headers.get("content-type") || "";
  try {
    if (ct.includes("application/json")) return (await req.json()) as Record<string, unknown>;
    if (ct.includes("application/x-www-form-urlencoded")) return Object.fromEntries(new URLSearchParams(await req.text()));
    if (ct.includes("multipart/form-data")) {
      const obj: Record<string, unknown> = {};
      for (const [k, v] of (await req.formData()).entries()) {
        if (k === "form" && typeof v === "string") { try { Object.assign(obj, JSON.parse(v)); } catch { /* ignore */ } }
        else obj[k] = v;
      }
      return obj;
    }
    const text = await req.text();
    try { return JSON.parse(text || "{}") as Record<string, unknown>; } catch { return Object.fromEntries(new URLSearchParams(text)); }
  } catch { return {}; }
}

const isP2002 = (err: unknown): boolean => typeof err === "object" && err !== null && (err as { code?: string }).code === "P2002";

interface BranchDelegate {
  findMany: (args: Record<string, unknown>) => Promise<unknown[]>;
  findFirst: (args: Record<string, unknown>) => Promise<{ id: number } | null>;
  create: (args: Record<string, unknown>) => Promise<unknown>;
  update: (args: Record<string, unknown>) => Promise<unknown>;
  delete: (args: Record<string, unknown>) => Promise<unknown>;
}

const getBranchDelegate = (model: "agency" | "office"): BranchDelegate =>
  (model === "agency" ? prisma.agency : prisma.office) as unknown as BranchDelegate;

export function createBranchCollectionRoutes(model: "agency" | "office", label: string) {
  const delegate = getBranchDelegate(model);
  const plural = model === "agency" ? "agencies" : "offices";
  const GET = createHandler({ errorMessage: `Failed to fetch ${plural}` }, async ({ session }) =>
    ok(await delegate.findMany({ where: orgWhere(session), orderBy: { code: "asc" } }))
  );
  const POST = createHandler({ errorMessage: `Failed to create ${label.toLowerCase()}` }, async ({ req, session }) => {
    const limit = await checkBranchLimit(session.organizationId);
    if (!limit.allowed) return fail(limit.message || "Branch limit reached", 403);
    const { code, name } = (await req.json()) as { code?: string; name?: string };
    if (!code || !name) return fail("Code and name are required", 400);
    try {
      return ok(await delegate.create({ data: orgData(session, { code, name }) }));
    } catch (err) {
      if (isP2002(err)) return fail(`${label} code already exists`, 400);
      throw err;
    }
  });
  return { GET, POST };
}

export function createBranchItemRoutes(
  model: "agency" | "office",
  label: string,
  opts: { permission?: string; rateLimit?: RateLimitOption; bodySchema?: ZodType<{ code: string; name: string }> } = {}
) {
  const delegate = getBranchDelegate(model);
  const lower = label.toLowerCase();
  const PUT = createHandler(
    { permission: opts.permission, rateLimit: opts.rateLimit, bodySchema: opts.bodySchema, parseIdParam: "id", errorMessage: `Failed to update ${lower}` },
    async ({ req, session, body, id }) => {
      const payload = (body ?? (await req.json())) as { code?: string; name?: string };
      if (!payload.code || !payload.name) return fail("Code and name are required", 400);
      const existing = await delegate.findFirst({ where: orgWhere(session, { id }) });
      if (!existing) return fail(`${label} not found`, 404);
      try {
        return ok(await delegate.update({ where: { id }, data: { code: payload.code, name: payload.name } }));
      } catch (err) {
        if (isP2002(err)) return fail(`${label} code already exists`, 400);
        throw err;
      }
    }
  );
  const DELETE = createHandler(
    { permission: opts.permission, rateLimit: opts.rateLimit, parseIdParam: "id", errorMessage: `Failed to delete ${lower}` },
    async ({ session, id }) => {
      const existing = await delegate.findFirst({ where: orgWhere(session, { id }) });
      if (!existing) return fail(`${label} not found`, 404);
      await delegate.delete({ where: { id } });
      return ok({ message: `${label} deleted successfully` });
    }
  );
  return { PUT, DELETE };
}
