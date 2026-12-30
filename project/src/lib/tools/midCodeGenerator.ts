/**
 * U.S. CBP Manufacturer Identification Code (MID) Generator
 *
 * Implements the construction rules defined in 19 CFR Part 102, Appendix
 * (Textile and Apparel Manufacturer Identification Code):
 *   1. Country Code (2 chars) — ISO 3166-1 alpha-2, except Canada uses the
 *      official CBP province/territory code (XA–XY).
 *   2. Manufacturer / Company Name (up to 6 chars) — Ignore punctuation,
 *      diacritics, stop words ("a", "an", "and", "of", "the"), and isolated
 *      single-letter initials. Consecutive initials are treated as one word.
 *      One word → first 3 chars; two or more words → first 3 chars of each
 *      of the first two words.
 *   3. Street Address Number (up to 4 digits) — Ignore punctuation attached to
 *      numbers (e.g. "12,34,56" or "12-34-56" → "123456"), find the largest
 *      numeric value, and take its first 4 digits.
 *   4. City (up to 3 chars) — Ignore punctuation and spaces, take the first
 *      3 uppercase letters (e.g. "St. Michel" → "STM", "Karachi" → "KAR").
 *
 * Total MID length is always ≤ 15 uppercase alphanumeric characters.
 */

export const MID_MAX_LENGTH = 15;
export const MID_MAX_COMPANY_CHARS = 6;
export const MID_MAX_WORD_CHARS = 3;
export const MID_MAX_ADDRESS_DIGITS = 4;
export const MID_MAX_CITY_CHARS = 3;

export const MID_STOP_WORDS = new Set(["A", "AN", "AND", "OF", "THE"]);

export interface CanadaCbpProvince {
  isoCode: string;
  name: string;
  cbpCode: string;
}

/**
 * Official U.S. CBP province/territory codes for Canada (19 CFR Part 102 Appendix).
 * Note: Canada MUST use these codes instead of "CA".
 */
export const CANADA_CBP_PROVINCES: readonly CanadaCbpProvince[] = [
  { isoCode: "AB", name: "Alberta", cbpCode: "XA" },
  { isoCode: "BC", name: "British Columbia", cbpCode: "XC" },
  { isoCode: "MB", name: "Manitoba", cbpCode: "XM" },
  { isoCode: "NB", name: "New Brunswick", cbpCode: "XB" },
  { isoCode: "NL", name: "Newfoundland and Labrador", cbpCode: "XW" },
  { isoCode: "NS", name: "Nova Scotia", cbpCode: "XN" },
  { isoCode: "NT", name: "Northwest Territories", cbpCode: "XT" },
  { isoCode: "NU", name: "Nunavut", cbpCode: "XV" },
  { isoCode: "ON", name: "Ontario", cbpCode: "XO" },
  { isoCode: "PE", name: "Prince Edward Island", cbpCode: "XP" },
  { isoCode: "QC", name: "Quebec", cbpCode: "XQ" },
  { isoCode: "SK", name: "Saskatchewan", cbpCode: "XS" },
  { isoCode: "YT", name: "Yukon Territory", cbpCode: "XY" },
] as const;

export const CANADA_CBP_CODE_MAP: Readonly<Record<string, string>> = Object.fromEntries(
  CANADA_CBP_PROVINCES.map((p) => [p.isoCode, p.cbpCode])
);

export const CANADA_CBP_NAME_MAP: Readonly<Record<string, string>> = Object.fromEntries(
  CANADA_CBP_PROVINCES.map((p) => [p.name.toLowerCase(), p.cbpCode])
);

export const CANADA_VALID_CBP_CODES = new Set(CANADA_CBP_PROVINCES.map((p) => p.cbpCode));

export interface MidGeneratorInput {
  countryCode: string;
  /** Required for Canada (`CA`): province ISO code (e.g. "ON"), full name (e.g. "Ontario"), or CBP code (e.g. "XO"). */
  provinceCode?: string;
  companyName: string;
  streetAddress?: string;
  city: string;
}

export interface MidSegments {
  country: string;
  company: string;
  addressNumber: string;
  city: string;
}

export interface MidRuleTrace {
  countrySource: string;
  countryNote: string;
  rawCompanyWords: string[];
  ignoredStopWords: string[];
  ignoredInitials: string[];
  mergedInitialGroups: string[];
  companyWordsUsed: string[];
  companyParts: string[];
  addressNumbersFound: string[];
  largestAddressNumber: string | null;
  cityNormalized: string;
}

