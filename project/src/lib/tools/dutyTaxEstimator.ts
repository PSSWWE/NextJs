/**
 * Scalable, dynamic Duty & Taxes Estimator engine.
 *
 * Supports:
 *   - 35+ major trade-destination regulatory profiles (FOB vs CIF valuation, VAT/GST/sales tax,
 *     duty & tax de minimis thresholds, U.S. MPF & HMF fees, indicative brokerage fees) plus
 *     sensible global fallback for any ISO 3166-1 alpha-2 country.
 *   - WCO HS Chapter (01–99) indicative MFN duty bands so HS lookups auto-populate realistic rates.
 *   - Multi-item shipments with proportional freight/insurance allocation and per-unit landed cost.
 *   - All major Incoterms (DDP, DAP, DDU, CIF, CFR, FOB, EXW) with explicit payer assignment.
 *   - Indicative multi-currency FX conversion with instant user overrides.
 *   - Bilateral tariff hints (e.g. CN -> US) & major trade bloc / FTA checks (USMCA, EU, EU-GB TCA).
 *   - Quote-aware CSV batch parsing & formula-injection-safe CSV export.
 *
 * Note: All rates, thresholds, and FX figures are indicative planning estimates and must be
 * confirmed with the destination customs authority or licensed broker prior to shipment.
 */

export type ValuationBasis = "FOB" | "CIF";
export type TransportMode = "air" | "sea" | "road";
export type Incoterm = "DAP" | "DDP" | "DDU" | "CIF" | "CFR" | "FOB" | "EXW";
export type ShipmentPurpose = "commercial" | "personal_gift" | "sample";

/** Date when built-in country baseline profiles were last reviewed against published rules. */
export const DUTY_RULES_LAST_REVIEWED = "2026-12-30";

export interface CountryDutyProfile {
  isoCode: string;
  name: string;
  currency: string;
  taxName: string;
  /** Standard headline VAT / GST / import tax rate in percent (e.g. 20 = 20%). */
  standardTaxRate: number;
  /** Customs duty de minimis threshold in local currency (0 = no exemption). */
  deMinimisDuty: number;
  /** Import VAT / GST de minimis threshold in local currency (0 = taxed from first unit). */
  deMinimisTax: number;
  /** Optional EU-style low-value consignment cap in local currency where a flat duty per line applies. */
  lowValueDutyThreshold?: number;
  /** Temporary flat-rate customs duty per declaration line when customsValue <= lowValueDutyThreshold. */
  lowValueFlatDutyPerLine?: number;
  /** Optional higher gift exemption for duty in local currency (informational/personal). */
  giftDeMinimisDuty?: number;
  /** Whether customs duty is assessed on goods value only (FOB) or goods + freight + insurance (CIF). */
  valuationBasis: ValuationBasis;
  /** Whether VAT/GST includes customs duty & additional tariffs in its taxable base. */
  taxIncludesDuty: boolean;
  /** Indicative default customs brokerage / disbursement fee in local currency. */
  brokerageFee: number;
  /** U.S.-style Merchandise Processing Fee rate (e.g. 0.003464 = 0.3464%). */
  mpfRate?: number;
  mpfMin?: number;
  mpfMax?: number;
  /** U.S.-style Harbor Maintenance Fee rate on sea freight (e.g. 0.00125 = 0.125%). */
  hmfRate?: number;
  /** Whether the profile uses global fallback defaults rather than a country-specific entry. */
  isFallback?: boolean;
  note: string;
}

export interface HsChapterDutyBand {
  label: string;
  defaultRate: number;
  minRate: number;
  maxRate: number;
}

export interface DutyTaxItemInput {
  id: string;
  description: string;
  hsCode?: string;
  category?: string;
  quantity: number;
  unitPrice: number;
  weightKg?: number;
  /** Override duty rate % (null/undefined = auto from HS chapter or default). */
  dutyRateOverride?: number | null;
  /** Optional extra tariff / anti-dumping / Section 301 / excise rate %. */
  extraTariffRate?: number | null;
}

export interface DutyTaxEstimatorInput {
  originCountry: string;
  destinationCountry: string;
  invoiceCurrency: string;
  incoterm: Incoterm;
  transportMode: TransportMode;
  purpose: ShipmentPurpose;
  freightCost: number;
  insuranceMode: "flat" | "percent";
  insuranceValue: number;
  items: DutyTaxItemInput[];
  /** Optional override: destination-to-invoice FX rate (1 unit of invoiceCurrency = X destinationCurrency). */
  fxRateOverride?: number | null;
  /** Optional override: flat tax/VAT rate %. */
  taxRateOverride?: number | null;
  /** Optional override: global duty rate % applied to items without explicit item override. */
  globalDutyRateOverride?: number | null;
  /** Optional override: customs brokerage / disbursement fee in destination currency. */
  brokerageFeeOverride?: number | null;
  /** Optional override: treat shipment as qualifying for preferential 0% FTA origin duty. */
  preferentialOrigin?: boolean;
  /** Optional override: global additional tariff % (e.g. origin-based surtax). */
  globalExtraTariffRate?: number | null;
  /** Optional override: custom duty de minimis threshold in destination currency (e.g. 800 for eligible US Section 321). */
  customDutyDeMinimisOverride?: number | null;
  /** Optional live FX table (units per 1 USD) fetched from `/api/public/fx-rates`. */
  liveFxTable?: Readonly<Record<string, number>> | null;
}

export interface DutyTaxLineResult {
  id: string;
  description: string;
  hsCode: string;
  chapter: string | null;
  categoryLabel: string;
  quantity: number;
  unitPriceInvoice: number;
  goodsValueInvoice: number;
  allocatedFreightInvoice: number;
  allocatedInsuranceInvoice: number;
  customsValueInvoice: number;
  dutyRatePct: number;
  extraTariffRatePct: number;
  dutyAmountDest: number;
  extraTariffAmountDest: number;
  taxAmountDest: number;
  totalLineTaxAndDutyDest: number;
  totalLineLandedInvoice: number;
  unitLandedCostInvoice: number;
}

export interface DutyTaxBreakdownItem {
  key: string;
  label: string;
  amountInvoice: number;
  amountDest: number;
  shareOfLandedPct: number;
  colorClass: string;
}

export interface DutyTaxEstimatorResult {
  originCountry: string;
  destinationProfile: CountryDutyProfile;
  invoiceCurrency: string;
  destCurrency: string;
  fxRateUsed: number;
  fxIsOverride: boolean;
  incoterm: Incoterm;
  payerRole: "Shipper / Seller" | "Receiver / Importer";
  payerExplanation: string;
  valuationBasis: ValuationBasis;
  goodsValueInvoice: number;
  freightCostInvoice: number;
  insuranceCostInvoice: number;
  cifValueInvoice: number;
  customsValueInvoice: number;
  customsValueDest: number;
  dutyExemptByDeMinimis: boolean;
  taxExemptByDeMinimis: boolean;
  lowValueFlatDutyApplied: boolean;
  lowValueFlatDutyTotalDest: number;
  dutyThresholdDest: number;
  taxThresholdDest: number;
  customsDutyDest: number;
  additionalTariffDest: number;
  mpfFeeDest: number;
  hmfFeeDest: number;
  importFeesDest: number;
  taxRateUsedPct: number;
  taxableBaseDest: number;
  vatOrTaxDest: number;
  brokerageFeeDest: number;
  totalDutiesAndTaxesDest: number;
  totalDutiesAndTaxesInvoice: number;
  totalLandedCostInvoice: number;
  totalLandedCostDest: number;
  effectiveDutyRatePct: number;
  effectiveTaxAndDutyRatePct: number;
  landedCostMultiplier: number;
  totalWeightKg: number;
  tradeBlocNotice: string | null;
  lineResults: DutyTaxLineResult[];
  breakdown: DutyTaxBreakdownItem[];
  formulaSteps: string[];
  notices: string[];
}

