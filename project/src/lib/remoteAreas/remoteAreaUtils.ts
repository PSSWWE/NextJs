export interface RemoteAreaRow {
  id: number;
  organizationId: number;
  company: string;
  country: string;
  iataCode: string;
  low: string;
  high: string;
  city: string | null;
  originSurcharge?: string | null;
  destinationSurcharge?: string | null;
  filename: string | null;
  uploadedAt: Date | string;
}

export type SurchargeKind = "none" | "area_surcharge" | "remote";
export type CarrierRemoteMatchStatus = "none" | "area_surcharge" | "remote";

export interface RemoteAreaSurchargeSummary {
  hasOriginSurcharge: boolean;
  hasDestinationSurcharge: boolean;
  /** True when origin surcharge triggers a Remote/Extended Area charge (not standard Pickup Area Surcharge). */
  hasOriginRemoteSurcharge: boolean;
  /** True when destination surcharge triggers a Remote/Extended Area charge (not standard Delivery Area Surcharge). */
  hasDestinationRemoteSurcharge: boolean;
  /** True when origin surcharge is marked with "**" (Domestic shipments only per UPS EAS definitions). */
  isOriginDomesticOnly: boolean;
  /** True when destination surcharge is marked with "**" (Domestic shipments only per UPS EAS definitions). */
  isDestinationDomesticOnly: boolean;
  /** True when every remote-triggering surcharge matched is marked "**" (Domestic shipments only). */
  isDomesticOnly: boolean;
  /** True when a Remote/Extended Area charge applies (or legacy match has unspecified columns). */
  isRemoteChargeApplicable: boolean;
  /** Overall tile classification: none (not listed), area_surcharge (non-remote UPS PAS/DAS only), or remote. */
  matchStatus: CarrierRemoteMatchStatus;
  originSurcharge: string | null;
  destinationSurcharge: string | null;
  originParcelSurcharge: string | null;
  originFreightSurcharge: string | null;
  destinationParcelSurcharge: string | null;
  destinationFreightSurcharge: string | null;
  originSurcharges: string[];
  destinationSurcharges: string[];
  /** True when matching rules exist, but neither origin nor destination surcharge column was populated. */
  surchargeUnspecified: boolean;
}

export interface ParsedServiceTierSurcharge {
  hasServiceTiers: boolean;
  parcel: string | null;
  freight: string | null;
  raw: string | null;
}

const EMPTY_SURCHARGE_TOKENS = new Set([
  "",
  "null",
  "none",
  "n/a",
  "na",
  "-",
  "--",
  "—",
  "–",
  "no",
  "n",
  "false",
  "0",
  "0.0",
  "0.00",
  "nil",
]);

/**
 * Normalizes a surcharge cell value from UPS/carrier spreadsheets.
 * Returns null when blank or a negative/placeholder token (e.g. "No", "N/A", "-", "0").
 */
export function normalizeSurchargeValue(value: unknown): string | null {
  const str = String(value ?? "").trim();
  if (!str) return null;
  if (EMPTY_SURCHARGE_TOKENS.has(str.toLowerCase())) return null;
  return str;
}

/**
 * Formats separate Parcel Services and Freight Services surcharge tiers (e.g. FedEx)
 * into a single readable value for storage inside `originSurcharge` / `destinationSurcharge`.
 */
export function formatServiceTierSurcharge(
  parcelRaw: unknown,
  freightRaw: unknown
): string | null {
  const parcel = normalizeSurchargeValue(parcelRaw);
  const freight = normalizeSurchargeValue(freightRaw);
  if (parcel && freight) return `Parcel: ${parcel} · Freight: ${freight}`;
  if (parcel) return `Parcel: ${parcel}`;
  if (freight) return `Freight: ${freight}`;
  return null;
}

/**
 * Parses a stored surcharge string to detect FedEx-style Parcel / Freight tiers.
 */
export function parseServiceTierSurcharge(
  value: string | null | undefined
): ParsedServiceTierSurcharge {
  const norm = normalizeSurchargeValue(value);
  if (!norm) {
    return { hasServiceTiers: false, parcel: null, freight: null, raw: null };
  }
  const parts = norm.split(/\s*[·|;]\s*/).filter(Boolean);
  let hasServiceTiers = false;
  const parcels: string[] = [];
  const freights: string[] = [];

  for (const part of parts) {
    const parcelMatch = part.match(/^parcel(?:\s+services?)?\s*:\s*(.+)$/i);
    if (parcelMatch) {
      hasServiceTiers = true;
      const v = normalizeSurchargeValue(parcelMatch[1]);
      if (v) parcels.push(v);
      continue;
    }
    const freightMatch = part.match(/^freight(?:\s+services?)?\s*:\s*(.+)$/i);
    if (freightMatch) {
      hasServiceTiers = true;
      const v = normalizeSurchargeValue(freightMatch[1]);
      if (v) freights.push(v);
    }
  }

  if (!hasServiceTiers) {
    return { hasServiceTiers: false, parcel: null, freight: null, raw: norm };
  }
  return {
    hasServiceTiers: true,
    parcel: parcels.length > 0 ? Array.from(new Set(parcels)).join(", ") : null,
    freight: freights.length > 0 ? Array.from(new Set(freights)).join(", ") : null,
    raw: norm,
  };
}