export interface MidGeneratorResult {
  code: string;
  length: number;
  maxLength: number;
  isValid: boolean;
  segments: MidSegments;
  errors: string[];
  warnings: string[];
  appliedRules: string[];
  trace: MidRuleTrace;
}

export interface MidBatchRowResult {
  rowNumber: number;
  input: MidGeneratorInput;
  result: MidGeneratorResult;
}

/** Normalize accented Unicode characters to plain ASCII uppercase text. */
export function normalizeToAsciiUpper(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\u00df/g, "SS")
    .replace(/\u00d8|\u00f8/g, "O")
    .replace(/\u0141|\u0142/g, "L")
    .replace(/\u00c6|\u00e6/g, "AE")
    .replace(/\u0152|\u0153/g, "OE")
    .toUpperCase();
}

/** Resolve a Canadian province/territory input to its official CBP code (`XA`–`XY`). */
export function resolveCanadaCbpCode(provinceInput?: string): string | null {
  const cleaned = (provinceInput ?? "").trim();
  if (!cleaned) return null;
  const upper = cleaned.toUpperCase();
  if (CANADA_VALID_CBP_CODES.has(upper)) return upper;
  if (CANADA_CBP_CODE_MAP[upper]) return CANADA_CBP_CODE_MAP[upper];
  const byName = CANADA_CBP_NAME_MAP[cleaned.toLowerCase()];
  return byName ?? null;
}

interface CompanyExtraction {
  segment: string;
  rawWords: string[];
  ignoredStopWords: string[];
  ignoredInitials: string[];
  mergedInitialGroups: string[];
  wordsUsed: string[];
  parts: string[];
  rules: string[];
  warnings: string[];
}

function extractCompanySegment(companyName: string): CompanyExtraction {
  const rawWords: string[] = [];
  const ignoredStopWords: string[] = [];
  const ignoredInitials: string[] = [];
  const mergedInitialGroups: string[] = [];
  const rules: string[] = [];
  const warnings: string[] = [];

  const normalized = normalizeToAsciiUpper(companyName).trim();
  const whitespaceTokens = normalized.split(/\s+/).filter(Boolean);

  // Strip punctuation inside each whitespace-separated word so "GERRY'S" → "GERRYS",
  // "A.B.C." → "ABC", "Smith-Jones" → "SMITHJONES", "&" → "" (discarded).
  // Keep dotted single-letter initials like "A." out of stop-word removal so
  // "A. B. C. Company" groups into "ABC" instead of dropping "A." as the article "a".
  const cleanedTokens: string[] = [];
  for (const token of whitespaceTokens) {
    const isDottedInitial = /^[A-Z]\.$/.test(token);
    const stripped = token.replace(/[^A-Z0-9]/g, "");
    if (!stripped) continue;
    rawWords.push(stripped);
    if (!isDottedInitial && MID_STOP_WORDS.has(stripped)) {
      ignoredStopWords.push(stripped);
      continue;
    }
    cleanedTokens.push(stripped);
  }

  if (ignoredStopWords.length > 0) {
    rules.push(`Ignored stop word(s): ${ignoredStopWords.join(", ")}`);
  }

  // Group consecutive single-letter tokens (e.g. "A. B. C." → "ABC") per 19 CFR Part 102 Appendix,
  // while leaving isolated single-letter initials (e.g. "S." in "Mir S. Jaan") as length-1 tokens.
  const groupedTokens: string[] = [];
  let i = 0;
  while (i < cleanedTokens.length) {
    if (cleanedTokens[i].length === 1 && /^[A-Z]$/.test(cleanedTokens[i])) {
      let j = i;
      while (j < cleanedTokens.length && cleanedTokens[j].length === 1 && /^[A-Z]$/.test(cleanedTokens[j])) {
        j += 1;
      }
      if (j - i >= 2) {
        const merged = cleanedTokens.slice(i, j).join("");
        groupedTokens.push(merged);
        mergedInitialGroups.push(`${cleanedTokens.slice(i, j).join(" ")} → ${merged}`);
        rules.push(`Grouped consecutive initials into one word: ${merged}`);
        i = j;
        continue;
      }
    }
    groupedTokens.push(cleanedTokens[i]);
    i += 1;
  }

  // Ignore isolated single-character initials when substantive words remain.
  const nonInitialTokens = groupedTokens.filter((tok) => {
    const isIsolatedInitial = tok.length === 1 && /^[A-Z]$/.test(tok);
    return !isIsolatedInitial;
  });

  let usableTokens = groupedTokens;
  if (nonInitialTokens.length > 0) {
    for (const tok of groupedTokens) {
      if (tok.length === 1 && /^[A-Z]$/.test(tok)) {
        ignoredInitials.push(tok);
      }
    }
    usableTokens = nonInitialTokens;
    if (ignoredInitials.length > 0) {
      rules.push(`Ignored isolated single-character initial(s): ${ignoredInitials.join(", ")}`);
    }
  } else if (groupedTokens.length > 0) {
    warnings.push("Company name contains only single-character initial(s); retained to build a valid MID.");
  }

  const wordsUsed = usableTokens.slice(0, 2);
  const parts = wordsUsed.map((w) => w.slice(0, MID_MAX_WORD_CHARS));
  const segment = parts.join("").slice(0, MID_MAX_COMPANY_CHARS);

  if (wordsUsed.length === 1) {
    rules.push(`One-word name rule: took first ${parts[0].length} char(s) of "${wordsUsed[0]}" → "${segment}"`);
  } else if (wordsUsed.length >= 2) {
    rules.push(
      `Multi-word name rule: "${wordsUsed[0]}" → "${parts[0]}", "${wordsUsed[1]}" → "${parts[1]}" → "${segment}"`
    );
  }

  return {
    segment,
    rawWords,
    ignoredStopWords,
    ignoredInitials,
    mergedInitialGroups,
    wordsUsed,
    parts,
    rules,
    warnings,
  };
}