/**
 * Indicative FX rates expressed as units of currency per 1 USD.
 * Users can override the live FX rate directly in the calculator at any time.
 */
export const INDICATIVE_FX_PER_USD: Readonly<Record<string, number>> = {
  USD: 1,
  EUR: 0.92,
  GBP: 0.79,
  CAD: 1.38,
  AUD: 1.53,
  NZD: 1.66,
  CHF: 0.88,
  JPY: 152,
  CNY: 7.24,
  HKD: 7.78,
  SGD: 1.34,
  AED: 3.6725,
  SAR: 3.75,
  QAR: 3.64,
  KWD: 0.31,
  BHD: 0.376,
  OMR: 0.385,
  PKR: 278,
  INR: 84.5,
  BDT: 119.5,
  LKR: 295,
  MYR: 4.45,
  THB: 34.5,
  VND: 25300,
  IDR: 15800,
  PHP: 58.2,
  KRW: 1390,
  TWD: 32.3,
  TRY: 34.6,
  BRL: 5.85,
  MXN: 20.1,
  ZAR: 18.1,
  EGP: 49.5,
  NGN: 1650,
  ILS: 3.72,
  SEK: 10.6,
  NOK: 10.9,
  DKK: 6.86,
  PLN: 3.98,
  CZK: 23.4,
  HUF: 378,
  RON: 4.58,
};

export const SUPPORTED_CURRENCIES: readonly string[] = Object.keys(INDICATIVE_FX_PER_USD);

/** Currency conversion helper using live FX table (when provided) or static indicative snapshot. */
export function getIndicativeFxRate(
  fromCurrency: string,
  toCurrency: string,
  fxTable?: Readonly<Record<string, number>> | null
): number {
  const from = fromCurrency.trim().toUpperCase();
  const to = toCurrency.trim().toUpperCase();
  if (!from || !to || from === to) return 1;
  const table = fxTable ?? INDICATIVE_FX_PER_USD;
  const fromPerUsd = table[from] ?? INDICATIVE_FX_PER_USD[from];
  const toPerUsd = table[to] ?? INDICATIVE_FX_PER_USD[to];
  if (!fromPerUsd || !toPerUsd) return 1;
  return toPerUsd / fromPerUsd;
}

const EU_MEMBER_CODES = new Set([
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR",
  "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL",
  "PL", "PT", "RO", "SK", "SI", "ES", "SE",
]);

function makeEuProfile(isoCode: string, name: string, standardTaxRate: number, currency = "EUR"): CountryDutyProfile {
  const eurToLocal = currency === "EUR" ? 1 : getIndicativeFxRate("EUR", currency);
  const lowValueCap = currency === "EUR" ? 150 : Math.round(150 * eurToLocal);
  const flatDutyPerLine = currency === "EUR" ? 3 : round2(3 * eurToLocal);
  return {
    isoCode,
    name,
    currency,
    taxName: "VAT",
    standardTaxRate,
    deMinimisDuty: 0,
    deMinimisTax: 0,
    lowValueDutyThreshold: lowValueCap,
    lowValueFlatDutyPerLine: flatDutyPerLine,
    valuationBasis: "CIF",
    taxIncludesDuty: true,
    brokerageFee: currency === "EUR" ? 14 : Math.round(14 * eurToLocal),
    note: `Indicative (Reg. EU 2026/382, eff. July 1, 2026): €150 duty exemption removed — temporary €3/line flat duty applies on B2C consignments ≤ €150; ${standardTaxRate}% VAT applies from €0 (CIF basis).`,
  };
}

/**
 * Curated destination country duty & tax profiles (headline indicative rules, reviewed 2026-12-30).
 * Unlisted ISO-2 countries fall back cleanly to `getCountryDutyProfile()`.
 */