/**
 * Merges two surcharge values for the same (carrier, country, iata, low, high, city) rule,
 * combining split Parcel Services and Freight Services rows (as in FedEx ODA workbooks).
 */
export function mergeSurchargeValues(
  existing: string | null | undefined,
  incoming: string | null | undefined
): string | null {
  const a = parseServiceTierSurcharge(existing);
  const b = parseServiceTierSurcharge(incoming);
  if (!a.raw) return b.raw;
  if (!b.raw) return a.raw;
  if (a.raw.toLowerCase() === b.raw.toLowerCase()) return a.raw;

  if (!a.hasServiceTiers && !b.hasServiceTiers) {
    const merged = new Set<string>();
    for (const part of [...a.raw.split(/\s*,\s*/), ...b.raw.split(/\s*,\s*/)]) {
      const norm = normalizeSurchargeValue(part);
      if (norm) merged.add(norm);
    }
    return merged.size > 0 ? Array.from(merged).join(", ") : null;
  }

  const parcels = new Set<string>();
  const freights = new Set<string>();
  const extras = new Set<string>();
  const pushCsv = (target: Set<string>, val: string | null) => {
    if (!val) return;
    for (const token of val.split(/\s*,\s*/)) {
      const norm = normalizeSurchargeValue(token);
      if (norm) target.add(norm);
    }
  };

  for (const parsed of [a, b]) {
    if (parsed.hasServiceTiers) {
      pushCsv(parcels, parsed.parcel);
      pushCsv(freights, parsed.freight);
    } else if (parsed.raw) {
      extras.add(parsed.raw);
    }
  }

  const out: string[] = [];
  const tiered = formatServiceTierSurcharge(
    parcels.size > 0 ? Array.from(parcels).join(", ") : null,
    freights.size > 0 ? Array.from(freights).join(", ") : null
  );
  if (tiered) out.push(tiered);
  for (const extra of extras) out.push(extra);
  return out.length > 0 ? out.join("; ") : null;
}

const REMOTE_SURCHARGE_PATTERN = /\b(remote|extended|eas|ras)\b/i;

/**
 * Returns true when a UPS surcharge label carries "**", meaning per UPS EAS definitions
 * it only applies to Domestic shipments (not international shipments).
 */
export function isDomesticOnlySurcharge(value: string | null | undefined): boolean {
  const norm = normalizeSurchargeValue(value);
  return Boolean(norm && /\*\*/.test(norm));
}

/**
 * Classifies a surcharge label into:
 * - "none": empty / "No" / placeholder
 * - "remote": triggers a Remote or Extended Area charge (e.g. UPS Extended / Remote Area Surcharge,
 *   FedEx Parcel/Freight tiers, or generic truthy markers like "Yes" / "X")
 * - "area_surcharge": listed area surcharge that is NOT Remote/Extended (e.g. UPS standard
 *   "Pickup Area Surcharge" or "Delivery Area Surcharge")
 */
export function classifySurchargeKind(value: string | null | undefined): SurchargeKind {
  const norm = normalizeSurchargeValue(value);
  if (!norm) return "none";
  if (parseServiceTierSurcharge(norm).hasServiceTiers) return "remote";
  if (GENERIC_YES_TOKENS.has(norm.toLowerCase())) return "remote";
  if (REMOTE_SURCHARGE_PATTERN.test(norm)) return "remote";
  return "area_surcharge";
}

/** Picks the highest-severity match (remote charge first) as the representative sample row. */
export function pickPreferredSampleMatch<
  T extends { originSurcharge?: string | null; destinationSurcharge?: string | null },
>(matches: T[]): T | null {
  if (matches.length === 0) return null;
  const remoteHit = matches.find(
    (m) =>
      classifySurchargeKind(m.originSurcharge) === "remote" ||
      classifySurchargeKind(m.destinationSurcharge) === "remote"
  );
  return remoteHit ?? matches[0] ?? null;
}

