import { NextResponse } from "next/server";
import { getDefaultUsdRates, type ExchangeRateSnapshot } from "@/lib/marketplace/currency";
import { SUPPORTED_CURRENCIES } from "@/lib/marketplace/types";

const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
let cachedRates: { data: ExchangeRateSnapshot; expiresAt: number } | null = null;

export async function GET() {
  if (cachedRates && cachedRates.expiresAt > Date.now()) {
    return NextResponse.json(cachedRates.data);
  }

  const fallback = getDefaultUsdRates();
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const res = await fetch("https://open.er-api.com/v6/latest/USD", {
      signal: controller.signal,
      cache: "no-store",
    });
    clearTimeout(timer);

    if (res.ok) {
      const json = (await res.json()) as {
        result?: string;
        rates?: Record<string, number>;
      };
      if (json.result === "success" && json.rates) {
        const merged: Record<string, number> = { ...fallback };
        for (const code of SUPPORTED_CURRENCIES) {
          const val = json.rates[code];
          if (typeof val === "number" && val > 0) {
            merged[code] = val;
          }
        }
        const snapshot: ExchangeRateSnapshot = {
          base: "USD",
          rates: merged,
          source: "live",
          updatedAt: new Date().toISOString(),
        };
        cachedRates = { data: snapshot, expiresAt: Date.now() + CACHE_TTL_MS };
        return NextResponse.json(snapshot);
      }
    }
  } catch {
    // fallback below
  }

  const fallbackSnapshot: ExchangeRateSnapshot = {
    base: "USD",
    rates: fallback,
    source: "fallback",
    updatedAt: new Date().toISOString(),
  };
  return NextResponse.json(fallbackSnapshot);
}
