import { type SupportedCurrency } from "./types";

// Fallback exchange rates relative to 1 USD when live FX fetch is unavailable.
const DEFAULT_USD_RATES: Record<SupportedCurrency, number> = {
  USD: 1,
  EUR: 0.92,
  GBP: 0.79,
  AED: 3.6725,
  SAR: 3.75,
  PKR: 278.5,
  CNY: 7.24,
  SGD: 1.34,
  CAD: 1.39,
  AUD: 1.54,
  TRY: 34.6,
  INR: 84.4,
};

export type ExchangeRateSnapshot = {
  base: "USD";
  rates: Record<string, number>;
  source: "live" | "fallback";
  updatedAt: string;
};

export function getDefaultUsdRates(): Record<string, number> {
  return { ...DEFAULT_USD_RATES };
}

export function convertCurrency(
  amount: number,
  fromCurrency: string,
  toCurrency: string,
  customRates?: Record<string, number>
): number {
  const ratesMap: Record<string, number> = customRates ?? DEFAULT_USD_RATES;
  const fromCode = fromCurrency.toUpperCase();
  const toCode = toCurrency.toUpperCase();
  if (fromCode === toCode) return amount;
  const fromRate =
    ratesMap[fromCode] ??
    DEFAULT_USD_RATES[fromCode as SupportedCurrency] ??
    1;
  const toRate =
    ratesMap[toCode] ??
    DEFAULT_USD_RATES[toCode as SupportedCurrency] ??
    1;
  const inUsd = amount / fromRate;
  return inUsd * toRate;
}

export function formatMoney(
  amount: number,
  currency: string,
  locale = "en"
): string {
  const intlLocale =
    locale === "ur"
      ? "ur-PK"
      : locale === "ar"
        ? "ar-AE"
        : locale === "zh"
          ? "zh-CN"
          : locale === "de"
            ? "de-DE"
            : locale === "es"
              ? "es-ES"
              : "en-US";
  const rounded =
    amount >= 100
      ? Math.round(amount).toLocaleString(intlLocale)
      : amount.toLocaleString(intlLocale, { maximumFractionDigits: 2 });
  return `${currency.toUpperCase()} ${rounded}`;
}