/**
 * Aggregates origin (pickup) and destination (delivery) surcharge statuses
 * across all matching rules for a carrier, deduplicating FedEx Parcel & Freight tiers
 * and distinguishing UPS Remote/Extended charges from standard Pickup/Delivery Area Surcharges.
 */
export function summarizeCarrierSurcharges(
  matches: Array<{
    originSurcharge?: string | null;
    destinationSurcharge?: string | null;
  }>
): RemoteAreaSurchargeSummary {
  const originSet = new Set<string>();
  const destSet = new Set<string>();
  const originParcelSet = new Set<string>();
  const originFreightSet = new Set<string>();
  const destParcelSet = new Set<string>();
  const destFreightSet = new Set<string>();
  let originHasTiers = false;
  let destHasTiers = false;
  let hasOriginRemoteSurcharge = false;
  let hasDestinationRemoteSurcharge = false;
  let hasOriginNonDomesticRemote = false;
  let hasDestNonDomesticRemote = false;
  let isOriginDomesticOnly = false;
  let isDestinationDomesticOnly = false;

  const pushTokens = (target: Set<string>, val: string | null) => {
    if (!val) return;
    for (const token of val.split(/\s*,\s*/)) {
      const t = normalizeSurchargeValue(token);
      if (t) target.add(t);
    }
  };

  for (const m of matches) {
    const originParsed = parseServiceTierSurcharge(m.originSurcharge);
    if (originParsed.hasServiceTiers) {
      originHasTiers = true;
      hasOriginRemoteSurcharge = true;
      hasOriginNonDomesticRemote = true;
      pushTokens(originParcelSet, originParsed.parcel);
      pushTokens(originFreightSet, originParsed.freight);
    } else if (originParsed.raw) {
      originSet.add(originParsed.raw);
      const originDom = isDomesticOnlySurcharge(originParsed.raw);
      if (originDom) isOriginDomesticOnly = true;
      if (classifySurchargeKind(originParsed.raw) === "remote") {
        hasOriginRemoteSurcharge = true;
        if (!originDom) hasOriginNonDomesticRemote = true;
      }
    }

    const destParsed = parseServiceTierSurcharge(m.destinationSurcharge);
    if (destParsed.hasServiceTiers) {
      destHasTiers = true;
      hasDestinationRemoteSurcharge = true;
      hasDestNonDomesticRemote = true;
      pushTokens(destParcelSet, destParsed.parcel);
      pushTokens(destFreightSet, destParsed.freight);
    } else if (destParsed.raw) {
      destSet.add(destParsed.raw);
      const destDom = isDomesticOnlySurcharge(destParsed.raw);
      if (destDom) isDestinationDomesticOnly = true;
      if (classifySurchargeKind(destParsed.raw) === "remote") {
        hasDestinationRemoteSurcharge = true;
        if (!destDom) hasDestNonDomesticRemote = true;
      }
    }
  }

  const originParcelSurcharge =
    originParcelSet.size > 0 ? Array.from(originParcelSet).join(", ") : null;
  const originFreightSurcharge =
    originFreightSet.size > 0 ? Array.from(originFreightSet).join(", ") : null;
  const destinationParcelSurcharge =
    destParcelSet.size > 0 ? Array.from(destParcelSet).join(", ") : null;
  const destinationFreightSurcharge =
    destFreightSet.size > 0 ? Array.from(destFreightSet).join(", ") : null;

  const originSurcharges = Array.from(originSet);
  const destinationSurcharges = Array.from(destSet);

  if (originHasTiers) {
    const formatted = formatServiceTierSurcharge(originParcelSurcharge, originFreightSurcharge);
    if (formatted && !originSurcharges.includes(formatted)) originSurcharges.unshift(formatted);
  }
  if (destHasTiers) {
    const formatted = formatServiceTierSurcharge(
      destinationParcelSurcharge,
      destinationFreightSurcharge
    );
    if (formatted && !destinationSurcharges.includes(formatted)) {
      destinationSurcharges.unshift(formatted);
    }
  }

  const hasOriginSurcharge = originSurcharges.length > 0;
  const hasDestinationSurcharge = destinationSurcharges.length > 0;
  const surchargeUnspecified =
    matches.length > 0 && !hasOriginSurcharge && !hasDestinationSurcharge;
  const isRemoteChargeApplicable =
    matches.length > 0 &&
    (surchargeUnspecified || hasOriginRemoteSurcharge || hasDestinationRemoteSurcharge);
  const matchStatus: CarrierRemoteMatchStatus =
    matches.length === 0
      ? "none"
      : isRemoteChargeApplicable
        ? "remote"
        : "area_surcharge";
  const isDomesticOnly =
    (hasOriginRemoteSurcharge || hasDestinationRemoteSurcharge) &&
    !hasOriginNonDomesticRemote &&
    !hasDestNonDomesticRemote &&
    (isOriginDomesticOnly || isDestinationDomesticOnly);

  return {
    hasOriginSurcharge,
    hasDestinationSurcharge,
    hasOriginRemoteSurcharge,
    hasDestinationRemoteSurcharge,
    isOriginDomesticOnly,
    isDestinationDomesticOnly,
    isDomesticOnly,
    isRemoteChargeApplicable,
    matchStatus,
    originSurcharge: hasOriginSurcharge
      ? originSurcharges.join(originHasTiers ? "; " : ", ")
      : null,
    destinationSurcharge: hasDestinationSurcharge
      ? destinationSurcharges.join(destHasTiers ? "; " : ", ")
      : null,
    originParcelSurcharge,
    originFreightSurcharge,
    destinationParcelSurcharge,
    destinationFreightSurcharge,
    originSurcharges,
    destinationSurcharges,
    surchargeUnspecified,
  };
}