export const COUNTRY_DUTY_PROFILES: Readonly<Record<string, CountryDutyProfile>> = {
  US: {
    isoCode: "US",
    name: "United States",
    currency: "USD",
    taxName: "Import Tax",
    standardTaxRate: 0,
    deMinimisDuty: 0,
    deMinimisTax: 0,
    valuationBasis: "FOB",
    taxIncludesDuty: false,
    brokerageFee: 15,
    mpfRate: 0.003464,
    mpfMin: 34.58,
    mpfMax: 670.86,
    hmfRate: 0.00125,
    note: "FOB valuation. FY2027 MPF (eff. Oct 1, 2026): 0.3464% (min $34.58, max $670.86) + 0.125% sea HMF. Section 321 $800 de minimis has been widely suspended/changed — override threshold only if eligible. State sales tax excluded.",
  },
  GB: {
    isoCode: "GB",
    name: "United Kingdom",
    currency: "GBP",
    taxName: "VAT",
    standardTaxRate: 20,
    deMinimisDuty: 135,
    deMinimisTax: 0,
    giftDeMinimisDuty: 39,
    valuationBasis: "CIF",
    taxIncludesDuty: true,
    brokerageFee: 12,
    note: "UK charges 20% VAT from £0 (point-of-sale or import) and customs duty above £135 (CIF basis).",
  },
  CA: {
    isoCode: "CA",
    name: "Canada",
    currency: "CAD",
    taxName: "GST/HST",
    standardTaxRate: 5,
    deMinimisDuty: 20,
    deMinimisTax: 20,
    giftDeMinimisDuty: 60,
    valuationBasis: "FOB",
    taxIncludesDuty: true,
    brokerageFee: 18,
    note: "FOB valuation. 5% federal GST shown (provincial HST/PST up to 15% varies). Courier thresholds: CAD 40 (duty/tax-free) and CAD 150 (duty-free under CUSMA/USMCA from US/MX).",
  },
  AU: {
    isoCode: "AU",
    name: "Australia",
    currency: "AUD",
    taxName: "GST",
    standardTaxRate: 10,
    deMinimisDuty: 1000,
    deMinimisTax: 0,
    valuationBasis: "FOB",
    taxIncludesDuty: true,
    brokerageFee: 18,
    note: "FOB valuation. 10% GST applies from AUD 0 on low-value imported goods; customs duty typically applies above AUD 1,000.",
  },
  NZ: {
    isoCode: "NZ",
    name: "New Zealand",
    currency: "NZD",
    taxName: "GST",
    standardTaxRate: 15,
    deMinimisDuty: 1000,
    deMinimisTax: 0,
    valuationBasis: "CIF",
    taxIncludesDuty: true,
    brokerageFee: 20,
    note: "15% GST applies on low-value goods from NZD 0; customs duty applies above NZD 1,000.",
  },
  DE: makeEuProfile("DE", "Germany", 19),
  FR: makeEuProfile("FR", "France", 20),
  IT: makeEuProfile("IT", "Italy", 22),
  ES: makeEuProfile("ES", "Spain", 21),
  NL: makeEuProfile("NL", "Netherlands", 21),
  BE: makeEuProfile("BE", "Belgium", 21),
  AT: makeEuProfile("AT", "Austria", 20),
  IE: makeEuProfile("IE", "Ireland", 23),
  PT: makeEuProfile("PT", "Portugal", 23),
  FI: makeEuProfile("FI", "Finland", 25.5),
  DK: makeEuProfile("DK", "Denmark", 25, "DKK"),
  SE: makeEuProfile("SE", "Sweden", 25, "SEK"),
  PL: makeEuProfile("PL", "Poland", 23, "PLN"),
  CZ: makeEuProfile("CZ", "Czechia", 21, "CZK"),
  HU: makeEuProfile("HU", "Hungary", 27, "HUF"),
  RO: makeEuProfile("RO", "Romania", 19, "RON"),
  GR: makeEuProfile("GR", "Greece", 24),
  LU: makeEuProfile("LU", "Luxembourg", 17),
  CH: {
    isoCode: "CH",
    name: "Switzerland",
    currency: "CHF",
    taxName: "VAT",
    standardTaxRate: 8.1,
    deMinimisDuty: 0,
    deMinimisTax: 62,
    valuationBasis: "CIF",
    taxIncludesDuty: true,
    brokerageFee: 16,
    note: "8.1% VAT; Swiss customs duties are typically weight-based for commercial goods (industrial tariffs abolished for most goods in 2024).",
  },
  NO: {
    isoCode: "NO",
    name: "Norway",
    currency: "NOK",
    taxName: "VAT",
    standardTaxRate: 25,
    deMinimisDuty: 3000,
    deMinimisTax: 0,
    valuationBasis: "CIF",
    taxIncludesDuty: true,
    brokerageFee: 160,
    note: "VOEC scheme collects 25% VAT from NOK 0; customs duty applies above NOK 3,000 (food/textiles may differ).",
  },
  AE: {
    isoCode: "AE",
    name: "United Arab Emirates",
    currency: "AED",
    taxName: "VAT",
    standardTaxRate: 5,
    deMinimisDuty: 300,
    deMinimisTax: 0,
    valuationBasis: "CIF",
    taxIncludesDuty: true,
    brokerageFee: 35,
    note: "Standard 5% VAT applies from AED 0; 5% GCC customs duty typically applies above AED 300 CIF.",
  },
  SA: {
    isoCode: "SA",
    name: "Saudi Arabia",
    currency: "SAR",
    taxName: "VAT",
    standardTaxRate: 15,
    deMinimisDuty: 1000,
    deMinimisTax: 0,
    valuationBasis: "CIF",
    taxIncludesDuty: true,
    brokerageFee: 45,
    note: "15% VAT applies on imports; customs duty typically applies above SAR 1,000 CIF (varies by HS code).",
  },
  QA: {
    isoCode: "QA",
    name: "Qatar",
    currency: "QAR",
    taxName: "VAT",
    standardTaxRate: 0,
    deMinimisDuty: 1000,
    deMinimisTax: 0,
    valuationBasis: "CIF",
    taxIncludesDuty: false,
    brokerageFee: 35,
    note: "GCC customs duty typically applies above QAR 1,000 CIF; verify current excise/VAT rules.",
  },
  KW: {
    isoCode: "KW",
    name: "Kuwait",
    currency: "KWD",
    taxName: "VAT",
    standardTaxRate: 0,
    deMinimisDuty: 100,
    deMinimisTax: 0,
    valuationBasis: "CIF",
    taxIncludesDuty: false,
    brokerageFee: 4,
    note: "GCC customs duty (commonly 5%) typically applies on commercial CIF value above KWD 100.",
  },
  PK: {
    isoCode: "PK",
    name: "Pakistan",
    currency: "PKR",
    taxName: "Sales Tax",
    standardTaxRate: 18,
    deMinimisDuty: 0,
    deMinimisTax: 0,
    valuationBasis: "CIF",
    taxIncludesDuty: true,
    brokerageFee: 2500,
    note: "CIF valuation. Additional Regulatory Duty, Additional Customs Duty, and withholding income tax may apply depending on HS code and importer NTN/ATL status.",
  },
  IN: {
    isoCode: "IN",
    name: "India",
    currency: "INR",
    taxName: "IGST",
    standardTaxRate: 18,
    deMinimisDuty: 0,
    deMinimisTax: 0,
    valuationBasis: "CIF",
    taxIncludesDuty: true,
    brokerageFee: 850,
    note: "CIF valuation. Social Welfare Surcharge (10% of BCD) and IGST (5–28% by HS code) typically apply; KYC is mandatory for clearance.",
  },
  CN: {
    isoCode: "CN",
    name: "China",
    currency: "CNY",
    taxName: "VAT",
    standardTaxRate: 13,
    deMinimisDuty: 0,
    deMinimisTax: 0,
    valuationBasis: "CIF",
    taxIncludesDuty: true,
    brokerageFee: 80,
    note: "13% standard VAT (9% for select goods) + MFN customs duty on CIF basis. Cross-border e-commerce pilot rates differ.",
  },
  JP: {
    isoCode: "JP",
    name: "Japan",
    currency: "JPY",
    taxName: "Consumption Tax",
    standardTaxRate: 10,
    deMinimisDuty: 10000,
    deMinimisTax: 10000,
    valuationBasis: "CIF",
    taxIncludesDuty: true,
    brokerageFee: 1500,
    note: "Personal imports generally exempt under JPY 10,000 customs value (footwear/knitwear excluded).",
  },
  KR: {
    isoCode: "KR",
    name: "South Korea",
    currency: "KRW",
    taxName: "VAT",
    standardTaxRate: 10,
    deMinimisDuty: 200000,
    deMinimisTax: 200000,
    valuationBasis: "CIF",
    taxIncludesDuty: true,
    brokerageFee: 15000,
    note: "10% VAT + duty on CIF basis. Personal-use list clearance exempt under ~$150 ($200 from US) excluding restricted items.",
  },
  SG: {
    isoCode: "SG",
    name: "Singapore",
    currency: "SGD",
    taxName: "GST",
    standardTaxRate: 9,
    deMinimisDuty: 400,
    deMinimisTax: 0,
    valuationBasis: "CIF",
    taxIncludesDuty: true,
    brokerageFee: 15,
    note: "9% GST applies from SGD 0 on low-value goods via OVR; customs duty applies mainly to liquor, tobacco, vehicles & petroleum.",
  },
  HK: {
    isoCode: "HK",
    name: "Hong Kong",
    currency: "HKD",
    taxName: "GST/VAT",
    standardTaxRate: 0,
    deMinimisDuty: 0,
    deMinimisTax: 0,
    valuationBasis: "CIF",
    taxIncludesDuty: false,
    brokerageFee: 0,
    note: "Free port: 0% VAT/GST and 0% customs duty on most goods (excise applies to alcohol, tobacco, hydrocarbon oil, and methyl alcohol).",
  },
  MY: {
    isoCode: "MY",
    name: "Malaysia",
    currency: "MYR",
    taxName: "SST",
    standardTaxRate: 10,
    deMinimisDuty: 500,
    deMinimisTax: 0,
    valuationBasis: "CIF",
    taxIncludesDuty: true,
    brokerageFee: 35,
    note: "10% LVG sales tax applies on low-value online imports; customs duty generally applies above MYR 500 CIF.",
  },
  TH: {
    isoCode: "TH",
    name: "Thailand",
    currency: "THB",
    taxName: "VAT",
    standardTaxRate: 7,
    deMinimisDuty: 0,
    deMinimisTax: 0,
    valuationBasis: "CIF",
    taxIncludesDuty: true,
    brokerageFee: 250,
    note: "Thailand abolished the THB 1,500 online-import exemption; 7% VAT and applicable customs duties apply from THB 1 (CIF basis).",
  },
  TR: {
    isoCode: "TR",
    name: "Türkiye",
    currency: "TRY",
    taxName: "VAT",
    standardTaxRate: 20,
    deMinimisDuty: 0,
    deMinimisTax: 0,
    valuationBasis: "CIF",
    taxIncludesDuty: true,
    brokerageFee: 350,
    note: "20% KDV (VAT) plus customs/special consumption taxes may apply depending on HS code and origin.",
  },
  BR: {
    isoCode: "BR",
    name: "Brazil",
    currency: "BRL",
    taxName: "ICMS",
    standardTaxRate: 17,
    deMinimisDuty: 0,
    deMinimisTax: 0,
    valuationBasis: "CIF",
    taxIncludesDuty: true,
    brokerageFee: 85,
    note: "Brazil charges high combined import duty (up to 60% simplified), state ICMS (cascading ~17–20%), and courier fees.",
  },
  MX: {
    isoCode: "MX",
    name: "Mexico",
    currency: "MXN",
    taxName: "IVA",
    standardTaxRate: 16,
    deMinimisDuty: 1000,
    deMinimisTax: 1000,
    valuationBasis: "CIF",
    taxIncludesDuty: true,
    brokerageFee: 250,
    note: "16% IVA; simplified courier rates and thresholds vary under USMCA vs non-FTA origins.",
  },
  ZA: {
    isoCode: "ZA",
    name: "South Africa",
    currency: "ZAR",
    taxName: "VAT",
    standardTaxRate: 15,
    deMinimisDuty: 500,
    deMinimisTax: 0,
    valuationBasis: "FOB",
    taxIncludesDuty: true,
    brokerageFee: 180,
    note: "15% VAT calculated on customs value plus 10% uplift (ATV) and duty; verify exact SARS tariff code.",
  },
};

