import { type SupportedCurrency } from "./types";

// Reference exchange rates relative to 1 USD for side-by-side quote comparison.
const USD_RATES: Record<SupportedCurrency, number> = {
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

export function convertCurrency(
  amount: number,
  fromCurrency: string,
  toCurrency: string
): number {
  const fromRate = USD_RATES[fromCurrency.toUpperCase() as SupportedCurrency] ?? 1;
  const toRate = USD_RATES[toCurrency.toUpperCase() as SupportedCurrency] ?? 1;
  if (fromCurrency.toUpperCase() === toCurrency.toUpperCase()) return amount;
  const inUsd = amount / fromRate;
  return inUsd * toRate;
}

export function formatMoney(amount: number, currency: string): string {
  const rounded =
    amount >= 100
      ? Math.round(amount).toLocaleString()
      : amount.toLocaleString(undefined, { maximumFractionDigits: 2 });
  return `${currency.toUpperCase()} ${rounded}`;
}