interface AddressExtraction {
  segment: string;
  numbersFound: string[];
  largestNumber: string | null;
  rules: string[];
  warnings: string[];
}

function extractAddressNumber(streetAddress: string): AddressExtraction {
  const rules: string[] = [];
  const warnings: string[] = [];

  const trimmed = streetAddress.trim();
  if (!trimmed) {
    rules.push("No street address provided; numeric segment omitted.");
    return { segment: "", numbersFound: [], largestNumber: null, rules, warnings };
  }

  // Per 19 CFR Part 102 Appendix: remove punctuation attached to numbers without
  // collapsing whitespace boundaries (so "12,34,56" / "12-34-56" → "123456",
  // while "Suite 5, 5880 Main St" → ["5", "5880"]).
  const withoutPunctuation = normalizeToAsciiUpper(trimmed).replace(/[^\w\s]/g, "").replace(/_/g, "");
  const numbersFound = withoutPunctuation.match(/\d+/g) ?? [];

  if (numbersFound.length === 0) {
    rules.push("No digits found in street address; numeric segment omitted (spelled-out numbers are ignored).");
    return { segment: "", numbersFound: [], largestNumber: null, rules, warnings };
  }

  // Compare numeric values safely via BigInt so arbitrarily long digit sequences never lose precision.
  const firstNumber = numbersFound[0] ?? "0";
  let largestVal = BigInt(firstNumber);
  for (let i = 1; i < numbersFound.length; i += 1) {
    const candidate = numbersFound[i];
    if (!candidate) continue;
    const candidateVal = BigInt(candidate);
    if (candidateVal > largestVal) {
      largestVal = candidateVal;
    }
  }

  // Drop leading zeros unless the entire value is zero (CBP treats numeric value, e.g. "0043" → "43").
  const canonicalLargest = largestVal.toString();
  const segment = canonicalLargest.slice(0, MID_MAX_ADDRESS_DIGITS);

  if (canonicalLargest.length > MID_MAX_ADDRESS_DIGITS) {
    warnings.push(
      `Address contains a ${canonicalLargest.length}-digit number (${canonicalLargest}). Per U.S. CBP rules only the first 4 digits (${segment}) are used — confirm this is not a postal/ZIP code.`
    );
  } else if (numbersFound.some((n) => n.replace(/^0+/, "").length >= 5)) {
    warnings.push(
      "A 5+ digit number was detected in the street address. Ensure you have not included a postal/ZIP code."
    );
  }

  rules.push(
    numbersFound.length === 1
      ? `Address number: extracted "${segment}" from "${canonicalLargest}".`
      : `Address number: largest of [${numbersFound.join(", ")}] is "${canonicalLargest}" → took "${segment}".`
  );

  return {
    segment,
    numbersFound,
    largestNumber: canonicalLargest,
    rules,
    warnings,
  };
}