/** Resolve a destination country's duty profile, falling back gracefully for any ISO-2 country. */
export function getCountryDutyProfile(isoCode: string, countryName?: string): CountryDutyProfile {
  const code = (isoCode || "").trim().toUpperCase();
  const known = COUNTRY_DUTY_PROFILES[code];
  if (known) return known;
  return {
    isoCode: code || "XX",
    name: countryName || code || "Destination",
    currency: "USD",
    taxName: "VAT/GST",
    standardTaxRate: 15,
    deMinimisDuty: 0,
    deMinimisTax: 0,
    valuationBasis: "CIF",
    taxIncludesDuty: true,
    brokerageFee: 15,
    isFallback: true,
    note: "Generic international estimate (15% VAT/GST, CIF basis). Override tax %, duty %, currency, and thresholds for this country as needed.",
  };
}

/** WCO HS Chapter (01–99) indicative MFN duty rate bands. */
export const HS_CHAPTER_DUTY_BANDS: Readonly<Record<string, HsChapterDutyBand>> = {
  "01": { label: "Live Animals", defaultRate: 5, minRate: 0, maxRate: 15 },
  "02": { label: "Meat & Edible Offal", defaultRate: 12, minRate: 0, maxRate: 30 },
  "03": { label: "Fish & Seafood", defaultRate: 6, minRate: 0, maxRate: 15 },
  "04": { label: "Dairy & Eggs", defaultRate: 15, minRate: 5, maxRate: 35 },
  "09": { label: "Coffee, Tea & Spices", defaultRate: 4, minRate: 0, maxRate: 12 },
  "19": { label: "Baked Goods & Cereals", defaultRate: 10, minRate: 0, maxRate: 25 },
  "21": { label: "Misc. Food Preparations", defaultRate: 10, minRate: 2, maxRate: 20 },
  "22": { label: "Beverages & Spirits", defaultRate: 12, minRate: 0, maxRate: 35 },
  "24": { label: "Tobacco Products", defaultRate: 25, minRate: 10, maxRate: 60 },
  "30": { label: "Pharmaceuticals", defaultRate: 0, minRate: 0, maxRate: 5 },
  "33": { label: "Cosmetics & Skincare", defaultRate: 6, minRate: 0, maxRate: 15 },
  "34": { label: "Soaps & Cleaners", defaultRate: 6, minRate: 0, maxRate: 12 },
  "39": { label: "Plastics & Articles", defaultRate: 6.5, minRate: 0, maxRate: 15 },
  "40": { label: "Rubber & Articles", defaultRate: 5, minRate: 0, maxRate: 12 },
  "42": { label: "Leather Goods & Bags", defaultRate: 9.7, minRate: 3, maxRate: 20 },
  "48": { label: "Paper & Cardboard", defaultRate: 2.5, minRate: 0, maxRate: 10 },
  "49": { label: "Books & Printed Matter", defaultRate: 0, minRate: 0, maxRate: 5 },
  "50": { label: "Silk", defaultRate: 8, minRate: 0, maxRate: 15 },
  "52": { label: "Cotton Textiles", defaultRate: 10, minRate: 4, maxRate: 18 },
  "54": { label: "Man-made Filaments", defaultRate: 10, minRate: 4, maxRate: 18 },
  "58": { label: "Special Woven Fabrics", defaultRate: 10, minRate: 4, maxRate: 18 },
  "60": { label: "Knitted Fabrics", defaultRate: 10, minRate: 4, maxRate: 18 },
  "61": { label: "Apparel (Knitted/Crocheted)", defaultRate: 12, minRate: 5, maxRate: 25 },
  "62": { label: "Apparel (Woven)", defaultRate: 12, minRate: 5, maxRate: 28 },
  "63": { label: "Home Textiles & Linen", defaultRate: 10, minRate: 4, maxRate: 20 },
  "64": { label: "Footwear", defaultRate: 14, minRate: 5, maxRate: 35 },
  "65": { label: "Headgear", defaultRate: 8, minRate: 0, maxRate: 18 },
  "69": { label: "Ceramics & Pottery", defaultRate: 7, minRate: 0, maxRate: 15 },
  "70": { label: "Glass & Glassware", defaultRate: 7, minRate: 0, maxRate: 15 },
  "71": { label: "Jewelry & Precious Metals", defaultRate: 5.5, minRate: 0, maxRate: 15 },
  "73": { label: "Iron & Steel Articles", defaultRate: 4, minRate: 0, maxRate: 15 },
  "76": { label: "Aluminum Articles", defaultRate: 5, minRate: 0, maxRate: 15 },
  "82": { label: "Tools & Cutlery", defaultRate: 5, minRate: 0, maxRate: 12 },
  "83": { label: "Metal Hardware", defaultRate: 4.5, minRate: 0, maxRate: 12 },
  "84": { label: "Machinery & Computers", defaultRate: 1.5, minRate: 0, maxRate: 8 },
  "85": { label: "Electrical & Electronics", defaultRate: 2.5, minRate: 0, maxRate: 10 },
  "87": { label: "Vehicles & Parts", defaultRate: 7.5, minRate: 0, maxRate: 25 },
  "90": { label: "Optical & Medical Instruments", defaultRate: 2, minRate: 0, maxRate: 8 },
  "91": { label: "Watches & Clocks", defaultRate: 6, minRate: 0, maxRate: 12 },
  "94": { label: "Furniture & Lighting", defaultRate: 3.5, minRate: 0, maxRate: 12 },
  "95": { label: "Toys, Games & Sports", defaultRate: 4.7, minRate: 0, maxRate: 15 },
  "96": { label: "Misc. Manufactured Goods", defaultRate: 5, minRate: 0, maxRate: 12 },
};

