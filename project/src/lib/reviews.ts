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
    createdAt: "2026-10-12T09:30:00.000Z",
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
    createdAt: "2026-10-18T14:15:00.000Z",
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
    createdAt: "2026-10-22T11:05:00.000Z",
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
    createdAt: "2026-10-25T16:40:00.000Z",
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
    createdAt: "2026-10-29T18:20:00.000Z",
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
    serviceUsed: "Remote Area Check",
    comment:
      "The built-in remote area postal check saved us from eating surprise DHL surcharges on rural East Malaysia deliveries. It catches out-of-delivery zones before quoting.",
    createdAt: "2026-11-02T08:10:00.000Z",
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
    createdAt: "2026-11-04T13:50:00.000Z",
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
    serviceUsed: "Analytics",
    comment:
      "Country-by-country revenue analytics showed us which corridors actually earn margin after carrier fuel adjustments. We adjusted two rate tiers the very same week.",
    createdAt: "2026-11-07T10:25:00.000Z",
  },
  {
    id: "seed-us-9",
    name: "David Kowalski",
    role: "VP of Operations",
    company: "Atlantic Gate Freight",
    city: "Chicago",
    country: "United States",
    countryCode: "US",
    rating: 5,
    serviceUsed: "Performance",
    comment:
      "Even with 400+ daily bookings open across tabs, invoice lookup and ledger filters respond almost instantly. Zero lag during our end-of-day manifest close.",
    createdAt: "2026-11-10T15:10:00.000Z",
  },
  {
    id: "seed-sa-10",
    name: "Faisal Al-Harbi",
    role: "Managing Partner",
    company: "RedSea Express",
    city: "Jeddah",
    country: "Saudi Arabia",
    countryCode: "SA",
    rating: 5,
    serviceUsed: "Support Team",
    comment:
      "Their onboarding team helped import our custom GCC rate tables over WhatsApp in less than an hour. Every follow-up question has been answered the same day.",
    createdAt: "2026-11-12T12:00:00.000Z",
  },
  {
    id: "seed-sg-11",
    name: "Mei Lin Tan",
    role: "Compliance & Finance Head",
    company: "HarborPeak Forwarding",
    city: "Singapore",
    country: "Singapore",
    countryCode: "SG",
    rating: 5,
    serviceUsed: "Security",
    comment:
      "Role-based permissions and instant session revocation give us real peace of mind when seasonal dispatch contractors log in from satellite offices.",
    createdAt: "2026-11-14T07:45:00.000Z",
  },
  {
    id: "seed-au-12",
    name: "Liam O'Connor",
    role: "Director",
    company: "Southern Cross Couriers",
    city: "Melbourne",
    country: "Australia",
    countryCode: "AU",
    rating: 4,
    serviceUsed: "Remote Area Check",
    comment:
      "Regional Australian postcodes used to trigger manual quote callbacks. Now our team flags remote zones upfront and bills accurately on the first invoice.",
    createdAt: "2026-11-16T06:20:00.000Z",
  },
  {
    id: "seed-tr-13",
    name: "Emre Yilmaz",
    role: "Cross-Border Manager",
    company: "Bosphorus Air Cargo",
    city: "Istanbul",
    country: "Turkey",
    countryCode: "TR",
    rating: 5,
    serviceUsed: "Air & Sea Cargo",
    comment:
      "Managing consolidated air shipments to Europe and Gulf hubs from one screen is clean and intuitive. Our dispatchers love the quick barcode waybill printouts.",
    createdAt: "2026-11-18T11:30:00.000Z",
  },
  {
    id: "seed-za-14",
    name: "Thabo Mokoena",
    role: "Branch Supervisor",
    company: "Gauteng Rapid Parcel",
    city: "Johannesburg",
    country: "South Africa",
    countryCode: "ZA",
    rating: 5,
    serviceUsed: "Performance",
    comment:
      "Lightweight enough to run smoothly even on modest branch laptops and mobile hotspots. Creating receipts and downloading PDF invoices never stalls.",
    createdAt: "2026-11-20T14:55:00.000Z",
  },
  {
    id: "seed-nl-15",
    name: "Hendrik Van Der Berg",
    role: "Freight Controller",
    company: "Rotterdam Port Express",
    city: "Rotterdam",
    country: "Netherlands",
    countryCode: "NL",
    rating: 4,
    serviceUsed: "Analytics",
    comment:
      "Profitability by destination country and carrier breakdown helps our sales team price B2B contracts confidently. Would love even more CSV export presets later.",
    createdAt: "2026-11-22T09:15:00.000Z",
  },
  {
    id: "seed-ke-16",
    name: "Grace Wanjiku",
    role: "Customer Care Lead",
    company: "Savannah Cargo Link",
    city: "Nairobi",
    country: "Kenya",
    countryCode: "KE",
    rating: 5,
    serviceUsed: "Support Team",
    comment:
      "Whenever we needed guidance adjusting volumetric divisors for a new carrier contract, the PSS support team walked us through step by step without ticket delays.",
    createdAt: "2026-11-24T13:05:00.000Z",
  },
  {
    id: "seed-qa-17",
    name: "Hassan Al-Thani",
    role: "Finance Officer",
    company: "Doha Freight Solutions",
    city: "Doha",
    country: "Qatar",
    countryCode: "QA",
    rating: 5,
    serviceUsed: "Security",
    comment:
      "Clean tenant isolation, audit trail logs, and strict role controls keep our accounting records protected while branch clerks only see what they need to book.",
    createdAt: "2026-11-26T17:40:00.000Z",
  },
  {
    id: "seed-pk-18",
    name: "Zainab Qureshi",
    role: "E-Commerce Shipper",
    company: "Karachi Craft Exports",
    city: "Karachi",
    country: "Pakistan",
    countryCode: "PK",
    rating: 3,
    serviceUsed: "Public Tracking",
    comment:
      "Tracking updates and PDF invoices are very clear for our overseas buyers. Took us a day to tune our custom CSV headers during initial import, then everything ran smoothly.",
    createdAt: "2026-11-28T10:00:00.000Z",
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