interface CityExtraction {
  segment: string;
  normalized: string;
  rules: string[];
}

function extractCitySegment(city: string): CityExtraction {
  const normalized = normalizeToAsciiUpper(city).replace(/[^A-Z]/g, "");
  const segment = normalized.slice(0, MID_MAX_CITY_CHARS);
  const rules: string[] = [];
  if (segment) {
    rules.push(`City rule: stripped spaces/punctuation from "${city.trim()}" → first ${segment.length} letter(s) "${segment}".`);
  }
  return { segment, normalized, rules };
}

/**
 * Generate a U.S. CBP Manufacturer Identification Code (MID) following 19 CFR Part 102 Appendix.
 */
export function generateMidCode(input: MidGeneratorInput): MidGeneratorResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const appliedRules: string[] = [];

  const isoCountry = normalizeToAsciiUpper(input.countryCode ?? "").replace(/[^A-Z]/g, "");
  let countrySegment = "";
  let countryNote = "";

  if (!isoCountry || isoCountry.length !== 2) {
    errors.push("Select a valid 2-letter ISO country code.");
  } else if (isoCountry === "CA") {
    const resolvedProvince = resolveCanadaCbpCode(input.provinceCode);
    if (!resolvedProvince) {
      errors.push(
        "Canada requires a CBP province/territory code (XA–XY) instead of CA. Please select a province or territory."
      );
      countryNote = "Canada requires province/territory code (XA–XY)";
    } else {
      countrySegment = resolvedProvince;
      countryNote = `Canada CBP code (${input.provinceCode?.trim().toUpperCase()} → ${resolvedProvince})`;
      appliedRules.push(`Country exception: Canada uses CBP province/territory code "${resolvedProvince}" instead of "CA".`);
    }
  } else {
    countrySegment = isoCountry;
    countryNote = `ISO 2-letter country code (${isoCountry})`;
    appliedRules.push(`Country code: "${isoCountry}".`);
  }

  const companyNameRaw = input.companyName ?? "";
  const companyResult = extractCompanySegment(companyNameRaw);
  warnings.push(...companyResult.warnings);
  appliedRules.push(...companyResult.rules);
  if (!companyNameRaw.trim()) {
    errors.push("Manufacturer / company name is required.");
  } else if (!companyResult.segment) {
    errors.push("Company name must contain at least one valid letter or digit after ignoring stop words and punctuation.");
  }

  const addressResult = extractAddressNumber(input.streetAddress ?? "");
  warnings.push(...addressResult.warnings);
  appliedRules.push(...addressResult.rules);

  const cityRaw = input.city ?? "";
  const cityResult = extractCitySegment(cityRaw);
  appliedRules.push(...cityResult.rules);
  if (!cityRaw.trim()) {
    errors.push("City is required.");
  } else if (!cityResult.segment) {
    errors.push("City must contain at least one letter (A–Z).");
  }

  const code = `${countrySegment}${companyResult.segment}${addressResult.segment}${cityResult.segment}`.slice(
    0,
    MID_MAX_LENGTH
  );

  return {
    code,
    length: code.length,
    maxLength: MID_MAX_LENGTH,
    isValid: errors.length === 0 && code.length > 0 && code.length <= MID_MAX_LENGTH,
    segments: {
      country: countrySegment,
      company: companyResult.segment,
      addressNumber: addressResult.segment,
      city: cityResult.segment,
    },
    errors,
    warnings,
    appliedRules,
    trace: {
      countrySource: isoCountry,
      countryNote,
      rawCompanyWords: companyResult.rawWords,
      ignoredStopWords: companyResult.ignoredStopWords,
      ignoredInitials: companyResult.ignoredInitials,
      mergedInitialGroups: companyResult.mergedInitialGroups,
      companyWordsUsed: companyResult.wordsUsed,
      companyParts: companyResult.parts,
      addressNumbersFound: addressResult.numbersFound,
      largestAddressNumber: addressResult.largestNumber,
      cityNormalized: cityResult.normalized,
    },
  };
}

/** Generate MID codes for a batch of manufacturer records. */
export function generateMidCodesBatch(rows: MidGeneratorInput[]): MidBatchRowResult[] {
  return rows.map((input, idx) => ({
    rowNumber: idx + 1,
    input,
    result: generateMidCode(input),
  }));
}