export const QUICK_PRODUCT_CATEGORIES: ReadonlyArray<{
  key: string;
  label: string;
  sampleHs: string;
  defaultRate: number;
}> = [
  { key: "electronics", label: "Electronics & Gadgets", sampleHs: "8517.13", defaultRate: 2.5 },
  { key: "computers", label: "Laptops & Computers", sampleHs: "8471.30", defaultRate: 0 },
  { key: "apparel_knit", label: "Apparel (T-Shirts / Knit)", sampleHs: "6109.10", defaultRate: 12 },
  { key: "apparel_woven", label: "Apparel (Shirts / Woven)", sampleHs: "6205.20", defaultRate: 12 },
  { key: "footwear", label: "Footwear & Sneakers", sampleHs: "6403.99", defaultRate: 14 },
  { key: "bags", label: "Leather Goods & Bags", sampleHs: "4202.91", defaultRate: 9.7 },
  { key: "cosmetics", label: "Cosmetics & Skincare", sampleHs: "3304.99", defaultRate: 6 },
  { key: "jewelry", label: "Jewelry & Watches", sampleHs: "7113.19", defaultRate: 5.5 },
  { key: "home_textiles", label: "Home Textiles / Bedding", sampleHs: "6302.60", defaultRate: 10 },
  { key: "furniture", label: "Furniture & Lighting", sampleHs: "9403.60", defaultRate: 3.5 },
  { key: "toys", label: "Toys & Sports Goods", sampleHs: "9503.00", defaultRate: 4.7 },
  { key: "pharma", label: "Pharmaceuticals / Books", sampleHs: "3004.90", defaultRate: 0 },
  { key: "machinery", label: "Machinery & Industrial Parts", sampleHs: "8481.80", defaultRate: 2.5 },
  { key: "general", label: "General Merchandise", sampleHs: "", defaultRate: 5 },
];

/** Extract the 2-digit WCO chapter from any HS code string. */
export function extractHsChapter(hsCode?: string | null): string | null {
  const digits = String(hsCode ?? "").replace(/\D/g, "");
  if (digits.length < 2) return null;
  const chapter = digits.slice(0, 2);
  const num = Number(chapter);
  if (num < 1 || num > 99) return null;
  return chapter;
}

/** Suggest an indicative MFN duty rate & category from an HS code or fallback category key. */
export function resolveIndicativeDutyRate(hsCode?: string | null, categoryKey?: string | null): {
  chapter: string | null;
  categoryLabel: string;
  rate: number;
} {
  const chapter = extractHsChapter(hsCode);
  if (chapter && HS_CHAPTER_DUTY_BANDS[chapter]) {
    const band = HS_CHAPTER_DUTY_BANDS[chapter];
    return { chapter, categoryLabel: band.label, rate: band.defaultRate };
  }
  const byCat = QUICK_PRODUCT_CATEGORIES.find((c) => c.key === categoryKey);
  if (byCat) {
    return { chapter, categoryLabel: byCat.label, rate: byCat.defaultRate };
  }
  if (chapter) {
    return { chapter, categoryLabel: `HS Chapter ${chapter}`, rate: 5 };
  }
  return { chapter: null, categoryLabel: "General Merchandise", rate: 5 };
}

/** Detect major bilateral trade bloc / tariff-alert notices between origin and destination. */
export function detectTradeBlocNotice(originIso: string, destIso: string): string | null {
  const orig = originIso.trim().toUpperCase();
  const dest = destIso.trim().toUpperCase();
  if (!orig || !dest || orig === dest) return null;

  if (EU_MEMBER_CODES.has(orig) && EU_MEMBER_CODES.has(dest)) {
    return "Intra-EU shipment: generally free of customs duties under the EU Single Market.";
  }
  if (
    (orig === "GB" && EU_MEMBER_CODES.has(dest)) ||
    (dest === "GB" && EU_MEMBER_CODES.has(orig))
  ) {
    return "EU–UK Trade and Cooperation Agreement (TCA): qualifying originating goods may receive 0% customs duty with a valid statement of origin.";
  }
  const usmca = new Set(["US", "CA", "MX"]);
  if (usmca.has(orig) && usmca.has(dest)) {
    return "USMCA trade corridor: qualifying originating goods may qualify for 0% preferential duty (toggle Preferential FTA if certified).";
  }
  if (orig === "CN" && dest === "US") {
    return "CN → US corridor: additional origin-based tariffs (e.g. Section 301 / IEEPA) frequently apply on top of base MFN duty. Enter an Extra Tariff % if applicable.";
  }
  if (orig === "PK" && EU_MEMBER_CODES.has(dest)) {
    return "Pakistan → EU corridor: eligible goods may qualify for reduced/0% duty under GSP+ with valid REX origin declaration.";
  }
  const gcc = new Set(["AE", "SA", "QA", "KW", "BH", "OM"]);
  if (gcc.has(orig) && gcc.has(dest)) {
    return "Intra-GCC trade corridor: qualifying goods with GCC Certificate of Origin may receive preferential customs treatment.";
  }
  return null;
}

function round2(value: number): number {
  return Math.round((Number.isFinite(value) ? value : 0) * 100) / 100;
}

function clampPct(value: number | null | undefined): number {
  if (value === null || value === undefined || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(200, value));
}

/**
 * Estimate customs duties, VAT/GST, import fees, brokerage, and total landed cost.
 */
