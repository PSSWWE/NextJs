import { MARKETPLACE_COUNTRIES, type PublicInquiry, type PublicVendor } from "./types";

export type MatchedProviderResult = {
  vendor: PublicVendor;
  score: number;
  matchReasons: string[];
  isInvited: boolean;
};

function resolveRegionForCountry(countryName: string): string | null {
  const lower = countryName.trim().toLowerCase();
  const found = MARKETPLACE_COUNTRIES.find(
    (c) => c.name.toLowerCase() === lower || c.code.toLowerCase() === lower
  );
  return found?.region ?? null;
}

/**
 * Intelligent RFQ Matching Engine:
 * Scores and ranks providers based on origin/destination coverage, shipping mode,
 * cargo category, capabilities, country of operation, verification,
 * historical performance, and customer preferences/invitations.
 */
export function matchProvidersForInquiry(
  inquiry: Pick<
    PublicInquiry,
    | "originCountry"
    | "destinationCountry"
    | "serviceMode"
    | "cargoType"
    | "customsRequired"
    | "insuranceRequired"
    | "budgetMax"
    | "preferredDeliveryTime"
  >,
  vendors: PublicVendor[],
  invitedEmails: string[] = []
): MatchedProviderResult[] {
  const originLower = inquiry.originCountry.trim().toLowerCase();
  const destLower = inquiry.destinationCountry.trim().toLowerCase();
  const originRegion = resolveRegionForCountry(inquiry.originCountry);
  const destRegion = resolveRegionForCountry(inquiry.destinationCountry);
  const cargoLower = inquiry.cargoType.trim().toLowerCase();
  const invitedSet = new Set(invitedEmails.map((e) => e.trim().toLowerCase()));

  const results: MatchedProviderResult[] = [];

  for (const vendor of vendors) {
    let score = 0;
    const reasons: string[] = [];
    const isInvited = invitedSet.has(vendor.contactEmail.trim().toLowerCase());

    if (isInvited) {
      score += 20;
      reasons.push("Customer Invited");
    }

    // 1. Shipping Mode match (30 pts)
    if (vendor.serviceModes.includes(inquiry.serviceMode)) {
      score += 30;
      reasons.push("Exact Shipping Mode");
    }

    // 2. Origin & Destination / Operating Country Coverage (25 pts)
    const opCountries = vendor.operatingCountries.map((c) => c.toLowerCase());
    const vendorCountryLower = vendor.country.toLowerCase();
    const coversOrigin =
      vendorCountryLower === originLower || opCountries.includes(originLower);
    const coversDest =
      vendorCountryLower === destLower || opCountries.includes(destLower);
    const coversGlobal = vendor.regionsServed.includes("Global");
    const coversOriginRegion =
      coversGlobal || (originRegion ? vendor.regionsServed.includes(originRegion) : false);
    const coversDestRegion =
      coversGlobal || (destRegion ? vendor.regionsServed.includes(destRegion) : false);

    if (coversOrigin && coversDest) {
      score += 25;
      reasons.push("Direct Origin & Dest Coverage");
    } else if (coversOrigin || coversDest) {
      score += 16;
      reasons.push(coversOrigin ? "Origin Hub Coverage" : "Destination Hub Coverage");
    } else if (coversOriginRegion && coversDestRegion) {
      score += 12;
      reasons.push("Regional Corridor Match");
    }

    // 3. Verification Status (10 pts)
    if (vendor.verified) {
      score += 10;
      reasons.push("Verified Partner");
    }

    // 4. Historical Performance: Rating, Completed Shipments, Response Rate (15 pts)
    if (vendor.rating >= 4.7) {
      score += 5;
      reasons.push(`Top Rated (${vendor.rating.toFixed(1)}★)`);
    } else if (vendor.rating >= 4.3) {
      score += 3;
    }
    if (vendor.completedShipments >= 500) {
      score += 5;
    } else if (vendor.completedShipments >= 50) {
      score += 3;
    }
    if (vendor.responseRatePct >= 90 && vendor.avgResponseHours <= 4) {
      score += 5;
      reasons.push(`Fast Response (~${vendor.avgResponseHours}h)`);
    }

    // 5. Cargo Category & Capability Alignment (10 pts)
    const descLower = vendor.description.toLowerCase();
    if (
      (cargoLower.includes("pharma") && descLower.includes("pharma")) ||
      (cargoLower.includes("ecommerce") && descLower.includes("ecommerce")) ||
      (cargoLower.includes("electronics") && descLower.includes("electronics")) ||
      (inquiry.customsRequired && descLower.includes("customs")) ||
      (inquiry.insuranceRequired && descLower.includes("insur"))
    ) {
      score += 10;
      reasons.push("Capability & Cargo Match");
    } else if (inquiry.customsRequired && vendor.providerType === "CUSTOMS_BROKER") {
      score += 10;
      reasons.push("Customs Specialist");
    }

    // 6. Customer Preference Alignment (Price Tier / Delivery) (10 pts)
    if (inquiry.preferredDeliveryTime && /express|1|2|3/i.test(inquiry.preferredDeliveryTime)) {
      if (/1|2|3/.test(vendor.typicalDeliveryDays) || vendor.priceRangeTier === "PREMIUM") {
        score += 5;
        reasons.push("Express SLA Match");
      }
    }
    if (vendor.isFeatured) {
      score += 5;
    }

    const clampedScore = Math.min(100, Math.round(score));
    if (clampedScore >= 25 || isInvited) {
      results.push({
        vendor,
        score: clampedScore,
        matchReasons: reasons.slice(0, 4),
        isInvited,
      });
    }
  }

  return results.sort((a, b) => {
    if (a.isInvited !== b.isInvited) return a.isInvited ? -1 : 1;
    return b.score - a.score || b.vendor.rating - a.vendor.rating;
  });
}

export function buildWhatsAppRfqUrl(
  phone: string | null | undefined,
  referenceCode: string,
  route: string,
  marketplaceUrl: string
): string | null {
  const digits = (phone || "").replace(/[^\d]/g, "");
  if (!digits) return null;
  const text = encodeURIComponent(
    `Hello! New shipping inquiry ${referenceCode} (${route}) matches your logistics profile on PSS Global Marketplace. Submit your quote here: ${marketplaceUrl}`
  );
  return `https://wa.me/${digits}?text=${text}`;
}
