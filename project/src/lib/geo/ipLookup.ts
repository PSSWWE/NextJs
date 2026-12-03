import { Country } from "country-state-city";

export type IpGeoResult = {
  location: string;
  countryCode: string | null;
  countryName: string | null;
  city: string | null;
  region: string | null;
  isPrivate: boolean;
};

const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_CACHE_SIZE = 2000;
const geoCache = new Map<string, { value: IpGeoResult; expiresAt: number }>();
const inFlight = new Map<string, Promise<IpGeoResult | null>>();

export function normalizeIpAddress(rawIp: string | null | undefined): string | null {
  if (!rawIp) return null;
  let ip = rawIp.split(",")[0]?.trim() || "";
  if (!ip) return null;
  if (ip.startsWith("::ffff:")) {
    ip = ip.slice(7);
  }
  // Strip port from IPv4:port (e.g. "103.73.101.20:54321")
  if (/^\d{1,3}(\.\d{1,3}){3}:\d+$/.test(ip)) {
    ip = ip.split(":")[0];
  }
  return ip || null;
}

export function isPrivateIpAddress(ip: string): boolean {
  const lower = ip.toLowerCase();
  if (
    lower === "::1" ||
    lower === "::" ||
    lower === "localhost" ||
    lower === "0.0.0.0" ||
    lower.startsWith("127.") ||
    lower.startsWith("10.") ||
    lower.startsWith("192.168.") ||
    lower.startsWith("169.254.") ||
    lower.startsWith("fc") ||
    lower.startsWith("fd") ||
    lower.startsWith("fe80:")
  ) {
    return true;
  }
  if (lower.startsWith("172.")) {
    const secondOctet = Number(lower.split(".")[1]);
    if (secondOctet >= 16 && secondOctet <= 31) return true;
  }
  return false;
}

function formatLocationParts(
  city: string | null,
  region: string | null,
  countryName: string | null
): string {
  const parts: string[] = [];
  if (city) parts.push(city);
  if (region && region.toLowerCase() !== (city || "").toLowerCase()) {
    parts.push(region);
  }
  if (countryName && countryName.toLowerCase() !== (region || "").toLowerCase()) {
    parts.push(countryName);
  }
  return parts.join(", ");
}

async function fetchJsonWithTimeout(url: string, timeoutMs: number): Promise<Record<string, unknown> | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as Record<string, unknown>;
    return data && typeof data === "object" ? data : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function queryIpProvider(cleanIp: string): Promise<IpGeoResult | null> {
  // Primary: ipwho.is (HTTPS, no API key required)
  const primary = await fetchJsonWithTimeout(
    `https://ipwho.is/${encodeURIComponent(cleanIp)}`,
    1800
  );
  if (primary && primary.success === true) {
    const countryCode =
      typeof primary.country_code === "string" && primary.country_code.trim()
        ? primary.country_code.trim().toUpperCase()
        : null;
    const rawCountry =
      typeof primary.country === "string" && primary.country.trim()
        ? primary.country.trim()
        : null;
    const countryName =
      (countryCode ? Country.getCountryByCode(countryCode)?.name : null) ||
      rawCountry ||
      countryCode;
    const city =
      typeof primary.city === "string" && primary.city.trim()
        ? primary.city.trim()
        : null;
    const region =
      typeof primary.region === "string" && primary.region.trim()
        ? primary.region.trim()
        : null;
    const location = formatLocationParts(city, region, countryName);
    if (location || countryCode) {
      return {
        location: location || countryName || "Detected via IP",
        countryCode,
        countryName,
        city,
        region,
        isPrivate: false,
      };
    }
  }

  // Fallback: ipapi.co (HTTPS, no API key required)
  const fallback = await fetchJsonWithTimeout(
    `https://ipapi.co/${encodeURIComponent(cleanIp)}/json/`,
    1800
  );
  if (fallback && !fallback.error) {
    const countryCode =
      typeof fallback.country_code === "string" && fallback.country_code.trim()
        ? fallback.country_code.trim().toUpperCase()
        : null;
    const rawCountry =
      typeof fallback.country_name === "string" && fallback.country_name.trim()
        ? fallback.country_name.trim()
        : null;
    const countryName =
      (countryCode ? Country.getCountryByCode(countryCode)?.name : null) ||
      rawCountry ||
      countryCode;
    const city =
      typeof fallback.city === "string" && fallback.city.trim()
        ? fallback.city.trim()
        : null;
    const region =
      typeof fallback.region === "string" && fallback.region.trim()
        ? fallback.region.trim()
        : null;
    const location = formatLocationParts(city, region, countryName);
    if (location || countryCode) {
      return {
        location: location || countryName || "Detected via IP",
        countryCode,
        countryName,
        city,
        region,
        isPrivate: false,
      };
    }
  }

  return null;
}

/**
 * Resolves city, region, and country for a public IP address with in-memory caching
 * and in-flight request deduplication.
 */
export async function lookupIpGeo(rawIp: string | null | undefined): Promise<IpGeoResult | null> {
  const cleanIp = normalizeIpAddress(rawIp);
  if (!cleanIp) return null;

  if (isPrivateIpAddress(cleanIp)) {
    return {
      location: "Local / Private Network",
      countryCode: null,
      countryName: null,
      city: null,
      region: null,
      isPrivate: true,
    };
  }

  const cached = geoCache.get(cleanIp);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  const existingPromise = inFlight.get(cleanIp);
  if (existingPromise) {
    return existingPromise;
  }

  const promise = (async () => {
    try {
      const result = await queryIpProvider(cleanIp);
      if (result) {
        if (geoCache.size >= MAX_CACHE_SIZE) {
          const oldestKey = geoCache.keys().next().value;
          if (oldestKey) geoCache.delete(oldestKey);
        }
        geoCache.set(cleanIp, {
          value: result,
          expiresAt: Date.now() + CACHE_TTL_MS,
        });
      }
      return result;
    } finally {
      inFlight.delete(cleanIp);
    }
  })();

  inFlight.set(cleanIp, promise);
  return promise;
}