export function estimateDutyAndTaxes(
  input: DutyTaxEstimatorInput,
  destinationName?: string
): DutyTaxEstimatorResult {
  const originIso = (input.originCountry || "").trim().toUpperCase();
  const destIso = (input.destinationCountry || "").trim().toUpperCase();
  const profile = getCountryDutyProfile(destIso, destinationName);

  const invoiceCurrency = (input.invoiceCurrency || "USD").trim().toUpperCase();
  const destCurrency = profile.currency;
  const fxIsOverride =
    typeof input.fxRateOverride === "number" &&
    Number.isFinite(input.fxRateOverride) &&
    input.fxRateOverride > 0;
  const fxRateUsed = fxIsOverride
    ? input.fxRateOverride!
    : getIndicativeFxRate(invoiceCurrency, destCurrency, input.liveFxTable);

  const toDest = (inv: number) => inv * fxRateUsed;
  const toInv = (dest: number) => (fxRateUsed > 0 ? dest / fxRateUsed : dest);

  const validItems = input.items.filter((item) => item.quantity > 0 && item.unitPrice >= 0);
  const goodsValueInvoice = round2(
    validItems.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0)
  );
  const totalWeightKg = round2(
    validItems.reduce((sum, item) => sum + (Number(item.weightKg) || 0) * item.quantity, 0)
  );

  const freightCostInvoice = round2(Math.max(0, Number(input.freightCost) || 0));
  const rawInsurance = Math.max(0, Number(input.insuranceValue) || 0);
  const insuranceCostInvoice = round2(
    input.insuranceMode === "percent" ? (goodsValueInvoice * rawInsurance) / 100 : rawInsurance
  );

  const cifValueInvoice = round2(goodsValueInvoice + freightCostInvoice + insuranceCostInvoice);
  const valuationBasis = profile.valuationBasis;
  const customsValueInvoice = valuationBasis === "FOB" ? goodsValueInvoice : cifValueInvoice;
  const customsValueDest = round2(toDest(customsValueInvoice));

  const effectiveDutyThreshold =
    typeof input.customDutyDeMinimisOverride === "number" &&
    Number.isFinite(input.customDutyDeMinimisOverride) &&
    input.customDutyDeMinimisOverride >= 0
      ? input.customDutyDeMinimisOverride
      : input.purpose === "personal_gift" && typeof profile.giftDeMinimisDuty === "number"
        ? profile.giftDeMinimisDuty
        : profile.deMinimisDuty;
  const effectiveTaxThreshold = profile.deMinimisTax;

  const dutyExemptByDeMinimis =
    effectiveDutyThreshold > 0 && customsValueDest <= effectiveDutyThreshold;
  const taxExemptByDeMinimis =
    effectiveTaxThreshold > 0 && customsValueDest <= effectiveTaxThreshold;

  const taxRateUsedPct =
    typeof input.taxRateOverride === "number" && Number.isFinite(input.taxRateOverride)
      ? clampPct(input.taxRateOverride)
      : profile.standardTaxRate;

  const isIntraEu = EU_MEMBER_CODES.has(originIso) && EU_MEMBER_CODES.has(destIso) && originIso !== destIso;
  const hasExplicitDutyOverride =
    (typeof input.globalDutyRateOverride === "number" && Number.isFinite(input.globalDutyRateOverride)) ||
    validItems.some((it) => typeof it.dutyRateOverride === "number" && Number.isFinite(it.dutyRateOverride));
  const lowValueFlatDutyApplied = Boolean(
    !isIntraEu &&
      !input.preferentialOrigin &&
      !dutyExemptByDeMinimis &&
      !hasExplicitDutyOverride &&
      typeof profile.lowValueDutyThreshold === "number" &&
      typeof profile.lowValueFlatDutyPerLine === "number" &&
      customsValueDest > 0 &&
      customsValueDest <= profile.lowValueDutyThreshold
  );

  let customsDutyDestRaw = 0;
  let additionalTariffDestRaw = 0;
  let lowValueFlatDutyTotalRaw = 0;

  const lineDrafts = validItems.map((item) => {
    const lineGoodsInv = item.quantity * item.unitPrice;
    const share = goodsValueInvoice > 0 ? lineGoodsInv / goodsValueInvoice : validItems.length > 0 ? 1 / validItems.length : 0;
    const allocatedFreightInv = freightCostInvoice * share;
    const allocatedInsuranceInv = insuranceCostInvoice * share;
    const lineCustomsInv =
      valuationBasis === "FOB"
        ? lineGoodsInv
        : lineGoodsInv + allocatedFreightInv + allocatedInsuranceInv;
    const lineCustomsDest = toDest(lineCustomsInv);

    const suggested = resolveIndicativeDutyRate(item.hsCode, item.category);
    let dutyRatePct: number;
    let dutyAmtDest: number;
    if (isIntraEu || input.preferentialOrigin) {
      dutyRatePct = 0;
      dutyAmtDest = 0;
    } else if (lowValueFlatDutyApplied) {
      dutyAmtDest = profile.lowValueFlatDutyPerLine!;
      lowValueFlatDutyTotalRaw += dutyAmtDest;
      dutyRatePct = lineCustomsDest > 0 ? (dutyAmtDest / lineCustomsDest) * 100 : 0;
    } else {
      if (typeof item.dutyRateOverride === "number" && Number.isFinite(item.dutyRateOverride)) {
        dutyRatePct = clampPct(item.dutyRateOverride);
      } else if (
        typeof input.globalDutyRateOverride === "number" &&
        Number.isFinite(input.globalDutyRateOverride)
      ) {
        dutyRatePct = clampPct(input.globalDutyRateOverride);
      } else {
        dutyRatePct = suggested.rate;
      }
      dutyAmtDest = dutyExemptByDeMinimis ? 0 : (lineCustomsDest * dutyRatePct) / 100;
    }

    const extraTariffRatePct =
      typeof item.extraTariffRate === "number" && Number.isFinite(item.extraTariffRate)
        ? clampPct(item.extraTariffRate)
        : clampPct(input.globalExtraTariffRate);

    const extraAmtDest = dutyExemptByDeMinimis ? 0 : (lineCustomsDest * extraTariffRatePct) / 100;

    customsDutyDestRaw += dutyAmtDest;
    additionalTariffDestRaw += extraAmtDest;

    return {
      item,
      suggested,
      share,
      lineGoodsInv,
      allocatedFreightInv,
      allocatedInsuranceInv,
      lineCustomsInv,
      lineCustomsDest,
      dutyRatePct,
      extraTariffRatePct,
      dutyAmtDest,
      extraAmtDest,
    };
  });

  const customsDutyDest = round2(customsDutyDestRaw);
  const additionalTariffDest = round2(additionalTariffDestRaw);
  const lowValueFlatDutyTotalDest = round2(lowValueFlatDutyTotalRaw);

  // U.S.-style MPF & HMF import fees (only when applicable above duty de minimis)
  let mpfFeeDest = 0;
  let hmfFeeDest = 0;
  if (!dutyExemptByDeMinimis && !isIntraEu && customsValueDest > 0) {
    if (profile.mpfRate && !input.preferentialOrigin) {
      const rawMpf = customsValueDest * profile.mpfRate;
      const min = profile.mpfMin ?? 0;
      const max = profile.mpfMax ?? Infinity;
      mpfFeeDest = round2(Math.min(max, Math.max(min, rawMpf)));
    }
    if (profile.hmfRate && input.transportMode === "sea") {
      hmfFeeDest = round2(customsValueDest * profile.hmfRate);
    }
  }
  const importFeesDest = round2(mpfFeeDest + hmfFeeDest);

  const taxableBaseDest = round2(
    profile.taxIncludesDuty
      ? customsValueDest + customsDutyDest + additionalTariffDest
      : customsValueDest
  );
  const vatOrTaxDest = taxExemptByDeMinimis ? 0 : round2((taxableBaseDest * taxRateUsedPct) / 100);

  const hasCustomsClearanceCharge =
    !isIntraEu && (customsDutyDest > 0 || additionalTariffDest > 0 || vatOrTaxDest > 0 || !dutyExemptByDeMinimis);
  const brokerageFeeDest =
    typeof input.brokerageFeeOverride === "number" && Number.isFinite(input.brokerageFeeOverride)
      ? round2(Math.max(0, input.brokerageFeeOverride))
      : hasCustomsClearanceCharge
        ? profile.brokerageFee
        : 0;

  const totalDutiesAndTaxesDest = round2(
    customsDutyDest + additionalTariffDest + importFeesDest + vatOrTaxDest + brokerageFeeDest
  );
  const totalDutiesAndTaxesInvoice = round2(toInv(totalDutiesAndTaxesDest));
  const totalLandedCostInvoice = round2(
    goodsValueInvoice + freightCostInvoice + insuranceCostInvoice + totalDutiesAndTaxesInvoice
  );
  const totalLandedCostDest = round2(toDest(totalLandedCostInvoice));

  const effectiveDutyRatePct =
    goodsValueInvoice > 0
      ? round2((toInv(customsDutyDest + additionalTariffDest) / goodsValueInvoice) * 100)
      : 0;
  const effectiveTaxAndDutyRatePct =
    goodsValueInvoice > 0 ? round2((totalDutiesAndTaxesInvoice / goodsValueInvoice) * 100) : 0;
  const landedCostMultiplier =
    goodsValueInvoice > 0 ? round2(totalLandedCostInvoice / goodsValueInvoice) : 0;

  const lineResults: DutyTaxLineResult[] = lineDrafts.map((d) => {
    const lineTaxableDest = profile.taxIncludesDuty
      ? d.lineCustomsDest + d.dutyAmtDest + d.extraAmtDest
      : d.lineCustomsDest;
    const lineTaxDest = taxExemptByDeMinimis ? 0 : (lineTaxableDest * taxRateUsedPct) / 100;
    const lineSharedFeesDest = (importFeesDest + brokerageFeeDest) * d.share;
    const lineDutyTaxDest = d.dutyAmtDest + d.extraAmtDest + lineTaxDest + lineSharedFeesDest;
    const lineLandedInv =
      d.lineGoodsInv + d.allocatedFreightInv + d.allocatedInsuranceInv + toInv(lineDutyTaxDest);

    return {
      id: d.item.id,
      description: d.item.description || d.suggested.categoryLabel,
      hsCode: (d.item.hsCode ?? "").trim(),
      chapter: d.suggested.chapter,
      categoryLabel: d.suggested.categoryLabel,
      quantity: d.item.quantity,
      unitPriceInvoice: round2(d.item.unitPrice),
      goodsValueInvoice: round2(d.lineGoodsInv),
      allocatedFreightInvoice: round2(d.allocatedFreightInv),
      allocatedInsuranceInvoice: round2(d.allocatedInsuranceInv),
      customsValueInvoice: round2(d.lineCustomsInv),
      dutyRatePct: round2(d.dutyRatePct),
      extraTariffRatePct: round2(d.extraTariffRatePct),
      dutyAmountDest: round2(d.dutyAmtDest),
      extraTariffAmountDest: round2(d.extraAmtDest),
      taxAmountDest: round2(lineTaxDest),
      totalLineTaxAndDutyDest: round2(lineDutyTaxDest),
      totalLineLandedInvoice: round2(lineLandedInv),
      unitLandedCostInvoice: d.item.quantity > 0 ? round2(lineLandedInv / d.item.quantity) : 0,
    };
  });

  const payerRole: "Shipper / Seller" | "Receiver / Importer" =
    input.incoterm === "DDP" ? "Shipper / Seller" : "Receiver / Importer";
  const payerExplanation =
    input.incoterm === "DDP"
      ? "Under DDP (Delivered Duty Paid), the shipper/seller pays import duties, taxes, and clearance fees."
      : `Under ${input.incoterm}, the receiver/importer is typically billed duties, taxes, and clearance fees upon import.`;

  const pctOfLanded = (amtInv: number) =>
    totalLandedCostInvoice > 0 ? round2((amtInv / totalLandedCostInvoice) * 100) : 0;

  const freightPlusInsInv = round2(freightCostInvoice + insuranceCostInvoice);
  const dutyPlusExtraInv = round2(toInv(customsDutyDest + additionalTariffDest));
  const feesPlusBrokerInv = round2(toInv(importFeesDest + brokerageFeeDest));
  const taxInv = round2(toInv(vatOrTaxDest));

  const breakdown: DutyTaxBreakdownItem[] = [
    {
      key: "goods",
      label: "Goods Value",
      amountInvoice: goodsValueInvoice,
      amountDest: round2(toDest(goodsValueInvoice)),
      shareOfLandedPct: pctOfLanded(goodsValueInvoice),
      colorClass: "bg-[#0057FF]",
    },
    {
      key: "shipping",
      label: "Freight & Insurance",
      amountInvoice: freightPlusInsInv,
      amountDest: round2(toDest(freightPlusInsInv)),
      shareOfLandedPct: pctOfLanded(freightPlusInsInv),
      colorClass: "bg-sky-500",
    },
    {
      key: "duty",
      label: "Customs Duty & Tariffs",
      amountInvoice: dutyPlusExtraInv,
      amountDest: round2(customsDutyDest + additionalTariffDest),
      shareOfLandedPct: pctOfLanded(dutyPlusExtraInv),
      colorClass: "bg-amber-500",
    },
    {
      key: "tax",
      label: profile.taxName,
      amountInvoice: taxInv,
      amountDest: vatOrTaxDest,
      shareOfLandedPct: pctOfLanded(taxInv),
      colorClass: "bg-rose-500",
    },
    {
      key: "fees",
      label: "Brokerage & Fees",
      amountInvoice: feesPlusBrokerInv,
      amountDest: round2(importFeesDest + brokerageFeeDest),
      shareOfLandedPct: pctOfLanded(feesPlusBrokerInv),
      colorClass: "bg-violet-500",
    },
  ].filter((b) => b.amountInvoice > 0);

  const formulaSteps: string[] = [
    `Goods Value (FOB): ${invoiceCurrency} ${goodsValueInvoice.toFixed(2)}`,
    `Freight + Insurance: ${invoiceCurrency} ${freightCostInvoice.toFixed(2)} + ${insuranceCostInvoice.toFixed(2)} = ${invoiceCurrency} ${freightPlusInsInv.toFixed(2)}`,
    `Customs Valuation (${valuationBasis}): ${invoiceCurrency} ${customsValueInvoice.toFixed(2)} × ${fxRateUsed.toFixed(4)} = ${destCurrency} ${customsValueDest.toFixed(2)}`,
    dutyExemptByDeMinimis
      ? `Customs Duty: Exempt (customs value ≤ ${destCurrency} ${effectiveDutyThreshold.toFixed(2)} de minimis)`
      : lowValueFlatDutyApplied
        ? `Customs Duty (EU Reg. 2026/382 flat rate ≤ ${destCurrency} ${profile.lowValueDutyThreshold}): ${validItems.length} line(s) × ${destCurrency} ${profile.lowValueFlatDutyPerLine?.toFixed(2)} = ${destCurrency} ${lowValueFlatDutyTotalDest.toFixed(2)}`
        : `Customs Duty & Extra Tariffs: ${destCurrency} ${customsDutyDest.toFixed(2)} + ${additionalTariffDest.toFixed(2)}`,
    taxExemptByDeMinimis
      ? `${profile.taxName}: Exempt (customs value ≤ ${destCurrency} ${effectiveTaxThreshold.toFixed(2)} de minimis)`
      : `${profile.taxName} (${taxRateUsedPct}% on ${profile.taxIncludesDuty ? "customs value + duty" : "customs value"}): ${destCurrency} ${taxableBaseDest.toFixed(2)} × ${taxRateUsedPct}% = ${destCurrency} ${vatOrTaxDest.toFixed(2)}`,
    importFeesDest > 0
      ? `Import Fees (MPF ${mpfFeeDest.toFixed(2)} + HMF ${hmfFeeDest.toFixed(2)}): ${destCurrency} ${importFeesDest.toFixed(2)}`
      : "Additional Government Processing Fees: None applied",
    `Clearance / Brokerage Fee: ${destCurrency} ${brokerageFeeDest.toFixed(2)}`,
    `Total Landed Cost: ${invoiceCurrency} ${totalLandedCostInvoice.toFixed(2)} (${destCurrency} ${totalLandedCostDest.toFixed(2)})`,
  ];

  const tradeBlocNotice = detectTradeBlocNotice(originIso, destIso);
  const notices: string[] = [profile.note];
  if (tradeBlocNotice) notices.push(tradeBlocNotice);
  if (input.purpose === "sample") {
    notices.push(
      "Commercial samples must be marked 'No Commercial Value / Sample' and mutilated/unfit for resale where required to qualify for exemptions."
    );
  }
  if (fxIsOverride) {
    notices.push(`Using custom exchange rate: 1 ${invoiceCurrency} = ${fxRateUsed} ${destCurrency}.`);
  } else if (invoiceCurrency !== destCurrency) {
    notices.push(
      `Using indicative exchange rate: 1 ${invoiceCurrency} ≈ ${fxRateUsed.toFixed(4)} ${destCurrency}. Override if needed.`
    );
  }

  return {
    originCountry: originIso,
    destinationProfile: profile,
    invoiceCurrency,
    destCurrency,
    fxRateUsed,
    fxIsOverride,
    incoterm: input.incoterm,
    payerRole,
    payerExplanation,
    valuationBasis,
    goodsValueInvoice,
    freightCostInvoice,
    insuranceCostInvoice,
    cifValueInvoice,
    customsValueInvoice,
    customsValueDest,
    dutyExemptByDeMinimis,
    taxExemptByDeMinimis,
    lowValueFlatDutyApplied,
    lowValueFlatDutyTotalDest,
    dutyThresholdDest: effectiveDutyThreshold,
    taxThresholdDest: effectiveTaxThreshold,
    customsDutyDest,
    additionalTariffDest,
    mpfFeeDest,
    hmfFeeDest,
    importFeesDest,
    taxRateUsedPct,
    taxableBaseDest,
    vatOrTaxDest,
    brokerageFeeDest,
    totalDutiesAndTaxesDest,
    totalDutiesAndTaxesInvoice,
    totalLandedCostInvoice,
    totalLandedCostDest,
    effectiveDutyRatePct,
    effectiveTaxAndDutyRatePct,
    landedCostMultiplier,
    totalWeightKg,
    tradeBlocNotice,
    lineResults,
    breakdown,
    formulaSteps,
    notices,
  };
}

