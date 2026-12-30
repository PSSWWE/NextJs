import { createHandler, ok } from "@/lib/api/handler";
import { getPublicToolsFlags } from "@/lib/publicToolsConfig";
import {
  INDICATIVE_FX_PER_USD,
  SUPPORTED_CURRENCIES,
} from "@/lib/tools/dutyTaxEstimator";

const FX_CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours

interface CachedFxPayload {
  rates: Record<string, number>;
  updatedAt: string;
  fetchedAtMs: number;
}

let cachedFx: CachedFxPayload | null = null;

function pickSupportedRates(raw: Record<string, unknown>): Record<string, number> {
  const picked: Record<string, number> = { ...INDICATIVE_FX_PER_USD };
  for (const code of SUPPORTED_CURRENCIES) {
    const val = Number(raw[code]);
    if (Number.isFinite(val) && val > 0) {
      picked[code] = val;
    }
  }
  picked.USD = 1;
  return picked;
}

export const GET = createHandler(
  {
    auth: "none",
    rateLimit: { requests: 60, windowMs: 60_000 },
    errorMessage: "Failed to load exchange rates",
  },
  async () => {
    const flags = await getPublicToolsFlags();
    if (!flags.dutyTaxEnabled) {
      return ok({ success: false, error: "Duty & Taxes Estimator is currently disabled." }, 403);
    }

    const now = Date.now();
    if (cachedFx && now - cachedFx.fetchedAtMs < FX_CACHE_TTL_MS) {
      return ok({
        success: true,
        source: "live",
        provider: "ExchangeRate-API",
        updatedAt: cachedFx.updatedAt,
        rates: cachedFx.rates,
      });
    }

    try {
      const res = await fetch("https://open.er-api.com/v6/latest/USD", {
        next: { revalidate: 21600 },
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) throw new Error(`FX upstream HTTP ${res.status}`);
      const json = (await res.json()) as {
        result?: string;
        rates?: Record<string, unknown>;
        time_last_update_utc?: string;
      };
      if (json.result !== "success" || !json.rates) {
        throw new Error("Unexpected FX upstream payload");
      }

      const rates = pickSupportedRates(json.rates);
      const updatedAt = json.time_last_update_utc || new Date(now).toISOString();
      cachedFx = { rates, updatedAt, fetchedAtMs: now };

      return ok({
        success: true,
        source: "live",
        provider: "ExchangeRate-API",
        updatedAt,
        rates,
      });
    } catch {
      // Fallback gracefully to cached or static indicative snapshot so estimator always works.
      return ok({
        success: true,
        source: cachedFx ? "live-stale" : "static",
        provider: cachedFx ? "ExchangeRate-API" : "Indicative Snapshot",
        updatedAt: cachedFx?.updatedAt ?? null,
        rates: cachedFx?.rates ?? INDICATIVE_FX_PER_USD,
      });
    }
  }
);