/**
 * Returns true if a rule applies for shipment delivery (Destination Surcharge).
 * Rows with neither column populated (e.g. DHL/FedEx or legacy rows) still apply for backwards compatibility.
 */
export function appliesForDelivery(area: {
  originSurcharge?: string | null;
  destinationSurcharge?: string | null;
}): boolean {
  const hasOrigin = normalizeSurchargeValue(area.originSurcharge) !== null;
  const hasDest = normalizeSurchargeValue(area.destinationSurcharge) !== null;
  if (hasDest) return true;
  return !hasOrigin;
}

/**
 * Returns true if a rule applies for shipment pickup (Origin Surcharge).
 * Rows with neither column populated (e.g. DHL/FedEx or legacy rows) still apply for backwards compatibility.
 */
export function appliesForPickup(area: {
  originSurcharge?: string | null;
  destinationSurcharge?: string | null;
}): boolean {
  const hasOrigin = normalizeSurchargeValue(area.originSurcharge) !== null;
  const hasDest = normalizeSurchargeValue(area.destinationSurcharge) !== null;
  if (hasOrigin) return true;
  return !hasDest;
}

const GENERIC_YES_TOKENS = new Set(["yes", "y", "x", "true", "1"]);

export function formatSurchargeBadgeValue(value: string | null | undefined): string {
  const norm = normalizeSurchargeValue(value);
  if (!norm) return "None";
  if (GENERIC_YES_TOKENS.has(norm.toLowerCase())) return "Applies";
  return norm;
}

export interface ResolvedDirectionSurchargeTiers {
  hasServiceTiers: boolean;
  parcel: string | null;
  freight: string | null;
  fallbackValue: string | null;
}

/**
 * Resolves Parcel and Freight tier values for a single direction (Origin or Destination)
 * from either a combined surcharge string or explicit API tier fields.
 */
export function resolveDirectionSurchargeTiers(opts: {
  combined?: string | null;
  parcel?: string | null;
  freight?: string | null;
}): ResolvedDirectionSurchargeTiers {
  const parsed = parseServiceTierSurcharge(opts.combined);
  const explicitParcel = normalizeSurchargeValue(opts.parcel);
  const explicitFreight = normalizeSurchargeValue(opts.freight);

  if (parsed.hasServiceTiers || explicitParcel !== null || explicitFreight !== null) {
    return {
      hasServiceTiers: true,
      parcel: parsed.parcel ?? explicitParcel,
      freight: parsed.freight ?? explicitFreight,
      fallbackValue: null,
    };
  }

  return {
    hasServiceTiers: false,
    parcel: null,
    freight: null,
    fallbackValue: parsed.raw,
  };
}