/** Quote-aware RFC 4180 CSV row parser for Multi-SKU import. */
export function parseDutyCsvRows(csvText: string): string[][] {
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
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
    } else {
      field += ch;
    }
  }
  row.push(field.trim());
  if (row.some((c) => c.length > 0)) rows.push(row);
  return rows;
}

/** Parse SKU CSV rows (with or without headers) into `DutyTaxItemInput[]`. */
export function parseDutyItemsCsv(csvText: string): DutyTaxItemInput[] {
  const raw = parseDutyCsvRows(csvText);
  if (raw.length === 0) return [];

  const headerNorm = raw[0].map((h) => h.toLowerCase().replace(/[\s-]+/g, "_"));
  const findCol = (aliases: string[]) => headerNorm.findIndex((c) => aliases.includes(c));
  const descIdx = findCol(["description", "product", "item", "name"]);
  const hsIdx = findCol(["hs_code", "hscode", "hs", "tariff", "tariff_code"]);
  const qtyIdx = findCol(["qty", "quantity", "units"]);
  const priceIdx = findCol(["unit_price", "price", "value", "unit_value"]);
  const weightIdx = findCol(["weight_kg", "weight", "kg"]);
  const dutyIdx = findCol(["duty_rate", "duty_pct", "duty"]);
  const extraIdx = findCol(["extra_tariff", "extra_tariff_rate", "tariff_extra"]);

  const hasHeader = descIdx !== -1 || hsIdx !== -1 || priceIdx !== -1;
  const dataRows = hasHeader ? raw.slice(1) : raw;

  return dataRows
    .map((cols, idx): DutyTaxItemInput | null => {
      const description = hasHeader ? (descIdx >= 0 ? cols[descIdx] ?? "" : "") : cols[0] ?? "";
      const hsCode = hasHeader ? (hsIdx >= 0 ? cols[hsIdx] ?? "" : "") : cols[1] ?? "";
      const qtyRaw = Number(hasHeader ? (qtyIdx >= 0 ? cols[qtyIdx] : 1) : cols[2] ?? 1);
      const priceRaw = Number(hasHeader ? (priceIdx >= 0 ? cols[priceIdx] : 0) : cols[3] ?? 0);
      const weightRaw = Number(hasHeader ? (weightIdx >= 0 ? cols[weightIdx] : 0) : cols[4] ?? 0);
      const dutyText = hasHeader ? (dutyIdx >= 0 ? cols[dutyIdx] ?? "" : "") : cols[5] ?? "";
      const extraText = hasHeader ? (extraIdx >= 0 ? cols[extraIdx] ?? "" : "") : cols[6] ?? "";

      if (!Number.isFinite(priceRaw) || priceRaw < 0 || !Number.isFinite(qtyRaw) || qtyRaw <= 0) {
        return null;
      }
      const dutyNum = dutyText.trim() !== "" ? Number(dutyText) : null;
      const extraNum = extraText.trim() !== "" ? Number(extraText) : null;

      return {
        id: `csv-${idx + 1}-${hsCode || "item"}`,
        description: description || `Item ${idx + 1}`,
        hsCode,
        quantity: qtyRaw,
        unitPrice: priceRaw,
        weightKg: Number.isFinite(weightRaw) && weightRaw > 0 ? weightRaw : 0,
        dutyRateOverride: dutyNum !== null && Number.isFinite(dutyNum) ? dutyNum : null,
        extraTariffRate: extraNum !== null && Number.isFinite(extraNum) ? extraNum : null,
      };
    })
    .filter((item): item is DutyTaxItemInput => item !== null);
}

