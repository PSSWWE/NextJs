import { prisma } from "@/lib/prisma";

export type CustomerReview = {
  id: string;
  name: string;
  role: string;
  company: string;
  city: string;
  country: string;
  countryCode: string;
  rating: number;
  serviceUsed: string;
  comment: string;
  createdAt: string;
};

export type ReviewSummary = {
  averageRating: number;
  totalCount: number;
  countriesCount: number;
  breakdown: Record<1 | 2 | 3 | 4 | 5, number>;
};

export const REVIEWS_SETTING_KEY = "landing_customer_reviews";

export const SEED_REVIEWS: CustomerReview[] = [
  {
    id: "seed-pk-1",
    name: "Tariq Mahmood",
    role: "Operations Director",
    company: "SwiftLine Express",
    city: "Lahore",
    country: "Pakistan",
    countryCode: "PK",
    rating: 5,
    serviceUsed: "Multi-Branch ERP",
    comment:
      "We moved three branches off Excel rate sheets in one weekend. Remote-area surcharges and customer ledgers now balance automatically every evening without manual checking.",
    createdAt: "2026-10-18T09:30:00.000Z",
  },
  {
    id: "seed-ae-2",
    name: "Amina Al-Mansoori",
    role: "Air Freight Coordinator",
    company: "GulfLink Cargo",
    city: "Dubai",
    country: "UAE",
    countryCode: "AE",
    rating: 5,
    serviceUsed: "Public Tracking",
    comment:
      "Our B2B clients across the GCC used to call the desk every afternoon for status updates. Since sharing PSS branded tracking links, support calls dropped by more than half.",
    createdAt: "2026-10-29T14:15:00.000Z",
  },
  {
    id: "seed-gb-3",
    name: "Oliver Bennett",
    role: "Founder",
    company: "Northgate Parcel Co.",
    city: "Manchester",
    country: "United Kingdom",
    countryCode: "GB",
    rating: 5,
    serviceUsed: "Rate Cards & Zones",
    comment:
      "Comparing DHL, FedEx, and UPS country zones with volumetric weight takes seconds now. Front-desk booking speed is noticeably faster during peak retail weeks.",
    createdAt: "2026-11-04T11:05:00.000Z",
  },
  {
    id: "seed-ng-4",
    name: "Nadia Okafor",
    role: "Logistics Manager",
    company: "MetroBridge Couriers",
    city: "Lagos",
    country: "Nigeria",
    countryCode: "NG",
    rating: 4,
    serviceUsed: "Multi-Branch ERP",
    comment:
      "New dispatchers picked up the booking flow in a single afternoon. Having separate invoice prefixes for our Lagos and Abuja desks keeps audits super clean.",
    createdAt: "2026-11-09T16:40:00.000Z",
  },
  {
    id: "seed-ca-5",
    name: "Marcus Vance",
    role: "Fulfillment Lead",
    company: "MapleRoute Logistics",
    city: "Toronto",
    country: "Canada",
    countryCode: "CA",
    rating: 5,
    serviceUsed: "Double-Entry Accounting",
    comment:
      "Most courier tools stop at the shipping label. PSS ties every waybill directly into accounts receivable and vendor bills, which saved our bookkeeper hours each week.",
    createdAt: "2026-11-14T18:20:00.000Z",
  },
  {
    id: "seed-my-6",
    name: "Siti Nurhaliza Rahman",
    role: "General Manager",
    company: "Klang Valley Express",
    city: "Kuala Lumpur",
    country: "Malaysia",
    countryCode: "MY",
    rating: 5,
    serviceUsed: "Rate Cards & Zones",
    comment:
      "Uploading our custom carrier tariffs and zone tables worked cleanly out of the box. Quotes stay consistent no matter which branch operator enters the shipment.",
    createdAt: "2026-11-18T08:10:00.000Z",
  },
  {
    id: "seed-de-7",
    name: "Lukas Weber",
    role: "Export Supervisor",
    company: "RheinCargo GmbH",
    city: "Frankfurt",
    country: "Germany",
    countryCode: "DE",
    rating: 4,
    serviceUsed: "Air & Sea Cargo",
    comment:
      "Reliable day-to-day dispatch workflow and clear PDF waybills. Recipients appreciate the mobile-friendly tracking timeline from pickup through customs release.",
    createdAt: "2026-11-22T13:50:00.000Z",
  },
  {
    id: "seed-es-8",
    name: "Sofia Morales",
    role: "Operations Lead",
    company: "Iberia Parcel Hub",
    city: "Madrid",
    country: "Spain",
    countryCode: "ES",
    rating: 5,
    serviceUsed: "Double-Entry Accounting",
    comment:
      "We replaced three separate spreadsheets and an old invoicing app with PSS. Tracking parcel margins alongside real-time customer balances makes weekly reviews effortless.",
    createdAt: "2026-11-26T10:25:00.000Z",
  },
];

export function computeReviewSummary(reviews: CustomerReview[]): ReviewSummary {
  const breakdown: Record<1 | 2 | 3 | 4 | 5, number> = {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
  };
  let sum = 0;
  const countries = new Set<string>();

  for (const r of reviews) {
    const clamped = Math.min(5, Math.max(1, Math.round(r.rating))) as
      | 1
      | 2
      | 3
      | 4
      | 5;
    breakdown[clamped] += 1;
    sum += clamped;
    if (r.country?.trim()) {
      countries.add(r.country.trim().toLowerCase());
    }
  }

  const totalCount = reviews.length;
  const averageRating =
    totalCount > 0 ? Number((sum / totalCount).toFixed(1)) : 0;

  return {
    averageRating,
    totalCount,
    countriesCount: countries.size,
    breakdown,
  };
}

export function parseStoredReviews(raw: string | null | undefined): CustomerReview[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CustomerReview =>
        Boolean(item) &&
        typeof item.id === "string" &&
        typeof item.name === "string" &&
        typeof item.country === "string" &&
        typeof item.comment === "string" &&
        typeof item.rating === "number"
    );
  } catch {
    return [];
  }
}

export async function getLandingReviews(): Promise<{
  reviews: CustomerReview[];
  summary: ReviewSummary;
}> {
  let stored: CustomerReview[] = [];
  try {
    const row = await prisma.appSetting.findUnique({
      where: { key: REVIEWS_SETTING_KEY },
    });
    stored = parseStoredReviews(row?.value);
  } catch {
    stored = [];
  }

  const reviews = [...stored, ...SEED_REVIEWS];
  return {
    reviews,
    summary: computeReviewSummary(reviews),
  };
}
