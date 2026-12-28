import {
  parseDeliveryTimeWindow,
  resolveServiceDeliveryTime,
} from "@/lib/rates/serviceDeliveryTimeUtils";

export type PublicRateTier = "express" | "standard" | "economy" | "other";

export interface PublicRateQuote {
  id: string;
  carrier: string;
  service: string;
  serviceLabel: string;
  tier: PublicRateTier;
  originHub: string;
  logo: string | null;
  zone: string;
  vendor: string;
  weight: number;
  basePrice: number;
  fixedCharge: number;
  price: number;
  pricePerKg: number;
  transitLabel: string;
  minDays: number;
  maxDays: number;
  deltaVsCheapest: number;
  savingsVsMax: number;
  isCheapest: boolean;
  isFastest: boolean;
  isBestValue: boolean;
  isRemoteArea: boolean;
  isOriginRemote: boolean;
  isDestinationRemote: boolean;
  remoteAreaLabel: string | null;
}

export interface RawMatchedPublicRate {
  service: string;
  zone: string;
  vendor: string;
  weight: number;
  basePrice: number;
  fixedCharge: number;
  price: number;
  country: string;
}

export function detectCarrierMeta(service: string): {
  carrier: string;
  logo: string | null;
  serviceLabel: string;
} {
  const s = service.toUpperCase();
  if (s.includes("DHL")) {
    return { carrier: "DHL", logo: "/logo/DHL.png", serviceLabel: "Express Worldwide" };
  }
  if (s.includes("FEDEX") || s.includes("FDX")) {
    return { carrier: "FedEx", logo: "/logo/FedEx.png", serviceLabel: "International Priority" };
  }
  if (s.includes("UPS")) {
    return { carrier: "UPS", logo: "/logo/UPS.png", serviceLabel: "Express Saver" };
  }
  if (s.includes("SKYNET") || s.includes("SNWWE")) {
    return { carrier: "Skynet", logo: "/logo/Skynet.png", serviceLabel: "International Express" };
  }
  if (s.includes("DPEX")) {
    return { carrier: "DPEX", logo: null, serviceLabel: "Standard Express" };
  }
  if (s.includes("ARAMEX")) {
    return { carrier: "Aramex", logo: "/logo/Aramex.png", serviceLabel: "Priority Express" };
  }
  if (s.includes("PARCEL")) {
    return { carrier: "Parcelforce", logo: "/logo/Parcelforce.png", serviceLabel: "Express 48" };
  }
  if (s.includes("DPD")) {
    return { carrier: "DPD", logo: "/logo/DPD.png", serviceLabel: "International Classic" };
  }
  if (s.includes("USPS")) {
    return { carrier: "USPS", logo: "/logo/USPS.svg", serviceLabel: "Priority Mail Intl" };
  }
  const clean = service.replace(/[_-]+/g, " ").trim().toUpperCase();
  return { carrier: clean || "Carrier", logo: null, serviceLabel: "International Shipping" };
}

export function detectOriginHub(service: string): string {
  const s = service.toUpperCase();
  if (s.includes("LHE")) return "Lahore";
  if (s.includes("DXB")) return "Dubai";
  if (s.includes("KHI")) return "Karachi";
  if (s.includes("ISB")) return "Islamabad";
  if (s.includes("SNWWE") || s.includes("SKYNET")) return "Lahore";
  if (s.includes("LHR")) return "London";
  if (s.includes("EU")) return "Germany";
  if (s.includes("SIN")) return "Singapore";
  if (s.includes("NY") || s.includes("USA") || s.includes("US_")) return "USA";
  if (s.includes("KUL")) return "Kuala Lumpur";
  return "Pakistan";
}

const EXPRESS_SERVICE_SET = new Set(["ups_pk", "dhl_pk", "fedex_pk", "ups_c2s"]);
const STANDARD_SERVICE_SET = new Set(["skynet", "dpex", "aramex"]);

export function classifyServiceTier(service: string): PublicRateTier {
  const lower = service.trim().toLowerCase();
  const origin = detectOriginHub(service).toUpperCase();
  if (EXPRESS_SERVICE_SET.has(lower)) return "express";
  if (STANDARD_SERVICE_SET.has(lower)) return "standard";
  if (
    origin === "DUBAI" ||
    origin === "LONDON" ||
    origin === "USA" ||
    origin === "SINGAPORE" ||
    origin === "GERMANY" ||
    lower.includes("eco") ||
    lower.includes("dxb") ||
    lower.includes("lhr")
  ) {
    return "economy";
  }
  if (lower.includes("dhl") || lower.includes("fedex") || lower.includes("ups")) {
    return "express";
  }
  return "other";
}

export function estimateTransitWindow(tier: PublicRateTier, service: string): {
  transitLabel: string;
  minDays: number;
  maxDays: number;
} {
  const origin = detectOriginHub(service).toUpperCase();
  if (tier === "express") return { transitLabel: "3-5 business days", minDays: 3, maxDays: 5 };
  if (tier === "standard") return { transitLabel: "5-7 business days", minDays: 5, maxDays: 7 };
  if (origin === "DUBAI" || origin === "LONDON") {
    return { transitLabel: "8-12 business days", minDays: 8, maxDays: 12 };
  }
  if (tier === "economy") return { transitLabel: "7-12 business days", minDays: 7, maxDays: 12 };
  return { transitLabel: "5-10 business days", minDays: 5, maxDays: 10 };
}