function csvEscape(value: string): string {
  const raw = value ?? "";
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

/** Serialize an estimate result into an RFC 4180 formula-safe CSV report. */
export function serializeDutyEstimateCsv(result: DutyTaxEstimatorResult): string {
  const header = [
    "Item",
    "HS Code",
    "Category",
    "Qty",
    `Unit Price (${result.invoiceCurrency})`,
    `Goods Value (${result.invoiceCurrency})`,
    `Alloc Freight (${result.invoiceCurrency})`,
    `Alloc Insurance (${result.invoiceCurrency})`,
    "Duty %",
    "Extra Tariff %",
    `Duty (${result.destCurrency})`,
    `Extra Tariff (${result.destCurrency})`,
    `${result.destinationProfile.taxName} (${result.destCurrency})`,
    `Total Duty+Tax+Fees (${result.destCurrency})`,
    `Landed Total (${result.invoiceCurrency})`,
    `Landed / Unit (${result.invoiceCurrency})`,
  ];
  const lines = [header.map(csvEscape).join(",")];
  for (const row of result.lineResults) {
    lines.push(
      [
        row.description,
        row.hsCode,
        row.categoryLabel,
        String(row.quantity),
        row.unitPriceInvoice.toFixed(2),
        row.goodsValueInvoice.toFixed(2),
        row.allocatedFreightInvoice.toFixed(2),
        row.allocatedInsuranceInvoice.toFixed(2),
        row.dutyRatePct.toFixed(2),
        row.extraTariffRatePct.toFixed(2),
        row.dutyAmountDest.toFixed(2),
        row.extraTariffAmountDest.toFixed(2),
        row.taxAmountDest.toFixed(2),
        row.totalLineTaxAndDutyDest.toFixed(2),
        row.totalLineLandedInvoice.toFixed(2),
        row.unitLandedCostInvoice.toFixed(2),
      ]
        .map(csvEscape)
        .join(",")
    );
  }
  lines.push(
    [
      "TOTAL",
      "",
      `${result.originCountry} -> ${result.destinationProfile.isoCode} (${result.incoterm} / ${result.valuationBasis})`,
      "",
      "",
      result.goodsValueInvoice.toFixed(2),
      result.freightCostInvoice.toFixed(2),
      result.insuranceCostInvoice.toFixed(2),
      "",
      "",
      result.customsDutyDest.toFixed(2),
      result.additionalTariffDest.toFixed(2),
      result.vatOrTaxDest.toFixed(2),
      result.totalDutiesAndTaxesDest.toFixed(2),
      result.totalLandedCostInvoice.toFixed(2),
      "",
    ]
      .map(csvEscape)
      .join(",")
  );
  return lines.join("\r\n");
}