/** Minimal RFC 4180 quote-aware CSV parser for client-side batch imports. */
export function parseCsvRows(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  const text = csvText.replace(/^\uFEFF/, "");

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field.trim());
      field = "";
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && text[i + 1] === "\n") i += 1;
      row.push(field.trim());
      field = "";
      if (row.some((cell) => cell.length > 0)) {
        rows.push(row);
      }
      row = [];
    } else {
      field += ch;
    }
  }

  row.push(field.trim());
  if (row.some((cell) => cell.length > 0)) {
    rows.push(row);
  }
  return rows;
}

const CSV_HEADER_ALIASES: Record<keyof MidGeneratorInput, string[]> = {
  countryCode: ["country", "countrycode", "country_code", "iso", "iso2", "origin"],
  provinceCode: ["province", "provincecode", "province_code", "state", "statecode", "territory"],
  companyName: ["company", "companyname", "company_name", "manufacturer", "manufacturername", "name"],
  streetAddress: ["street", "streetaddress", "street_address", "address", "address1", "street_line"],
  city: ["city", "town", "locality"],
};

/**
 * Parse CSV text (with or without a header row) into `MidGeneratorInput[]`.
 * Headerless rows are read in order: `countryCode, companyName, streetAddress, city, provinceCode`.
 */
export function parseMidBatchCsv(csvText: string): MidGeneratorInput[] {
  const rawRows = parseCsvRows(csvText);
  if (rawRows.length === 0) return [];

  const firstNormalized = rawRows[0].map((c) => c.toLowerCase().replace(/[\s-]+/g, "_"));
  const headerIndex: Partial<Record<keyof MidGeneratorInput, number>> = {};
  let matchedHeaders = 0;

  (Object.keys(CSV_HEADER_ALIASES) as Array<keyof MidGeneratorInput>).forEach((field) => {
    const idx = firstNormalized.findIndex((col) =>
      CSV_HEADER_ALIASES[field].includes(col) || CSV_HEADER_ALIASES[field].includes(col.replace(/_/g, ""))
    );
    if (idx !== -1) {
      headerIndex[field] = idx;
      matchedHeaders += 1;
    }
  });

  const hasHeader = matchedHeaders >= 2;
  const dataRows = hasHeader ? rawRows.slice(1) : rawRows;

  return dataRows.map((cols) => {
    if (hasHeader) {
      return {
        countryCode: headerIndex.countryCode !== undefined ? cols[headerIndex.countryCode] ?? "" : "",
        provinceCode: headerIndex.provinceCode !== undefined ? cols[headerIndex.provinceCode] ?? "" : "",
        companyName: headerIndex.companyName !== undefined ? cols[headerIndex.companyName] ?? "" : "",
        streetAddress: headerIndex.streetAddress !== undefined ? cols[headerIndex.streetAddress] ?? "" : "",
        city: headerIndex.city !== undefined ? cols[headerIndex.city] ?? "" : "",
      };
    }
    return {
      countryCode: cols[0] ?? "",
      companyName: cols[1] ?? "",
      streetAddress: cols[2] ?? "",
      city: cols[3] ?? "",
      provinceCode: cols[4] ?? "",
    };
  });
}

function csvEscape(value: string): string {
  const raw = value ?? "";
  // Prevent CSV formula injection when opened in spreadsheet applications.
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

/** Serialize batch results into an RFC 4180 CSV safe for Excel/Sheets export. */
export function serializeMidBatchCsv(results: MidBatchRowResult[]): string {
  const header = [
    "Row",
    "MID Code",
    "Status",
    "Country Code",
    "Province Code",
    "Company Name",
    "Street Address",
    "City",
    "Country Segment",
    "Company Segment",
    "Address Segment",
    "City Segment",
    "Length",
    "Warnings / Errors",
  ];
  const lines = [header.map(csvEscape).join(",")];
  for (const item of results) {
    const notes = [...item.result.errors, ...item.result.warnings].join(" | ");
    lines.push(
      [
        String(item.rowNumber),
        item.result.code,
        item.result.isValid ? "Valid" : "Error",
        item.input.countryCode,
        item.input.provinceCode ?? "",
        item.input.companyName,
        item.input.streetAddress ?? "",
        item.input.city,
        item.result.segments.country,
        item.result.segments.company,
        item.result.segments.addressNumber,
        item.result.segments.city,
        String(item.result.length),
        notes,
      ]
        .map(csvEscape)
        .join(",")
    );
  }
  return lines.join("\r\n");
}