export function formatSurchargeSummaryText(opts: {
  isUps: boolean;
  isFedEx?: boolean;
  hasOriginSurcharge?: boolean;
  hasDestinationSurcharge?: boolean;
  hasOriginRemoteSurcharge?: boolean;
  hasDestinationRemoteSurcharge?: boolean;
  isDomesticOnly?: boolean;
  surchargeUnspecified?: boolean;
  matchStatus?: CarrierRemoteMatchStatus;
}): string {
  const {
    isUps,
    isFedEx,
    hasOriginSurcharge,
    hasDestinationSurcharge,
    hasOriginRemoteSurcharge,
    hasDestinationRemoteSurcharge,
    isDomesticOnly,
    surchargeUnspecified,
    matchStatus,
  } = opts;
  const originRemote = hasOriginRemoteSurcharge ?? hasOriginSurcharge;
  const destRemote = hasDestinationRemoteSurcharge ?? hasDestinationSurcharge;

  if (matchStatus === "area_surcharge") {
    return "Standard area surcharge listed (no Remote/Extended Area charge applies)";
  }
  if (isDomesticOnly) {
    if (originRemote && destRemote) {
      return "Domestic shipments only (**): origin (pickup) & destination (delivery) surcharges do not apply to international shipments";
    }
    if (destRemote) {
      return "Domestic shipments only (**): destination (delivery) surcharge does not apply to international shipments";
    }
    if (originRemote) {
      return "Domestic shipments only (**): origin (pickup) surcharge does not apply to international shipments";
    }
  }
  if (originRemote && destRemote) {
    return "Origin (pickup) & destination (delivery) surcharges apply";
  }
  if (destRemote) {
    return hasOriginSurcharge && !originRemote
      ? "Remote charge applies on delivery only (standard Pickup Area Surcharge on origin)"
      : "Destination surcharge applies (delivery only)";
  }
  if (originRemote) {
    return hasDestinationSurcharge && !destRemote
      ? "Remote charge applies on pickup only (standard Delivery Area Surcharge on destination)"
      : "Origin surcharge applies (pickup only)";
  }
  if (isFedEx && surchargeUnspecified) {
    return "Remote area match (service tiers unspecified)";
  }
  if (isUps && surchargeUnspecified) {
    return "Remote area match (surcharge direction unspecified)";
  }
  return "Remote area surcharge applies";
}

/** Single-line concise summary for compact carrier result tiles. */
export function formatCompactSurchargeSummary(opts: {
  isUps: boolean;
  isFedEx?: boolean;
  hasOriginSurcharge?: boolean;
  hasDestinationSurcharge?: boolean;
  hasOriginRemoteSurcharge?: boolean;
  hasDestinationRemoteSurcharge?: boolean;
  isDomesticOnly?: boolean;
  surchargeUnspecified?: boolean;
  matchStatus?: CarrierRemoteMatchStatus;
}): string {
  const {
    isUps,
    isFedEx,
    hasOriginSurcharge,
    hasDestinationSurcharge,
    hasOriginRemoteSurcharge,
    hasDestinationRemoteSurcharge,
    isDomesticOnly,
    surchargeUnspecified,
    matchStatus,
  } = opts;
  const originRemote = hasOriginRemoteSurcharge ?? hasOriginSurcharge;
  const destRemote = hasDestinationRemoteSurcharge ?? hasDestinationSurcharge;

  if (matchStatus === "area_surcharge") {
    return "No Remote charge · Area surcharge";
  }
  if (isDomesticOnly) {
    if (originRemote && destRemote) return "Domestic only · Pickup & delivery";
    if (destRemote) return "Domestic only · Delivery";
    if (originRemote) return "Domestic only · Pickup";
  }
  if (originRemote && destRemote) {
    return "Pickup & delivery surcharges apply";
  }
  if (destRemote) {
    return "Delivery surcharge applies";
  }
  if (originRemote) {
    return "Pickup surcharge applies";
  }
  if (isFedEx && surchargeUnspecified) {
    return "Remote match · tiers unspecified";
  }
  if (isUps && surchargeUnspecified) {
    return "Remote match · direction unspecified";
  }
  return "Remote area surcharge applies";
}

/** Shortens verbose carrier surcharge labels for compact side-by-side pills while keeping full values in tooltips. */
export function formatCompactSurchargeValue(value: string | null | undefined): string {
  const tiered = parseServiceTierSurcharge(value);
  if (tiered.hasServiceTiers) {
    if (tiered.parcel && tiered.freight) {
      return tiered.parcel.toLowerCase() === tiered.freight.toLowerCase()
        ? `P/F: ${tiered.parcel}`
        : `P: ${tiered.parcel} · F: ${tiered.freight}`;
    }
    if (tiered.parcel) return `P: ${tiered.parcel}`;
    if (tiered.freight) return `F: ${tiered.freight}`;
    return "—";
  }
  const badge = formatSurchargeBadgeValue(value);
  if (badge === "None") return "—";
  if (badge === "Applies") return "Applies";
  const domesticOnly = isDomesticOnlySurcharge(badge);
  const cleaned = badge.replace(/\*\*+/g, "").replace(/\s+/g, " ").trim();
  if (/^pickup area surcharge$/i.test(cleaned)) return domesticOnly ? "Pickup Std**" : "Pickup Std";
  if (/^delivery area surcharge$/i.test(cleaned)) return domesticOnly ? "Delivery Std**" : "Delivery Std";
  const shortened = cleaned
    .replace(/\bExtended Area Surcharge\b/gi, "Extended")
    .replace(/\bRemote Pickup Area Surcharge\b/gi, "Remote")
    .replace(/\bRemote Area Surcharge\b/gi, "Remote")
    .replace(/\bPickup Area Surcharge\b/gi, "Pickup")
    .replace(/\bDelivery Area Surcharge\b/gi, "Delivery")
    .replace(/\s*-\s*Extended\b/gi, " Ext")
    .replace(/\s+/g, " ")
    .trim();
  return domesticOnly ? `${shortened}**` : shortened;
}