export function computeChargeableWeight(input: {
  weight: number;
  length?: number;
  width?: number;
  height?: number;
  divisor?: number;
}): {
  actualWeight: number;
  volumetricWeight: number;
  billedWeight: number;
  basis: "actual" | "volumetric";
} {
  const actualWeight = Math.max(0, Number(input.weight) || 0);
  const l = Math.max(0, Number(input.length) || 0);
  const w = Math.max(0, Number(input.width) || 0);
  const h = Math.max(0, Number(input.height) || 0);
  const divisor = input.divisor && input.divisor > 0 ? input.divisor : 5000;
  const volumetricWeight =
    l > 0 && w > 0 && h > 0 ? Number(((l * w * h) / divisor).toFixed(2)) : 0;

  if (volumetricWeight > actualWeight) {
    return {
      actualWeight,
      volumetricWeight,
      billedWeight: Math.ceil(volumetricWeight),
      basis: "volumetric",
    };
  }
  return {
    actualWeight,
    volumetricWeight,
    billedWeight: actualWeight,
    basis: "actual",
  };
}

function matchesRemoteCarrier(
  remoteCarriersUpper: Set<string>,
  carrierUpper: string,
  serviceUpper: string
): boolean {
  if (remoteCarriersUpper.size === 0) return false;
  const serviceCompact = serviceUpper.replace(/[^A-Z0-9]/g, "");
  return Array.from(remoteCarriersUpper).some((rc) => {
    const rcCompact = rc.replace(/[^A-Z0-9]/g, "");
    if (rc.includes(carrierUpper)) return true;
    if (carrierUpper === "FEDEX" && (rc.includes("FDX") || rcCompact.includes("FEDEX"))) return true;
    if (carrierUpper === "DHL" && rc.includes("DHL")) return true;
    if (carrierUpper === "UPS" && rc.includes("UPS")) return true;
    return rcCompact.length > 0 && serviceCompact.includes(rcCompact);
  });
}

export function enrichPublicRateQuotes(
  raw: RawMatchedPublicRate[],
  destRemoteCarriersUpper: Set<string> = new Set(),
  originRemoteCarriersUpper: Set<string> = new Set(),
  deliveryTimesMap?: Record<string, string>
): PublicRateQuote[] {
  if (raw.length === 0) return [];

  const minPrice = Math.min(...raw.map((r) => r.price));
  const maxPrice = Math.max(...raw.map((r) => r.price));

  const quotes: PublicRateQuote[] = raw.map((r, idx) => {
    const meta = detectCarrierMeta(r.service);
    const tier = classifyServiceTier(r.service);
    const originHub = detectOriginHub(r.service);
    const configuredLabel = resolveServiceDeliveryTime(deliveryTimesMap, r.service);
    const transit =
      parseDeliveryTimeWindow(configuredLabel) ?? estimateTransitWindow(tier, r.service);
    const safeWeight = r.weight > 0 ? r.weight : 1;
    const serviceUpper = r.service.toUpperCase();
    const carrierUpper = meta.carrier.toUpperCase();
    const isOriginRemote = matchesRemoteCarrier(originRemoteCarriersUpper, carrierUpper, serviceUpper);
    const isDestinationRemote = matchesRemoteCarrier(destRemoteCarriersUpper, carrierUpper, serviceUpper);
    const isRemoteArea = isOriginRemote || isDestinationRemote;
    const remoteAreaLabel =
      isOriginRemote && isDestinationRemote
        ? "Origin & Destination"
        : isOriginRemote
          ? "Origin"
          : isDestinationRemote
            ? "Destination"
            : null;

    return {
      id: `${r.service}|${r.vendor}|${r.zone}|${r.weight}|${idx}`,
      carrier: meta.carrier,
      service: r.service,
      serviceLabel: meta.serviceLabel,
      tier,
      originHub,
      logo: meta.logo,
      zone: r.zone,
      vendor: r.vendor,
      weight: r.weight,
      basePrice: r.basePrice,
      fixedCharge: r.fixedCharge,
      price: r.price,
      pricePerKg: Number((r.price / safeWeight).toFixed(2)),
      transitLabel: transit.transitLabel,
      minDays: transit.minDays,
      maxDays: transit.maxDays,
      deltaVsCheapest: Math.max(0, Math.round(r.price - minPrice)),
      savingsVsMax: Math.max(0, Math.round(maxPrice - r.price)),
      isCheapest: r.price === minPrice,
      isFastest: false,
      isBestValue: false,
      isRemoteArea,
      isOriginRemote,
      isDestinationRemote,
      remoteAreaLabel,
    };
  });

  const minDaysOverall = Math.min(...quotes.map((q) => q.minDays));
  const fastestCandidates = quotes
    .filter((q) => q.minDays === minDaysOverall)
    .sort((a, b) => a.price - b.price);
  if (fastestCandidates[0]) fastestCandidates[0].isFastest = true;

  // Best value balances normalized price (70%) and speed (30%)
  const priceSpan = Math.max(1, maxPrice - minPrice);
  const maxDaysOverall = Math.max(...quotes.map((q) => q.maxDays));
  const daySpan = Math.max(1, maxDaysOverall - minDaysOverall);
  let bestScore = Infinity;
  let bestQuote: PublicRateQuote | null = null;
  for (const q of quotes) {
    const pNorm = (q.price - minPrice) / priceSpan;
    const dNorm = (q.minDays - minDaysOverall) / daySpan;
    const score = pNorm * 0.7 + dNorm * 0.3;
    if (score < bestScore) {
      bestScore = score;
      bestQuote = q;
    }
  }
  if (bestQuote) bestQuote.isBestValue = true;

  return quotes.sort((a, b) => a.price - b.price || a.minDays - b.minDays);
}

export function escapeQuoteCsvCell(value: string | number | boolean): string {
  const s = String(value);
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}
