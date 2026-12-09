import type { MarketplaceLocale } from "./i18n";

export type CountryBusinessProfile = {
  countryCode: string;
  countryName: string;
  dialCode: string;
  defaultCurrency: string;
  timeZone: string;
  postalLabel: string;
  regionLabel: string;
  verificationDocLabel: string;
  verificationPlaceholder: string;
};

export const INTERNATIONAL_PROFILES: CountryBusinessProfile[] = [
  {
    countryCode: "PK",
    countryName: "Pakistan",
    dialCode: "+92",
    defaultCurrency: "PKR",
    timeZone: "Asia/Karachi",
    postalLabel: "Postal Code",
    regionLabel: "Province",
    verificationDocLabel: "SECP / NTN Registration #",
    verificationPlaceholder: "e.g. NTN-1234567-8 / SECP-00912",
  },
  {
    countryCode: "AE",
    countryName: "United Arab Emirates",
    dialCode: "+971",
    defaultCurrency: "AED",
    timeZone: "Asia/Dubai",
    postalLabel: "P.O. Box / Postal",
    regionLabel: "Emirate",
    verificationDocLabel: "DED Trade License / TRN #",
    verificationPlaceholder: "e.g. DED-884210 / TRN-100234",
  },
  {
    countryCode: "SA",
    countryName: "Saudi Arabia",
    dialCode: "+966",
    defaultCurrency: "SAR",
    timeZone: "Asia/Riyadh",
    postalLabel: "National Postal Code",
    regionLabel: "Province",
    verificationDocLabel: "CR Number / ZATCA VAT #",
    verificationPlaceholder: "e.g. CR-1010456789",
  },
  {
    countryCode: "GB",
    countryName: "United Kingdom",
    dialCode: "+44",
    defaultCurrency: "GBP",
    timeZone: "Europe/London",
    postalLabel: "Postcode",
    regionLabel: "County",
    verificationDocLabel: "Companies House / EORI / VAT #",
    verificationPlaceholder: "e.g. CH-09123456 / GB123456789",
  },
  {
    countryCode: "US",
    countryName: "United States",
    dialCode: "+1",
    defaultCurrency: "USD",
    timeZone: "America/New_York",
    postalLabel: "ZIP Code",
    regionLabel: "State",
    verificationDocLabel: "EIN / USDOT / FMC License #",
    verificationPlaceholder: "e.g. EIN-12-3456789 / USDOT-99210",
  },
  {
    countryCode: "DE",
    countryName: "Germany",
    dialCode: "+49",
    defaultCurrency: "EUR",
    timeZone: "Europe/Berlin",
    postalLabel: "PLZ (Postal Code)",
    regionLabel: "Bundesland",
    verificationDocLabel: "Handelsregister / EORI / USt-IdNr",
    verificationPlaceholder: "e.g. HRB-12345 / DE123456789",
  },
  {
    countryCode: "CN",
    countryName: "China",
    dialCode: "+86",
    defaultCurrency: "CNY",
    timeZone: "Asia/Shanghai",
    postalLabel: "Postal Code",
    regionLabel: "Province",
    verificationDocLabel: "USCC (Unified Social Credit Code)",
    verificationPlaceholder: "e.g. 91310000MA1FL1234X",
  },
  {
    countryCode: "SG",
    countryName: "Singapore",
    dialCode: "+65",
    defaultCurrency: "SGD",
    timeZone: "Asia/Singapore",
    postalLabel: "Postal Code",
    regionLabel: "District",
    verificationDocLabel: "ACRA UEN / GST #",
    verificationPlaceholder: "e.g. UEN-201912345K",
  },
];

export const GLOBAL_TIMEZONES = [
  { value: "UTC", label: "UTC (Coordinated Universal Time)" },
  { value: "Asia/Karachi", label: "PKT · Asia/Karachi (UTC+5)" },
  { value: "Asia/Dubai", label: "GST · Asia/Dubai (UTC+4)" },
  { value: "Asia/Riyadh", label: "AST · Asia/Riyadh (UTC+3)" },
  { value: "Europe/London", label: "GMT/BST · Europe/London" },
  { value: "Europe/Berlin", label: "CET · Europe/Berlin" },
  { value: "America/New_York", label: "EST/EDT · America/New_York" },
  { value: "Asia/Shanghai", label: "CST · Asia/Shanghai (UTC+8)" },
  { value: "Asia/Singapore", label: "SGT · Asia/Singapore (UTC+8)" },
] as const;

export function getCountryBusinessProfile(
  countryName?: string | null
): CountryBusinessProfile {
  const q = (countryName || "").trim().toLowerCase();
  const matched = INTERNATIONAL_PROFILES.find(
    (p) => p.countryName.toLowerCase() === q || p.countryCode.toLowerCase() === q
  );
  return (
    matched ?? {
      countryCode: "GLOBAL",
      countryName: countryName || "International",
      dialCode: "+",
      defaultCurrency: "USD",
      timeZone: "UTC",
      postalLabel: "Postal / ZIP Code",
      regionLabel: "State / Province",
      verificationDocLabel: "Business Registration / Tax ID / IATA / FIATA #",
      verificationPlaceholder: "e.g. REG-2026-001",
    }
  );
}

function toIntlLocale(locale: MarketplaceLocale): string {
  switch (locale) {
    case "ar":
      return "ar-AE";
    case "ur":
      return "ur-PK";
    case "es":
      return "es-ES";
    case "zh":
      return "zh-CN";
    case "de":
      return "de-DE";
    default:
      return "en-US";
  }
}

export function formatIntlDateTime(
  isoDate: string,
  locale: MarketplaceLocale = "en",
  timeZone = "UTC"
): string {
  try {
    return new Intl.DateTimeFormat(toIntlLocale(locale), {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone,
    }).format(new Date(isoDate));
  } catch {
    return new Date(isoDate).toLocaleString();
  }
}

export function formatIntlNumber(
  value: number,
  locale: MarketplaceLocale = "en"
): string {
  try {
    return new Intl.NumberFormat(toIntlLocale(locale)).format(value);
  } catch {
    return value.toLocaleString();
  }
}