const CURRENCY_TOKEN =
  "(?:(?:US|CA|AU|NZ|HK|SG)?\\$|€|£|¥|₹|Rs\\.?|USD|EUR|GBP|PKR|CAD|AUD|AED|SAR|INR|CHF|JPY|CNY|RMB)";

const PAREN_AMOUNT_RE = new RegExp(
  `\\s*\\(${CURRENCY_TOKEN}\\s*[\\d,]+(?:\\.\\d+)?(?:\\s*/\\s*[a-zA-Z]+)?\\)`,
  "gi"
);
const PREFIX_AMOUNT_RE = new RegExp(
  `(?:^|[\\s\\-–—:,|/])${CURRENCY_TOKEN}\\s*[\\d,]+(?:\\.\\d+)?(?:\\s*/\\s*[a-zA-Z]+)?`,
  "gi"
);
const SUFFIX_AMOUNT_RE = new RegExp(
  `(?:^|[\\s\\-–—:,|/])[\\d,]+(?:\\.\\d+)?\\s*(?:USD|EUR|GBP|PKR|CAD|AUD|AED|SAR|INR|CHF|JPY|CNY|RMB)(?:\\s*/\\s*[a-zA-Z]+)?`,
  "gi"
);
const PURE_NUMERIC_AMOUNT_RE = /^[\d,]+(?:\.\d+)?(?:\s*\/\s*[a-zA-Z]+)?$/;

/**
 * Strips monetary or pure numeric surcharge amounts (e.g. "$25.00", "USD 35/kg", "Rs. 1,200", "45.00")
 * from carrier surcharge labels while preserving tier/region tags such as "Tier A", "(US48)", and "(AK)".
 */
export function stripSurchargeAmount(value: string | null | undefined): string {
  const norm = normalizeSurchargeValue(value);
  if (!norm) return "";
  if (PURE_NUMERIC_AMOUNT_RE.test(norm)) return "";
  return norm
    .replace(PAREN_AMOUNT_RE, "")
    .replace(PREFIX_AMOUNT_RE, "")
    .replace(SUFFIX_AMOUNT_RE, "")
    .replace(/\(\s*\)/g, "")
    .replace(/^[\s\-–—:,|]+|[\s\-–—:,|]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Formats a single non-empty surcharge or tier value for display on result tiles with any amount hidden. */
export function formatTileSurchargeLabel(value: string | null | undefined): string | null {
  const norm = normalizeSurchargeValue(value);
  if (!norm) return null;
  if (GENERIC_YES_TOKENS.has(norm.toLowerCase())) return "Applies";
  const stripped = stripSurchargeAmount(norm);
  if (!stripped) return "Applies";
  if (GENERIC_YES_TOKENS.has(stripped.toLowerCase())) return "Applies";
  return stripped;
}

/**
 * Formats full-width carrier result tile labels for Origin / Destination rows.
 * Keeps descriptive names readable (e.g. "Pickup Area Surcharge-Ext", "Delivery Area Surcharge-Ext"),
 * preserves "**" domestic-only markers, strips surcharge amounts, and drops "(US48)" so it is not
 * mistaken for a $48 fee amount (explained cleanly in the "i" summary popover).
 */
export function formatTileSurchargeValue(value: string | null | undefined): string {
  const tiered = parseServiceTierSurcharge(value);
  if (tiered.hasServiceTiers) {
    const parcel = formatTileSurchargeLabel(tiered.parcel);
    const freight = formatTileSurchargeLabel(tiered.freight);
    if (parcel && freight) {
      return parcel.toLowerCase() === freight.toLowerCase()
        ? `P/F: ${parcel}`
        : `P: ${parcel} · F: ${freight}`;
    }
    if (parcel) return `P: ${parcel}`;
    if (freight) return `F: ${freight}`;
    return "—";
  }
  const label = formatTileSurchargeLabel(value);
  if (!label) return "—";
  if (label === "Applies") return "Applies";
  return label
    .replace(/\s*\(US48\)/gi, "")
    .replace(/\s*-\s*Extended\b/gi, "-Ext")
    .replace(/\s+/g, " ")
    .trim();
}

/** Formats full hover tooltip copy for Origin (Pickup) and Destination (Delivery) surcharge pills without amounts. */
export function formatSurchargeTooltipText(
  directionLabel: string,
  value: string | null | undefined
): string {
  const tiered = parseServiceTierSurcharge(value);
  if (tiered.hasServiceTiers) {
    const parcelText = formatTileSurchargeLabel(tiered.parcel) ?? "None";
    const freightText = formatTileSurchargeLabel(tiered.freight) ?? "None";
    return `${directionLabel} — Parcel Services: ${parcelText} | Freight Services: ${freightText}`;
  }
  const kind = classifySurchargeKind(value);
  const label = (formatTileSurchargeLabel(value) ?? "None").replace(
    /\(US48\)/gi,
    "(Contiguous US)"
  );
  const domesticSuffix = isDomesticOnlySurcharge(value)
    ? " [Domestic shipments only — not applicable to international shipments]"
    : "";
  if (kind === "area_surcharge") {
    return `${directionLabel}: ${label} (standard area surcharge — no Remote/Extended Area charge)${domesticSuffix}`;
  }
  return `${directionLabel}: ${label}${domesticSuffix}`;
}

export type RemoteAreaEntryType = "postal_range" | "single_postal" | "city_only" | "combined";

export function classifyEntryType(area: {
  low?: string | null;
  high?: string | null;
  city?: string | null;
}): RemoteAreaEntryType {
  const low = String(area.low ?? "").trim();
  const high = String(area.high ?? "").trim();
  const city = String(area.city ?? "").trim();

  const hasPostal = Boolean((low && low !== "0") || (high && high !== "0"));
  const hasCity = Boolean(city && city.toLowerCase() !== "null");

  if (hasPostal && hasCity) return "combined";
  if (hasCity) return "city_only";
  if (low && high && low !== high) return "postal_range";
  return "single_postal";
}

export function entryTypeLabel(type: RemoteAreaEntryType): string {
  switch (type) {
    case "postal_range":
      return "Postal Range";
    case "single_postal":
      return "Single Postal";
    case "city_only":
      return "City Rule";
    case "combined":
      return "Postal + City";
  }
}

export function normalizePostal(val: string | null | undefined): string {
  return String(val ?? "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, " ");
}

/**
 * Checks whether a given postal/ZIP code falls inside a RemoteArea row's [low, high] range.
 * Handles numeric ranges (e.g. 1000..1999), exact codes, and alphanumeric/Canadian prefixes.
 */
export function isPostalMatch(
  area: { low?: string | null; high?: string | null },
  zipInput: string
): boolean {
  const q = normalizePostal(zipInput);
  if (!q) return false;

  const lowStr = normalizePostal(area.low);
  const highStr = normalizePostal(area.high);
  if ((!lowStr || lowStr === "0") && (!highStr || highStr === "0")) return false;

  // Exact match
  if (q === lowStr || q === highStr) return true;

  // Numeric range match when all relevant values are numeric (ignoring leading zeros)
  const isPureNumeric = (s: string) => /^\d+(\.\d+)?$/.test(s);
  if (isPureNumeric(q)) {
    const qNum = Number(q);
    const lowNum = isPureNumeric(lowStr) ? Number(lowStr) : NaN;
    const highNum = isPureNumeric(highStr) ? Number(highStr) : NaN;
    if (!Number.isNaN(lowNum) && !Number.isNaN(highNum)) {
      const min = Math.min(lowNum, highNum);
      const max = Math.max(lowNum, highNum);
      if (qNum >= min && qNum <= max) return true;
    } else if (!Number.isNaN(lowNum) && qNum === lowNum) {
      return true;
    } else if (!Number.isNaN(highNum) && qNum === highNum) {
      return true;
    }
  }

  // Lexicographical range check for same-length alphanumeric postal codes (e.g. A0A 1A0 - A0A 2Z9)
  const qCompact = q.replace(/\s+/g, "");
  const lowCompact = lowStr.replace(/\s+/g, "");
  const highCompact = highStr.replace(/\s+/g, "");
  if (
    lowCompact &&
    highCompact &&
    lowCompact.length === highCompact.length &&
    qCompact.length === lowCompact.length &&
    qCompact >= lowCompact &&
    qCompact <= highCompact
  ) {
    return true;
  }

  // Fallback substring check for partial code queries (>= 3 chars)
  if (qCompact.length >= 3) {
    if (lowCompact && lowCompact !== "0" && lowCompact.includes(qCompact)) return true;
    if (highCompact && highCompact !== "0" && highCompact.includes(qCompact)) return true;
  }

  return false;
}

export function isCityMatch(
  area: { city?: string | null },
  cityInput: string
): boolean {
  const q = String(cityInput ?? "").trim().toLowerCase();
  if (!q) return false;
  const areaCity = String(area.city ?? "").trim().toLowerCase();
  if (!areaCity || areaCity === "null") return false;
  return areaCity === q || areaCity.includes(q) || q.includes(areaCity);
}

export function escapeCsvCell(value: unknown): string {
  const str = String(value ?? "");
  return `"${str.replace(/"/g, '""')}"`;
}

export interface RemoteAreaRuleInput {
  company: string;
  country: string;
  iataCode?: string;
  low?: string;
  high?: string;
  city?: string | null;
  originSurcharge?: string | null;
  destinationSurcharge?: string | null;
}

export function validateRemoteAreaInput(input: Partial<RemoteAreaRuleInput>): {
  valid: boolean;
  error?: string;
  normalized?: {
    company: string;
    country: string;
    iataCode: string;
    low: string;
    high: string;
    city: string | null;
    originSurcharge: string | null;
    destinationSurcharge: string | null;
  };
} {
  const company = String(input.company ?? "").trim();
  const country = String(input.country ?? "").trim();
  const iataCode = String(input.iataCode ?? "").trim().toUpperCase() || country.slice(0, 3).toUpperCase();
  const low = String(input.low ?? "").trim();
  const high = String(input.high ?? "").trim();
  const rawCity = String(input.city ?? "").trim();
  const city = rawCity && rawCity.toLowerCase() !== "null" ? rawCity : null;
  const originSurcharge = normalizeSurchargeValue(input.originSurcharge);
  const destinationSurcharge = normalizeSurchargeValue(input.destinationSurcharge);

  if (!company) return { valid: false, error: "Carrier / company name is required." };
  if (!country) return { valid: false, error: "Country is required." };

  const hasLowHigh = Boolean((low && low !== "0") || (high && high !== "0"));
  if (!hasLowHigh && !city) {
    return {
      valid: false,
      error: "Provide either a postal code range (Low / High) or a City name.",
    };
  }

  return {
    valid: true,
    normalized: {
      company,
      country,
      iataCode,
      low: hasLowHigh ? low || high || "0" : "0",
      high: hasLowHigh ? high || low || "0" : "0",
      city,
      originSurcharge,
      destinationSurcharge,
    },
  };
}

export function getCarrierLogo(company: string): string | null {
  const u = (company || "").toUpperCase();
  if (u.includes("DHL")) return "/logo/DHL.png";
  if (u.includes("FEDEX")) return "/logo/FedEx.png";
  if (u.includes("UPS")) return "/logo/UPS.png";
  if (u.includes("ARAMEX")) return "/logo/Aramex.png";
  if (u.includes("DPD")) return "/logo/DPD.png";
  if (u.includes("SKYNET")) return "/logo/Skynet.png";
  if (u.includes("PARCELFORCE")) return "/logo/Parcelforce.png";
  return null;
}

export function round1(n: number): number {
  return Math.round((Number.isFinite(n) ? n : 0) * 10) / 10;
}

const COUNTRY_ALIAS_GROUPS: Record<string, string[]> = {
  US: ["US", "USA", "U.S.", "U.S.A.", "United States", "United States of America"],
  GB: ["GB", "UK", "U.K.", "United Kingdom", "Great Britain", "England"],
  AE: ["AE", "UAE", "U.A.E.", "United Arab Emirates"],
  KR: ["KR", "South Korea", "Korea, Republic of", "Republic of Korea"],
  RU: ["RU", "Russia", "Russian Federation"],
  NL: ["NL", "Netherlands", "Holland"],
  TR: ["TR", "Turkey", "Türkiye", "Turkiye"],
};

/** Returns deduplicated country code/name aliases for remote area lookups. */
export function getCountrySearchAliases(countryCode: string, countryName: string): string[] {
  const code = String(countryCode ?? "").trim();
  const name = String(countryName ?? "").trim();
  const codeUpper = code.toUpperCase();
  const out: string[] = [];
  const seen = new Set<string>();

  const push = (val: string) => {
    const t = val.trim();
    if (!t) return;
    const key = t.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push(t);
  };

  push(code);
  push(name);
  for (const alias of COUNTRY_ALIAS_GROUPS[codeUpper] ?? []) {
    push(alias);
  }
  return out;
}
