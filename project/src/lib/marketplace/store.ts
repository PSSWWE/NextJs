import crypto from "node:crypto";
import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/email";
import { absoluteUrl } from "@/lib/seo";
import { convertCurrency } from "./currency";
import { ensureOriginalMarketplaceData, runMarketplaceInquiryBot } from "./bot";
import { ensureFreightnetSeedData } from "./freightnetSeed";
import {
  getServiceModeLabel,
  type DashboardAnalytics,
  type JourneyEvent,
  type MarketplacePlanTier,
  type MarketplaceSnapshot,
  type PaginatedResult,
  type PublicInquiry,
  type PublicMarketplaceMessage,
  type PublicQuote,
  type PublicVendor,
  type RfqAttachment,
  type SubscriptionTier,
  type VendorReview,
} from "./types";

export const RFQ_COOKIE_NAME = "pss_mkt_rfqs";
export const VENDOR_COOKIE_NAME = "pss_mkt_vendor";

let tablesBootstrapped = false;
let bootstrapPromise: Promise<void> | null = null;

function parseVendorReviews(raw: unknown): VendorReview[] {
  if (Array.isArray(raw)) {
    return raw.filter((r): r is VendorReview => Boolean(r && typeof r === "object" && "comment" in r));
  }
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter((r): r is VendorReview => Boolean(r && typeof r === "object" && "comment" in r));
      }
    } catch {
      return [];
    }
  }
  return [];
}

function parseAttachments(raw: unknown): RfqAttachment[] {
  if (Array.isArray(raw)) {
    return raw.filter((a): a is RfqAttachment => Boolean(a && typeof a === "object" && "name" in a));
  }
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter((a): a is RfqAttachment => Boolean(a && typeof a === "object" && "name" in a));
      }
    } catch {
      return [];
    }
  }
  return [];
}

function parseJourneyEvents(raw: unknown): JourneyEvent[] {
  if (Array.isArray(raw)) {
    return raw.filter((e): e is JourneyEvent => Boolean(e && typeof e === "object"));
  }
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter((e): e is JourneyEvent => Boolean(e && typeof e === "object"));
      }
    } catch {
      return [];
    }
  }
  return [];
}

function parseStringArray(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map((item) => String(item).trim()).filter(Boolean);
      }
    } catch {
      return [];
    }
  }
  return [];
}

export function parseOwnedRfqCookie(raw?: string | null): Record<number, string> {
  if (!raw) return {};
  try {
    const decoded = JSON.parse(raw);
    if (!decoded || typeof decoded !== "object") return {};
    const result: Record<number, string> = {};
    for (const [key, val] of Object.entries(decoded)) {
      const numId = Number(key);
      if (Number.isInteger(numId) && numId > 0 && typeof val === "string" && val.length > 0) {
        result[numId] = val;
      }
    }
    return result;
  } catch {
    return {};
  }
}

export function generateReferenceCode(): string {
  const year = new Date().getFullYear();
  const suffix = crypto.randomInt(1000, 9999);
  return `RFQ-${year}-${suffix}`;
}

export function generateAccessToken(): string {
  return crypto.randomBytes(16).toString("hex");
}

const SEED_VENDORS = [
  {
    companyName: "Proxima Global Air & Courier",
    providerType: "COURIER",
    country: "Pakistan",
    countryCode: "PK",
    city: "Lahore",
    serviceModes: ["COURIER_PARCEL", "AIR_FREIGHT", "ROAD_FREIGHT"],
    regionsServed: ["South Asia", "Middle East & GCC", "Europe", "North America"],
    contactEmail: "quotes@psswwe.com",
    contactPhone: "+92 33 9898 4321",
    website: "https://psswwe.com",
    description:
      "Express international courier, customs-cleared air cargo, and multi-branch dispatch coverage linking South Asia with Gulf, UK, EU, and North America.",
    verified: true,
    rating: 4.9,
    completedShipments: 1420,
  },
  {
    companyName: "GulfHorizon Freight & Customs LLC",
    providerType: "FREIGHT_FORWARDER",
    country: "United Arab Emirates",
    countryCode: "AE",
    city: "Dubai",
    serviceModes: ["AIR_FREIGHT", "SEA_FCL", "SEA_LCL", "COURIER_PARCEL"],
    regionsServed: ["Middle East & GCC", "South Asia", "Africa", "Europe"],
    contactEmail: "desk@gulfhorizon-example.ae",
    contactPhone: "+971 4 555 0192",
    website: null,
    description:
      "Jebel Ali port and DXB air-cargo consolidator specializing in door-to-door DDP freight across GCC, East Africa, and South Asia.",
    verified: true,
    rating: 4.9,
    completedShipments: 980,
  },
  {
    companyName: "NorthSea Maritime & Container Lines",
    providerType: "SHIPPING_LINE",
    country: "Netherlands",
    countryCode: "NL",
    city: "Rotterdam",
    serviceModes: ["SEA_FCL", "SEA_LCL"],
    regionsServed: ["Europe", "North America", "Asia-Pacific", "Middle East & GCC"],
    contactEmail: "charter@northseamaritime-example.nl",
    contactPhone: "+31 10 555 0144",
    website: null,
    description:
      "20ft/40ft FCL container slots and weekly LCL consolidation out of Rotterdam, Hamburg, and Antwerp to global deep-water ports.",
    verified: true,
    rating: 4.8,
    completedShipments: 2150,
  },
  {
    companyName: "ThamesBridge Cargo Agents Ltd",
    providerType: "CARGO_AGENT",
    country: "United Kingdom",
    countryCode: "GB",
    city: "London",
    serviceModes: ["AIR_FREIGHT", "COURIER_PARCEL", "ROAD_FREIGHT"],
    regionsServed: ["Europe", "North America", "Middle East & GCC", "South Asia"],
    contactEmail: "imports@thamesbridge-example.co.uk",
    contactPhone: "+44 20 7946 0821",
    website: null,
    description:
      "LHR Heathrow import/export customs brokerage, bonded warehousing, and commercial e-commerce DDP distribution across the UK and EU.",
    verified: true,
    rating: 4.8,
    completedShipments: 760,
  },
  {
    companyName: "PacificGate 3PL & Air Express",
    providerType: "LOGISTICS_3PL",
    country: "Singapore",
    countryCode: "SG",
    city: "Singapore",
    serviceModes: ["AIR_FREIGHT", "SEA_LCL", "SEA_FCL", "COURIER_PARCEL"],
    regionsServed: ["Asia-Pacific", "North America", "Middle East & GCC", "Europe"],
    contactEmail: "rfq@pacificgate-example.sg",
    contactPhone: "+65 6789 0114",
    website: null,
    description:
      "ASEAN multi-carrier air & ocean consolidation hub connecting Shenzhen, Singapore, Kuala Lumpur, and Melbourne with global buyers.",
    verified: true,
    rating: 4.7,
    completedShipments: 640,
  },
  {
    companyName: "AtlanticBridge Freight Systems",
    providerType: "FREIGHT_FORWARDER",
    country: "United States",
    countryCode: "US",
    city: "Newark",
    serviceModes: ["AIR_FREIGHT", "SEA_FCL", "ROAD_FREIGHT", "COURIER_PARCEL"],
    regionsServed: ["North America", "Europe", "Latin America", "Middle East & GCC"],
    contactEmail: "bids@atlanticbridge-example.us",
    contactPhone: "+1 201 555 0178",
    website: null,
    description:
      "US East Coast air/ocean forwarding, ISF customs filing, and nationwide FTL/LTL pallet drayage from Newark and Savannah ports.",
    verified: true,
    rating: 4.8,
    completedShipments: 890,
  },
  {
    companyName: "RheinExpress Road & Air Cargo",
    providerType: "CARGO_AGENT",
    country: "Germany",
    countryCode: "DE",
    city: "Frankfurt",
    serviceModes: ["AIR_FREIGHT", "ROAD_FREIGHT", "COURIER_PARCEL"],
    regionsServed: ["Europe", "Middle East & GCC", "North America"],
    contactEmail: "ops@rheinexpress-example.de",
    contactPhone: "+49 69 555 0123",
    website: null,
    description:
      "FRA airport priority cargo handling and cross-border European road freight with temperature-controlled healthcare and industrial options.",
    verified: true,
    rating: 4.7,
    completedShipments: 540,
  },
  {
    companyName: "SavannahLink Africa Logistics",
    providerType: "COURIER",
    country: "Nigeria",
    countryCode: "NG",
    city: "Lagos",
    serviceModes: ["COURIER_PARCEL", "AIR_FREIGHT", "SEA_LCL"],
    regionsServed: ["Africa", "Europe", "Middle East & GCC", "Asia-Pacific"],
    contactEmail: "desk@savannahlink-example.ng",
    contactPhone: "+234 1 555 0165",
    website: null,
    description:
      "West & East Africa last-mile courier distribution, customs clearance at Apapa and Murtala Muhammed Airport, and B2B commercial imports.",
    verified: false,
    rating: 4.6,
    completedShipments: 310,
  },
];

async function seedMarketplaceIfEmpty() {
  const vendorCount = await prisma.marketplaceVendor.count();
  if (vendorCount > 0) return;

  const createdVendors = [];
  for (const v of SEED_VENDORS) {
    const created = await prisma.marketplaceVendor.create({ data: v });
    createdVendors.push(created);
  }

  const vPk = createdVendors[0];
  const vAe = createdVendors[1];
  const vNl = createdVendors[2];
  const vUk = createdVendors[3];
  const vSg = createdVendors[4];
  const vUs = createdVendors[5];
  const vDe = createdVendors[6];
  const vNg = createdVendors[7];

  const seedInquiries = [
    {
      referenceCode: "RFQ-2026-4108",
      customerType: "B2B",
      customerName: "Salman Raza",
      companyName: "Crescent Apparel Exports",
      customerEmail: "exports@crescent-example.pk",
      customerPhone: "+92 300 5550112",
      accessToken: generateAccessToken(),
      serviceMode: "AIR_FREIGHT",
      cargoType: "Textiles & Apparel",
      originCountry: "Pakistan",
      originCity: "Lahore",
      destinationCountry: "United Kingdom",
      destinationCity: "Manchester",
      weightKg: 480,
      volumeCbm: 2.4,
      pieces: 24,
      incoterm: "DDP",
      targetDate: "2026-12-08",
      budgetMax: 2400,
      currency: "USD",
      notes: "24 export cartons ready on standard Euro pallets. Require export clearance and door delivery to Manchester warehouse.",
      status: "QUOTED",
      quotes: [
        {
          vendorId: vPk.id,
          price: 1890,
          currency: "USD",
          transitDaysMin: 4,
          transitDaysMax: 6,
          validUntil: "2026-12-10",
          serviceIncluded: "Door-to-Door DDP + Export Customs",
          customsIncluded: true,
          insuranceIncluded: true,
          notes: "Direct LHE-LHR freighter uplift with UK final-mile pallet van included.",
        },
        {
          vendorId: vUk.id,
          price: 2040,
          currency: "USD",
          transitDaysMin: 3,
          transitDaysMax: 5,
          validUntil: "2026-12-09",
          serviceIncluded: "Airport-to-Door Priority DDP",
          customsIncluded: true,
          insuranceIncluded: false,
          notes: "Express Heathrow customs clearance with next-morning delivery into Manchester.",
        },
        {
          vendorId: vAe.id,
          price: 1960,
          currency: "USD",
          transitDaysMin: 5,
          transitDaysMax: 7,
          validUntil: "2026-12-12",
          serviceIncluded: "Sea-Air Transit via DXB",
          customsIncluded: true,
          insuranceIncluded: true,
          notes: "Consolidated via Dubai hub with full cargo insurance coverage.",
        },
      ],
    },
    {
      referenceCode: "RFQ-2026-4115",
      customerType: "B2B",
      customerName: "chen Wei",
      companyName: "Shenzhen Volt Electronics",
      customerEmail: "logistics@volt-example.cn",
      customerPhone: "+86 755 5550198",
      accessToken: generateAccessToken(),
      serviceMode: "SEA_FCL",
      cargoType: "Commercial Electronics",
      originCountry: "China",
      originCity: "Shenzhen",
      destinationCountry: "United Arab Emirates",
      destinationCity: "Dubai",
      weightKg: 11200,
      volumeCbm: 28,
      pieces: 18,
      incoterm: "CIF",
      targetDate: "2026-12-15",
      budgetMax: 3500,
      currency: "USD",
      notes: "1x 20ft FCL container (non-hazardous power adapters). Looking for direct Jebel Ali port arrival with competitive DTHC.",
      status: "QUOTED",
      quotes: [
        {
          vendorId: vAe.id,
          price: 2650,
          currency: "USD",
          transitDaysMin: 14,
          transitDaysMax: 18,
          validUntil: "2026-12-14",
          serviceIncluded: "20ft FCL Port-to-Port + Jebel Ali Clearance",
          customsIncluded: true,
          insuranceIncluded: false,
          notes: "Weekly direct sailing Yantian to Jebel Ali with fast customs release.",
        },
        {
          vendorId: vSg.id,
          price: 2490,
          currency: "USD",
          transitDaysMin: 16,
          transitDaysMax: 20,
          validUntil: "2026-12-16",
          serviceIncluded: "20ft FCL CIF Jebel Ali",
          customsIncluded: false,
          insuranceIncluded: true,
          notes: "Includes marine cargo insurance and container seal documentation.",
        },
      ],
    },
    {
      referenceCode: "RFQ-2026-4122",
      customerType: "B2C",
      customerName: "Hannah Miller",
      companyName: null,
      customerEmail: "hannah.m@example.com",
      customerPhone: "+1 416 5550133",
      accessToken: generateAccessToken(),
      serviceMode: "COURIER_PARCEL",
      cargoType: "Household & Personal Effects",
      originCountry: "Canada",
      originCity: "Toronto",
      destinationCountry: "Germany",
      destinationCity: "Munich",
      weightKg: 28,
      volumeCbm: 0.25,
      pieces: 2,
      incoterm: "DAP",
      targetDate: "2026-12-04",
      budgetMax: 420,
      currency: "USD",
      notes: "Two double-walled boxes of personal books and clothing. Need doorstep pickup in downtown Toronto and tracking to Munich.",
      status: "QUOTED",
      quotes: [
        {
          vendorId: vUs.id,
          price: 295,
          currency: "USD",
          transitDaysMin: 3,
          transitDaysMax: 5,
          validUntil: "2026-12-06",
          serviceIncluded: "Express Doorstep Courier",
          customsIncluded: false,
          insuranceIncluded: true,
          notes: "Includes home pickup and live parcel milestone tracking.",
        },
        {
          vendorId: vDe.id,
          price: 315,
          currency: "USD",
          transitDaysMin: 2,
          transitDaysMax: 4,
          validUntil: "2026-12-07",
          serviceIncluded: "Priority Express Door-to-Door",
          customsIncluded: true,
          insuranceIncluded: true,
          notes: "Fastest transit via Frankfurt gateway with German import paperwork assistance.",
        },
      ],
    },
    {
      referenceCode: "RFQ-2026-4130",
      customerType: "B2B",
      customerName: "Chidi Nwosu",
      companyName: "WestCoast Industrial Supply",
      customerEmail: "procurement@westcoast-example.ng",
      customerPhone: "+234 803 5550171",
      accessToken: generateAccessToken(),
      serviceMode: "SEA_LCL",
      cargoType: "Industrial Machinery & Parts",
      originCountry: "Germany",
      originCity: "Hamburg",
      destinationCountry: "Nigeria",
      destinationCity: "Lagos",
      weightKg: 1850,
      volumeCbm: 5.2,
      pieces: 4,
      incoterm: "CIF",
      targetDate: "2026-12-20",
      budgetMax: 2200,
      currency: "USD",
      notes: "4 wooden crates of CNC spare parts, ISPM-15 fumigated. Need LCL ocean consolidation to Apapa/Tin Can port.",
      status: "QUOTED",
      quotes: [
        {
          vendorId: vNl.id,
          price: 1620,
          currency: "USD",
          transitDaysMin: 22,
          transitDaysMax: 27,
          validUntil: "2026-12-18",
          serviceIncluded: "LCL Consolidation + Marine Insurance",
          customsIncluded: false,
          insuranceIncluded: true,
          notes: "Pickup from Hamburg warehouse and weekly LCL vessel to Lagos.",
        },
        {
          vendorId: vNg.id,
          price: 1790,
          currency: "USD",
          transitDaysMin: 20,
          transitDaysMax: 25,
          validUntil: "2026-12-19",
          serviceIncluded: "Port-to-Door + Apapa Customs Clearance",
          customsIncluded: true,
          insuranceIncluded: false,
          notes: "Includes Lagos customs brokerage and flatbed delivery within Lagos State.",
        },
      ],
    },
    {
      referenceCode: "RFQ-2026-4139",
      customerType: "B2B",
      customerName: "Omar Al-Qahtani",
      companyName: "Riyadh MedTech Distributors",
      customerEmail: "supply@riyadhmed-example.sa",
      customerPhone: "+966 50 5550148",
      accessToken: generateAccessToken(),
      serviceMode: "AIR_FREIGHT",
      cargoType: "Healthcare & Pharma",
      originCountry: "United States",
      originCity: "Newark",
      destinationCountry: "Saudi Arabia",
      destinationCity: "Riyadh",
      weightKg: 320,
      volumeCbm: 1.5,
      pieces: 10,
      incoterm: "DDP",
      targetDate: "2026-12-06",
      budgetMax: 3200,
      currency: "USD",
      notes: "Diagnostic clinic equipment (15–25°C ambient controlled). Seeking direct air freight quotes with Saudi customs clearance.",
      status: "OPEN",
      quotes: [],
    },
    {
      referenceCode: "RFQ-2026-4144",
      customerType: "B2C",
      customerName: "Ayesha Siddiqui",
      companyName: "Lahore Craft Studio",
      customerEmail: "ayesha@lahorecraft-example.pk",
      customerPhone: "+92 321 5550188",
      accessToken: generateAccessToken(),
      serviceMode: "COURIER_PARCEL",
      cargoType: "E-Commerce Fulfillment",
      originCountry: "Pakistan",
      originCity: "Karachi",
      destinationCountry: "United States",
      destinationCity: "New York",
      weightKg: 18.5,
      volumeCbm: 0.14,
      pieces: 1,
      incoterm: "DDP",
      targetDate: "2026-12-03",
      budgetMax: 280,
      currency: "USD",
      notes: "Artisan home decor sample box for boutique buyer in Brooklyn. Need express door-to-door courier with tracking link.",
      status: "QUOTED",
      quotes: [
        {
          vendorId: vPk.id,
          price: 195,
          currency: "USD",
          transitDaysMin: 4,
          transitDaysMax: 5,
          validUntil: "2026-12-05",
          serviceIncluded: "Express Courier DDP + Live Tracking",
          customsIncluded: true,
          insuranceIncluded: true,
          notes: "Same-day pickup in Karachi with branded live tracking link for your US buyer.",
        },
      ],
    },
  ];

  for (const item of seedInquiries) {
    const { quotes, ...inquiryData } = item;
    const createdInquiry = await prisma.marketplaceInquiry.create({
      data: inquiryData,
    });
    for (const q of quotes) {
      await prisma.marketplaceQuote.create({
        data: {
          inquiryId: createdInquiry.id,
          ...q,
        },
      });
    }
  }
}

async function ensureColumnExists(
  table: "MarketplaceVendor" | "MarketplaceInquiry" | "MarketplaceQuote" | "MarketplaceMessage",
  column: string,
  definition: string
): Promise<void> {
  const rows = await prisma.$queryRawUnsafe<Array<{ cnt: bigint | number }>>(
    `SELECT COUNT(*) AS cnt FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    table,
    column
  );
  const exists = Number(rows?.[0]?.cnt ?? 0) > 0;
  if (!exists) {
    await prisma.$executeRawUnsafe(
      `ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`
    );
  }
}

export async function ensureMarketplaceReady(): Promise<void> {
  if (tablesBootstrapped) return;
  if (bootstrapPromise) return bootstrapPromise;

  bootstrapPromise = (async () => {
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS \`MarketplaceVendor\` (
        \`id\` INTEGER NOT NULL AUTO_INCREMENT,
        \`organizationId\` INTEGER NULL,
        \`userId\` INTEGER NULL,
        \`companyName\` VARCHAR(191) NOT NULL,
        \`providerType\` VARCHAR(191) NOT NULL DEFAULT 'FREIGHT_FORWARDER',
        \`country\` VARCHAR(191) NOT NULL,
        \`countryCode\` VARCHAR(191) NOT NULL DEFAULT '',
        \`city\` VARCHAR(191) NOT NULL DEFAULT '',
        \`serviceModes\` JSON NOT NULL,
        \`regionsServed\` JSON NOT NULL,
        \`contactEmail\` VARCHAR(191) NOT NULL,
        \`contactPhone\` VARCHAR(191) NULL,
        \`website\` VARCHAR(191) NULL,
        \`description\` TEXT NOT NULL,
        \`verified\` BOOLEAN NOT NULL DEFAULT false,
        \`emailVerified\` BOOLEAN NOT NULL DEFAULT true,
        \`emailVerificationCode\` VARCHAR(191) NULL,
        \`emailVerificationToken\` VARCHAR(191) NULL,
        \`emailVerificationExpires\` DATETIME(3) NULL,
        \`rating\` DOUBLE NOT NULL DEFAULT 4.8,
        \`completedShipments\` INTEGER NOT NULL DEFAULT 0,
        \`isActive\` BOOLEAN NOT NULL DEFAULT true,
        \`createdAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        \`updatedAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
        INDEX \`MarketplaceVendor_countryCode_idx\`(\`countryCode\`),
        INDEX \`MarketplaceVendor_providerType_idx\`(\`providerType\`),
        INDEX \`MarketplaceVendor_organizationId_idx\`(\`organizationId\`),
        PRIMARY KEY (\`id\`)
      ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
    `);

    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS \`MarketplaceInquiry\` (
        \`id\` INTEGER NOT NULL AUTO_INCREMENT,
        \`referenceCode\` VARCHAR(191) NOT NULL,
        \`customerType\` VARCHAR(191) NOT NULL DEFAULT 'B2B',
        \`customerName\` VARCHAR(191) NOT NULL,
        \`companyName\` VARCHAR(191) NULL,
        \`customerEmail\` VARCHAR(191) NOT NULL,
        \`customerPhone\` VARCHAR(191) NULL,
        \`customerUserId\` INTEGER NULL,
        \`accessToken\` VARCHAR(191) NOT NULL,
        \`serviceMode\` VARCHAR(191) NOT NULL,
        \`cargoType\` VARCHAR(191) NOT NULL,
        \`originCountry\` VARCHAR(191) NOT NULL,
        \`originCity\` VARCHAR(191) NOT NULL,
        \`destinationCountry\` VARCHAR(191) NOT NULL,
        \`destinationCity\` VARCHAR(191) NOT NULL,
        \`weightKg\` DOUBLE NOT NULL,
        \`volumeCbm\` DOUBLE NULL,
        \`pieces\` INTEGER NOT NULL DEFAULT 1,
        \`incoterm\` VARCHAR(191) NOT NULL DEFAULT 'DDP',
        \`targetDate\` VARCHAR(191) NULL,
        \`budgetMax\` DOUBLE NULL,
        \`currency\` VARCHAR(191) NOT NULL DEFAULT 'USD',
        \`notes\` TEXT NOT NULL,
        \`status\` VARCHAR(191) NOT NULL DEFAULT 'OPEN',
        \`emailVerified\` BOOLEAN NOT NULL DEFAULT true,
        \`emailVerificationCode\` VARCHAR(191) NULL,
        \`emailVerificationToken\` VARCHAR(191) NULL,
        \`emailVerificationExpires\` DATETIME(3) NULL,
        \`awardedQuoteId\` INTEGER NULL,
        \`createdAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        \`updatedAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
        UNIQUE INDEX \`MarketplaceInquiry_referenceCode_key\`(\`referenceCode\`),
        INDEX \`MarketplaceInquiry_status_idx\`(\`status\`),
        INDEX \`MarketplaceInquiry_serviceMode_idx\`(\`serviceMode\`),
        INDEX \`MarketplaceInquiry_originCountry_destinationCountry_idx\`(\`originCountry\`, \`destinationCountry\`),
        PRIMARY KEY (\`id\`)
      ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
    `);

    await ensureColumnExists("MarketplaceVendor", "emailVerified", "BOOLEAN NOT NULL DEFAULT true");
    await ensureColumnExists("MarketplaceVendor", "emailVerificationCode", "VARCHAR(191) NULL");
    await ensureColumnExists("MarketplaceVendor", "emailVerificationToken", "VARCHAR(191) NULL");
    await ensureColumnExists("MarketplaceVendor", "emailVerificationExpires", "DATETIME(3) NULL");
    await ensureColumnExists("MarketplaceVendor", "logoUrl", "VARCHAR(500) NULL");
    await ensureColumnExists("MarketplaceVendor", "headquarters", "VARCHAR(191) NULL");
    await ensureColumnExists("MarketplaceVendor", "operatingCountries", "JSON NULL");
    await ensureColumnExists("MarketplaceVendor", "registrationNumber", "VARCHAR(191) NULL");
    await ensureColumnExists("MarketplaceVendor", "yearsInOperation", "INTEGER NOT NULL DEFAULT 5");
    await ensureColumnExists("MarketplaceVendor", "responseRatePct", "INTEGER NOT NULL DEFAULT 96");
    await ensureColumnExists("MarketplaceVendor", "avgResponseHours", "DOUBLE NOT NULL DEFAULT 2.5");
    await ensureColumnExists("MarketplaceVendor", "serviceAvailability", "VARCHAR(191) NOT NULL DEFAULT '24/7 Global Desk'");
    await ensureColumnExists("MarketplaceVendor", "priceRangeTier", "VARCHAR(191) NOT NULL DEFAULT 'MID_MARKET'");
    await ensureColumnExists("MarketplaceVendor", "typicalDeliveryDays", "VARCHAR(191) NOT NULL DEFAULT '2-5 Days'");
    await ensureColumnExists("MarketplaceVendor", "reviews", "JSON NULL");
    await ensureColumnExists("MarketplaceVendor", "subscriptionTier", "VARCHAR(191) NOT NULL DEFAULT 'FREE'");
    await ensureColumnExists("MarketplaceVendor", "billingCycle", "VARCHAR(191) NOT NULL DEFAULT 'MONTHLY'");
    await ensureColumnExists("MarketplaceVendor", "isFeatured", "BOOLEAN NOT NULL DEFAULT false");
    await ensureColumnExists("MarketplaceVendor", "leadCredits", "INTEGER NOT NULL DEFAULT 0");

    await ensureColumnExists("MarketplaceInquiry", "emailVerified", "BOOLEAN NOT NULL DEFAULT true");
    await ensureColumnExists("MarketplaceInquiry", "emailVerificationCode", "VARCHAR(191) NULL");
    await ensureColumnExists("MarketplaceInquiry", "emailVerificationToken", "VARCHAR(191) NULL");
    await ensureColumnExists("MarketplaceInquiry", "emailVerificationExpires", "DATETIME(3) NULL");
    await ensureColumnExists("MarketplaceInquiry", "customerSegment", "VARCHAR(191) NOT NULL DEFAULT 'B2B_ENTERPRISE'");
    await ensureColumnExists("MarketplaceInquiry", "shipmentStage", "VARCHAR(191) NOT NULL DEFAULT 'OPEN'");
    await ensureColumnExists("MarketplaceInquiry", "trackingReference", "VARCHAR(191) NULL");
    await ensureColumnExists("MarketplaceInquiry", "journeyEvents", "JSON NULL");
    await ensureColumnExists("MarketplaceInquiry", "originPostalCode", "VARCHAR(191) NULL");
    await ensureColumnExists("MarketplaceInquiry", "destinationPostalCode", "VARCHAR(191) NULL");
    await ensureColumnExists("MarketplaceInquiry", "pickupRequired", "BOOLEAN NOT NULL DEFAULT true");
    await ensureColumnExists("MarketplaceInquiry", "deliveryRequired", "BOOLEAN NOT NULL DEFAULT true");
    await ensureColumnExists("MarketplaceInquiry", "lengthCm", "DOUBLE NULL");
    await ensureColumnExists("MarketplaceInquiry", "widthCm", "DOUBLE NULL");
    await ensureColumnExists("MarketplaceInquiry", "heightCm", "DOUBLE NULL");
    await ensureColumnExists("MarketplaceInquiry", "chargeableWeightKg", "DOUBLE NULL");
    await ensureColumnExists("MarketplaceInquiry", "preferredDeliveryTime", "VARCHAR(191) NULL");
    await ensureColumnExists("MarketplaceInquiry", "expiresAt", "VARCHAR(191) NULL");
    await ensureColumnExists("MarketplaceInquiry", "visibility", "VARCHAR(191) NOT NULL DEFAULT 'PUBLIC'");
    await ensureColumnExists("MarketplaceInquiry", "invitedVendorEmails", "JSON NULL");
    await ensureColumnExists("MarketplaceInquiry", "insuranceRequired", "BOOLEAN NOT NULL DEFAULT false");
    await ensureColumnExists("MarketplaceInquiry", "customsRequired", "BOOLEAN NOT NULL DEFAULT false");
    await ensureColumnExists("MarketplaceInquiry", "specialHandling", "VARCHAR(500) NULL");
    await ensureColumnExists("MarketplaceInquiry", "attachments", "JSON NULL");
    await ensureColumnExists("MarketplaceInquiry", "isFeatured", "BOOLEAN NOT NULL DEFAULT false");

    await ensureColumnExists("MarketplaceQuote", "counterPrice", "DOUBLE NULL");
    await ensureColumnExists("MarketplaceQuote", "counterNote", "TEXT NULL");
    await ensureColumnExists("MarketplaceQuote", "negotiationStatus", "VARCHAR(191) NOT NULL DEFAULT 'NONE'");
    await ensureColumnExists("MarketplaceQuote", "revisedAt", "DATETIME(3) NULL");
    await ensureColumnExists("MarketplaceQuote", "isPriority", "BOOLEAN NOT NULL DEFAULT false");
    await ensureColumnExists("MarketplaceQuote", "commissionPct", "DOUBLE NOT NULL DEFAULT 0");

    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS \`MarketplacePlanConfig\` (
        \`id\` INTEGER NOT NULL AUTO_INCREMENT,
        \`tier\` VARCHAR(191) NOT NULL,
        \`name\` VARCHAR(191) NOT NULL,
        \`tagline\` VARCHAR(191) NOT NULL,
        \`monthlyPrice\` DOUBLE NOT NULL DEFAULT 0,
        \`annualPrice\` DOUBLE NOT NULL DEFAULT 0,
        \`currency\` VARCHAR(191) NOT NULL DEFAULT 'USD',
        \`monthlyRfqLimit\` INTEGER NOT NULL DEFAULT 10,
        \`maxEmployees\` INTEGER NOT NULL DEFAULT 1,
        \`payPerLeadPrice\` DOUBLE NOT NULL DEFAULT 12,
        \`featuredListingPrice\` DOUBLE NOT NULL DEFAULT 49,
        \`featuredRfqPrice\` DOUBLE NOT NULL DEFAULT 19,
        \`commissionPct\` DOUBLE NOT NULL DEFAULT 2.5,
        \`featuredListingIncluded\` BOOLEAN NOT NULL DEFAULT false,
        \`priorityQuotation\` BOOLEAN NOT NULL DEFAULT false,
        \`analyticsAccess\` BOOLEAN NOT NULL DEFAULT false,
        \`apiAccess\` BOOLEAN NOT NULL DEFAULT false,
        \`automationAccess\` BOOLEAN NOT NULL DEFAULT false,
        \`premiumSupport\` BOOLEAN NOT NULL DEFAULT false,
        \`features\` JSON NOT NULL,
        \`isActive\` BOOLEAN NOT NULL DEFAULT true,
        \`updatedAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
        UNIQUE INDEX \`MarketplacePlanConfig_tier_key\`(\`tier\`),
        PRIMARY KEY (\`id\`)
      ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
    `);

    const planCount = await prisma.marketplacePlanConfig.count();
    if (planCount === 0) {
      await prisma.marketplacePlanConfig.createMany({
        data: [
          {
            tier: "FREE",
            name: "Free Starter",
            tagline: "Basic company profile & limited RFQ access",
            monthlyPrice: 0,
            annualPrice: 0,
            currency: "USD",
            monthlyRfqLimit: 10,
            maxEmployees: 1,
            payPerLeadPrice: 12,
            featuredListingPrice: 49,
            featuredRfqPrice: 19,
            commissionPct: 3.5,
            featuredListingIncluded: false,
            priorityQuotation: false,
            analyticsAccess: false,
            apiAccess: false,
            automationAccess: false,
            premiumSupport: false,
            features: [
              "Free customer & provider registration",
              "Basic company profile in global directory",
              "Up to 10 RFQ responses / month",
              "1 team seat",
              "Optional pay-per-lead unlock",
            ],
            isActive: true,
          },
          {
            tier: "PRO",
            name: "Pro Logistics",
            tagline: "Enhanced visibility, analytics & priority listing",
            monthlyPrice: 79,
            annualPrice: 758,
            currency: "USD",
            monthlyRfqLimit: 150,
            maxEmployees: 5,
            payPerLeadPrice: 6,
            featuredListingPrice: 29,
            featuredRfqPrice: 12,
            commissionPct: 1.5,
            featuredListingIncluded: true,
            priorityQuotation: true,
            analyticsAccess: true,
            apiAccess: false,
            automationAccess: false,
            premiumSupport: false,
            features: [
              "Featured company directory placement",
              "Up to 150 RFQ responses / month",
              "Priority quotation badge on RFQ bids",
              "Corridor & win-rate analytics",
              "Up to 5 team seats",
            ],
            isActive: true,
          },
          {
            tier: "ENTERPRISE",
            name: "Enterprise Global",
            tagline: "Multi-employee, API access, automation & 24/7 support",
            monthlyPrice: 249,
            annualPrice: 2390,
            currency: "USD",
            monthlyRfqLimit: 10000,
            maxEmployees: 50,
            payPerLeadPrice: 0,
            featuredListingPrice: 0,
            featuredRfqPrice: 0,
            commissionPct: 0,
            featuredListingIncluded: true,
            priorityQuotation: true,
            analyticsAccess: true,
            apiAccess: true,
            automationAccess: true,
            premiumSupport: true,
            features: [
              "Unlimited RFQ responses & 0% commission",
              "Up to 50 employee seats & multi-branch",
              "REST API & webhook automation access",
              "Featured listings & priority quotes included",
              "Dedicated 24/7 enterprise account support",
            ],
            isActive: true,
          },
        ],
      });
    }

    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS \`MarketplaceTaxRule\` (
        \`id\` INTEGER NOT NULL AUTO_INCREMENT,
        \`countryCode\` VARCHAR(191) NOT NULL,
        \`countryName\` VARCHAR(191) NOT NULL,
        \`taxLabel\` VARCHAR(191) NOT NULL DEFAULT 'VAT',
        \`taxRatePct\` DOUBLE NOT NULL DEFAULT 0,
        \`b2bReverseCharge\` BOOLEAN NOT NULL DEFAULT true,
        \`requireBusinessTaxId\` BOOLEAN NOT NULL DEFAULT false,
        \`invoicePrefix\` VARCHAR(191) NOT NULL DEFAULT 'INV',
        \`defaultCurrency\` VARCHAR(191) NOT NULL DEFAULT 'USD',
        \`isActive\` BOOLEAN NOT NULL DEFAULT true,
        \`updatedAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
        UNIQUE INDEX \`MarketplaceTaxRule_countryCode_key\`(\`countryCode\`),
        PRIMARY KEY (\`id\`)
      ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
    `);

    const taxCount = await prisma.marketplaceTaxRule.count();
    if (taxCount === 0) {
      await prisma.marketplaceTaxRule.createMany({
        data: [
          {
            countryCode: "PK",
            countryName: "Pakistan",
            taxLabel: "Sales Tax / PRA",
            taxRatePct: 15,
            b2bReverseCharge: false,
            requireBusinessTaxId: true,
            invoicePrefix: "PSS-PK",
            defaultCurrency: "PKR",
          },
          {
            countryCode: "AE",
            countryName: "United Arab Emirates",
            taxLabel: "UAE VAT",
            taxRatePct: 5,
            b2bReverseCharge: true,
            requireBusinessTaxId: true,
            invoicePrefix: "PSS-AE",
            defaultCurrency: "AED",
          },
          {
            countryCode: "SA",
            countryName: "Saudi Arabia",
            taxLabel: "ZATCA VAT",
            taxRatePct: 15,
            b2bReverseCharge: true,
            requireBusinessTaxId: true,
            invoicePrefix: "PSS-SA",
            defaultCurrency: "SAR",
          },
          {
            countryCode: "GB",
            countryName: "United Kingdom",
            taxLabel: "UK VAT",
            taxRatePct: 20,
            b2bReverseCharge: true,
            requireBusinessTaxId: true,
            invoicePrefix: "PSS-GB",
            defaultCurrency: "GBP",
          },
          {
            countryCode: "DE",
            countryName: "Germany",
            taxLabel: "MwSt / VAT",
            taxRatePct: 19,
            b2bReverseCharge: true,
            requireBusinessTaxId: true,
            invoicePrefix: "PSS-DE",
            defaultCurrency: "EUR",
          },
          {
            countryCode: "US",
            countryName: "United States",
            taxLabel: "Federal Freight Tax",
            taxRatePct: 0,
            b2bReverseCharge: true,
            requireBusinessTaxId: false,
            invoicePrefix: "PSS-US",
            defaultCurrency: "USD",
          },
          {
            countryCode: "GLOBAL",
            countryName: "International / Export",
            taxLabel: "Zero-Rated Export",
            taxRatePct: 0,
            b2bReverseCharge: true,
            requireBusinessTaxId: false,
            invoicePrefix: "PSS-INTL",
            defaultCurrency: "USD",
          },
        ],
      });
    }

    await ensureColumnExists("MarketplaceMessage", "quoteId", "INTEGER NULL");
    await ensureColumnExists("MarketplaceMessage", "shipmentRef", "VARCHAR(191) NULL");
    await ensureColumnExists("MarketplaceMessage", "attachments", "JSON NULL");
    await ensureColumnExists("MarketplaceMessage", "isRead", "BOOLEAN NOT NULL DEFAULT false");
    await ensureColumnExists("MarketplaceMessage", "readAt", "DATETIME(3) NULL");

    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS \`MarketplaceNotification\` (
        \`id\` INTEGER NOT NULL AUTO_INCREMENT,
        \`recipientEmail\` VARCHAR(191) NOT NULL,
        \`inquiryId\` INTEGER NULL,
        \`vendorId\` INTEGER NULL,
        \`quoteId\` INTEGER NULL,
        \`channel\` VARCHAR(191) NOT NULL DEFAULT 'IN_APP',
        \`category\` VARCHAR(191) NOT NULL DEFAULT 'MESSAGE',
        \`title\` VARCHAR(191) NOT NULL,
        \`body\` TEXT NOT NULL,
        \`actionUrl\` VARCHAR(500) NULL,
        \`isRead\` BOOLEAN NOT NULL DEFAULT false,
        \`createdAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        INDEX \`MarketplaceNotification_recipientEmail_isRead_createdAt_idx\`(\`recipientEmail\`, \`isRead\`, \`createdAt\`),
        INDEX \`MarketplaceNotification_inquiryId_idx\`(\`inquiryId\`),
        PRIMARY KEY (\`id\`)
      ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
    `);

    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS \`MarketplaceNotificationPreference\` (
        \`id\` INTEGER NOT NULL AUTO_INCREMENT,
        \`email\` VARCHAR(191) NOT NULL,
        \`whatsappNumber\` VARCHAR(191) NULL,
        \`emailEnabled\` BOOLEAN NOT NULL DEFAULT true,
        \`whatsappEnabled\` BOOLEAN NOT NULL DEFAULT true,
        \`inAppEnabled\` BOOLEAN NOT NULL DEFAULT true,
        \`rfqUpdates\` BOOLEAN NOT NULL DEFAULT true,
        \`quoteUpdates\` BOOLEAN NOT NULL DEFAULT true,
        \`messageUpdates\` BOOLEAN NOT NULL DEFAULT true,
        \`updatedAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
        UNIQUE INDEX \`MarketplaceNotificationPreference_email_key\`(\`email\`),
        PRIMARY KEY (\`id\`)
      ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
    `);

    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS \`MarketplaceQuote\` (
        \`id\` INTEGER NOT NULL AUTO_INCREMENT,
        \`inquiryId\` INTEGER NOT NULL,
        \`vendorId\` INTEGER NOT NULL,
        \`price\` DOUBLE NOT NULL,
        \`currency\` VARCHAR(191) NOT NULL DEFAULT 'USD',
        \`transitDaysMin\` INTEGER NOT NULL,
        \`transitDaysMax\` INTEGER NOT NULL,
        \`validUntil\` VARCHAR(191) NULL,
        \`serviceIncluded\` VARCHAR(191) NOT NULL,
        \`customsIncluded\` BOOLEAN NOT NULL DEFAULT false,
        \`insuranceIncluded\` BOOLEAN NOT NULL DEFAULT false,
        \`notes\` TEXT NOT NULL,
        \`status\` VARCHAR(191) NOT NULL DEFAULT 'SUBMITTED',
        \`createdAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        \`updatedAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
        INDEX \`MarketplaceQuote_inquiryId_idx\`(\`inquiryId\`),
        INDEX \`MarketplaceQuote_vendorId_idx\`(\`vendorId\`),
        UNIQUE INDEX \`MarketplaceQuote_inquiryId_vendorId_key\`(\`inquiryId\`, \`vendorId\`),
        PRIMARY KEY (\`id\`)
      ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
    `);

    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS \`MarketplaceMessage\` (
        \`id\` INTEGER NOT NULL AUTO_INCREMENT,
        \`inquiryId\` INTEGER NOT NULL,
        \`senderType\` VARCHAR(191) NOT NULL DEFAULT 'VENDOR',
        \`senderName\` VARCHAR(191) NOT NULL,
        \`vendorId\` INTEGER NULL,
        \`message\` TEXT NOT NULL,
        \`createdAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        INDEX \`MarketplaceMessage_inquiryId_createdAt_idx\`(\`inquiryId\`, \`createdAt\`),
        INDEX \`MarketplaceMessage_vendorId_idx\`(\`vendorId\`),
        PRIMARY KEY (\`id\`)
      ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
    `);

    await ensureColumnExists("MarketplaceInquiry", "viewCount", "INT NOT NULL DEFAULT 0");
    await ensureColumnExists("MarketplaceInquiry", "viewedVendorIds", "JSON NULL");
    await seedMarketplaceIfEmpty();
    await ensureOriginalMarketplaceData();
    await ensureFreightnetSeedData();
    await prisma.marketplaceVendor.updateMany({
      where: {
        companyName: {
          in: [
            "PSS World wide Express",
            "PSS Worldwide Express",
            "PSS World Wide Express",
          ],
        },
        completedShipments: 0,
      },
      data: { completedShipments: 3833 },
    });
    tablesBootstrapped = true;
  })()
    .catch((err) => {
      bootstrapPromise = null;
      throw err;
    });

  return bootstrapPromise;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function generateVerificationCode(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export function generateVerificationToken(): string {
  return crypto.randomBytes(24).toString("hex");
}

export async function sendMarketplaceVerificationEmail(opts: {
  to: string;
  target: "inquiry" | "vendor";
  label: string;
  code: string;
  token: string;
}): Promise<void> {
  const verifyUrl = absoluteUrl(
    `/marketplace?verifyType=${opts.target}&token=${encodeURIComponent(opts.token)}`
  );
  const title =
    opts.target === "inquiry"
      ? `Verify your email to publish inquiry ${opts.label}`
      : `Verify your email to activate vendor profile (${opts.label})`;

  await sendEmail({
    to: opts.to,
    subject: `[PSS Marketplace] ${title}`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;color:#0B1F3A;">
        <h2 style="margin-bottom:8px;">Verify Your Email Address</h2>
        <p style="color:#475569;line-height:1.6;">
          Thank you for using the PSS Global Courier, Cargo &amp; Freight Marketplace.
          To publish <strong>${escapeHtml(opts.label)}</strong> live on the site, enter the
          verification code below or click the confirmation button (valid for 30 minutes).
        </p>
        <div style="background:#F0F6FF;border:1px solid #BFDBFE;border-radius:10px;padding:18px;text-align:center;margin:20px 0;">
          <div style="font-size:12px;text-transform:uppercase;letter-spacing:1.2px;color:#475569;margin-bottom:6px;">
            Your 6-Digit Verification Code
          </div>
          <div style="font-size:32px;font-weight:800;letter-spacing:6px;color:#0057FF;">
            ${escapeHtml(opts.code)}
          </div>
        </div>
        <p style="text-align:center;margin:24px 0;">
          <a href="${verifyUrl}" style="display:inline-block;background:#0057FF;color:#ffffff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:bold;">
            Verify &amp; Publish Now
          </a>
        </p>
        <p style="font-size:12px;color:#64748B;">
          Note: Registered Proxima Smart Solutions SaaS members are verified automatically when signed in.
        </p>
      </div>
    `,
    text: `${title}\n\nVerification Code: ${opts.code}\nOr verify directly at: ${verifyUrl}\nThis code expires in 30 minutes.`,
  });
}

export async function sendMarketplaceNotification(opts: {
  to: string | null | undefined;
  subject: string;
  html: string;
  text: string;
}): Promise<void> {
  const email = opts.to?.trim();
  if (!email || /-example\.|@demo\.psswwe\.com$/i.test(email)) return;
  try {
    await sendEmail({
      to: email,
      subject: opts.subject,
      html: opts.html,
      text: opts.text,
    });
  } catch (err) {
    console.error("Marketplace notification email skipped:", err);
  }
}

export async function findActiveVendorForSession(opts: {
  sessionOrgId?: number | null;
  sessionUserId?: number | null;
  sessionEmail?: string | null;
  vendorCookieId?: number | null;
}) {
  if (opts.sessionOrgId) {
    const byOrg = await prisma.marketplaceVendor.findFirst({
      where: { organizationId: opts.sessionOrgId, isActive: true, emailVerified: true },
    });
    if (byOrg) return byOrg;
  }
  if (opts.sessionUserId) {
    const byUser = await prisma.marketplaceVendor.findFirst({
      where: { userId: opts.sessionUserId, isActive: true, emailVerified: true },
    });
    if (byUser) return byUser;
  }
  if (opts.sessionEmail) {
    const byEmail = await prisma.marketplaceVendor.findFirst({
      where: { contactEmail: opts.sessionEmail.trim(), isActive: true, emailVerified: true },
    });
    if (byEmail) return byEmail;
  }
  if (opts.vendorCookieId) {
    const byCookie = await prisma.marketplaceVendor.findFirst({
      where: { id: opts.vendorCookieId, isActive: true, emailVerified: true },
    });
    if (byCookie) return byCookie;
  }
  return null;
}

export async function getMarketplaceSnapshot(opts?: {
  ownedTokens?: Record<number, string>;
  sessionUserId?: number | null;
  sessionOrgId?: number | null;
  sessionEmail?: string | null;
  vendorCookieId?: number | null;
}): Promise<MarketplaceSnapshot> {
  try {
    await ensureMarketplaceReady();
    await runMarketplaceInquiryBot().catch(() => null);

    const [rawInquiries, rawVendors] = await Promise.all([
      prisma.marketplaceInquiry.findMany({
        where: { emailVerified: true },
        orderBy: { createdAt: "desc" },
        take: 400,
        include: {
          quotes: {
            orderBy: { price: "asc" },
            include: {
              vendor: true,
            },
          },
          messages: {
            orderBy: { createdAt: "asc" },
            take: 50,
          },
        },
      }),
      prisma.marketplaceVendor.findMany({
        where: { isActive: true, emailVerified: true },
        orderBy: [{ verified: "desc" }, { rating: "desc" }, { completedShipments: "desc" }],
        include: {
          _count: {
            select: { quotes: true },
          },
        },
      }),
    ]);

    const mapVendor = (v: (typeof rawVendors)[number]): PublicVendor => {
      const operatingCountries = parseStringArray(v.operatingCountries);
      return {
        id: v.id,
        organizationId: v.organizationId,
        accountSource: v.organizationId || v.userId ? "SAAS" : "GUEST",
        companyName: v.companyName,
        providerType: v.providerType,
        country: v.country,
        countryCode: v.countryCode,
        city: v.city,
        headquarters: v.headquarters || `${v.city ? `${v.city}, ` : ""}${v.country}`,
        operatingCountries: operatingCountries.length > 0 ? operatingCountries : [v.country],
        serviceModes: parseStringArray(v.serviceModes),
        regionsServed: parseStringArray(v.regionsServed),
        website: v.website,
        logoUrl: v.logoUrl ?? null,
        contactEmail: v.contactEmail,
        contactPhone: v.contactPhone ?? null,
        registrationNumber: v.registrationNumber ?? null,
        yearsInOperation: v.yearsInOperation ?? 5,
        responseRatePct: v.responseRatePct ?? 96,
        avgResponseHours: v.avgResponseHours ?? 2.5,
        serviceAvailability: v.serviceAvailability ?? "24/7 Global Desk",
        priceRangeTier: v.priceRangeTier ?? "MID_MARKET",
        typicalDeliveryDays: v.typicalDeliveryDays ?? "2-5 Days",
        reviews: parseVendorReviews(v.reviews),
        description: v.description,
        verified: v.verified,
        rating: v.rating,
        completedShipments: v.completedShipments,
        subscriptionTier: v.subscriptionTier ?? "FREE",
        billingCycle: v.billingCycle ?? "MONTHLY",
        isFeatured: Boolean(v.isFeatured),
        leadCredits: v.leadCredits ?? 0,
        quoteCount: v._count?.quotes ?? 0,
      };
    };

    const vendors: PublicVendor[] = rawVendors.map(mapVendor);

    let currentVendor: PublicVendor | null = null;
    if (opts?.sessionOrgId) {
      currentVendor =
        vendors.find((v) => v.organizationId === opts.sessionOrgId) ?? null;
    }
    if (!currentVendor && opts?.sessionUserId) {
      const matchedRaw = rawVendors.find((rv) => rv.userId === opts.sessionUserId);
      if (matchedRaw) {
        currentVendor = vendors.find((v) => v.id === matchedRaw.id) ?? null;
      }
    }
    if (!currentVendor && opts?.sessionEmail) {
      const normalizedEmail = opts.sessionEmail.trim().toLowerCase();
      const matchedRaw = rawVendors.find(
        (rv) => rv.contactEmail.toLowerCase() === normalizedEmail
      );
      if (matchedRaw) {
        currentVendor = vendors.find((v) => v.id === matchedRaw.id) ?? null;
      }
    }
    if (!currentVendor && opts?.vendorCookieId) {
      currentVendor =
        vendors.find((v) => v.id === opts.vendorCookieId) ?? null;
    }

    const ownedTokens = opts?.ownedTokens ?? {};
    const sessionUserId = opts?.sessionUserId ?? null;

    const inquiries: PublicInquiry[] = rawInquiries.map((inq) => {
      const canManage =
        (sessionUserId !== null && inq.customerUserId === sessionUserId) ||
        (Boolean(opts?.sessionEmail) &&
          inq.customerEmail.toLowerCase() === opts!.sessionEmail!.trim().toLowerCase()) ||
        (Boolean(ownedTokens[inq.id]) && ownedTokens[inq.id] === inq.accessToken);

      const winningQuote = inq.quotes.find(
        (q) => q.status === "ACCEPTED" || q.id === inq.awardedQuoteId
      );
      const isWinningVendor = Boolean(
        currentVendor && winningQuote && winningQuote.vendorId === currentVendor.id
      );

      const quotes: PublicQuote[] = inq.quotes.map((q) => {
        const revealVendorContact =
          q.status === "ACCEPTED" &&
          (canManage || (currentVendor !== null && q.vendorId === currentVendor.id));

        return {
          id: q.id,
          inquiryId: q.inquiryId,
          vendorId: q.vendorId,
          price: q.price,
          currency: q.currency,
          transitDaysMin: q.transitDaysMin,
          transitDaysMax: q.transitDaysMax,
          validUntil: q.validUntil,
          serviceIncluded: q.serviceIncluded,
          customsIncluded: q.customsIncluded,
          insuranceIncluded: q.insuranceIncluded,
          notes: q.notes,
          status: q.status,
          isPriority: Boolean(q.isPriority),
          commissionPct: q.commissionPct ?? 0,
          counterPrice: q.counterPrice ?? null,
          counterNote: q.counterNote ?? null,
          negotiationStatus: q.negotiationStatus ?? "NONE",
          revisedAt: q.revisedAt ? q.revisedAt.toISOString() : null,
          createdAt: q.createdAt.toISOString(),
          vendor: {
            id: q.vendor.id,
            companyName: q.vendor.companyName,
            providerType: q.vendor.providerType,
            country: q.vendor.country,
            countryCode: q.vendor.countryCode,
            city: q.vendor.city,
            verified: q.vendor.verified,
            rating: q.vendor.rating,
            completedShipments: q.vendor.completedShipments,
          },
          vendorContact: revealVendorContact
            ? {
                email: q.vendor.contactEmail,
                phone: q.vendor.contactPhone,
                website: q.vendor.website,
              }
            : null,
        };
      });

      const messages: PublicMarketplaceMessage[] = inq.messages.map((m) => ({
        id: m.id,
        inquiryId: m.inquiryId,
        senderType: m.senderType === "CUSTOMER" ? "CUSTOMER" : "VENDOR",
        senderName: m.senderName,
        vendorId: m.vendorId,
        quoteId: m.quoteId ?? null,
        shipmentRef: m.shipmentRef ?? inq.trackingReference ?? null,
        message: m.message,
        attachments: parseAttachments(m.attachments),
        isRead: Boolean(m.isRead),
        readAt: m.readAt ? m.readAt.toISOString() : null,
        createdAt: m.createdAt.toISOString(),
      }));

      return {
        id: inq.id,
        referenceCode: inq.referenceCode,
        customerType: inq.customerType,
        customerSegment: inq.customerSegment ?? (inq.customerType === "B2C" ? "INDIVIDUAL_B2C" : "B2B_ENTERPRISE"),
        customerName: inq.customerName,
        companyName: inq.companyName,
        serviceMode: inq.serviceMode,
        cargoType: inq.cargoType,
        originCountry: inq.originCountry,
        originCity: inq.originCity,
        originPostalCode: inq.originPostalCode ?? null,
        destinationCountry: inq.destinationCountry,
        destinationCity: inq.destinationCity,
        destinationPostalCode: inq.destinationPostalCode ?? null,
        pickupRequired: inq.pickupRequired ?? true,
        deliveryRequired: inq.deliveryRequired ?? true,
        weightKg: inq.weightKg,
        lengthCm: inq.lengthCm ?? null,
        widthCm: inq.widthCm ?? null,
        heightCm: inq.heightCm ?? null,
        chargeableWeightKg: inq.chargeableWeightKg ?? null,
        volumeCbm: inq.volumeCbm,
        pieces: inq.pieces,
        incoterm: inq.incoterm,
        targetDate: inq.targetDate,
        preferredDeliveryTime: inq.preferredDeliveryTime ?? null,
        expiresAt: inq.expiresAt ?? null,
        visibility: inq.visibility ?? "PUBLIC",
        invitedVendorEmails: parseStringArray(inq.invitedVendorEmails),
        insuranceRequired: inq.insuranceRequired ?? false,
        customsRequired: inq.customsRequired ?? false,
        specialHandling: inq.specialHandling ?? null,
        attachments: parseAttachments(inq.attachments),
        budgetMax: inq.budgetMax,
        currency: inq.currency,
        notes: inq.notes,
        status: inq.status,
        isFeatured: Boolean(inq.isFeatured),
        awardedQuoteId: inq.awardedQuoteId,
        shipmentStage: inq.shipmentStage ?? (inq.status === "AWARDED" ? "AWARDED" : inq.status),
        trackingReference: inq.trackingReference ?? null,
        journeyEvents: parseJourneyEvents(inq.journeyEvents),
        viewCount: Math.max(Number(inq.viewCount ?? 0), quotes.length),
        createdAt: inq.createdAt.toISOString(),
        accountSource: inq.customerUserId ? "SAAS" : "GUEST",
        canManage,
        customerContact:
          canManage || isWinningVendor
            ? {
                email: inq.customerEmail,
                phone: inq.customerPhone,
              }
            : null,
        quotes,
        messages,
      };
    });

    const countrySet = new Set<string>();
    for (const v of vendors) {
      if (v.country) countrySet.add(v.country.toLowerCase());
    }
    for (const inq of inquiries) {
      if (inq.originCountry) countrySet.add(inq.originCountry.toLowerCase());
      if (inq.destinationCountry) countrySet.add(inq.destinationCountry.toLowerCase());
    }

    const [
      totalInquiriesCount,
      openInquiriesCount,
      pendingQuotationsCount,
      totalVendorsCount,
      verifiedVendorsCount,
      totalQuotesCount,
      activeShipmentsCount,
      completedShipmentsCount,
      distinctCustomers,
      acceptedQuotes,
      latestQuotesRaw,
    ] = await Promise.all([
      prisma.marketplaceInquiry.count({
        where: { emailVerified: true, status: { not: "DRAFT" } },
      }),
      prisma.marketplaceInquiry.count({
        where: { emailVerified: true, status: { in: ["OPEN", "QUOTED"] } },
      }),
      prisma.marketplaceInquiry.count({
        where: {
          emailVerified: true,
          status: "OPEN",
          quotes: { none: {} },
        },
      }),
      prisma.marketplaceVendor.count({ where: { isActive: true, emailVerified: true } }),
      prisma.marketplaceVendor.count({
        where: { isActive: true, emailVerified: true, verified: true },
      }),
      prisma.marketplaceQuote.count(),
      prisma.marketplaceInquiry.count({
        where: { emailVerified: true, status: "AWARDED" },
      }),
      prisma.marketplaceInquiry.count({
        where: { emailVerified: true, shipmentStage: "DELIVERED" },
      }),
      prisma.marketplaceInquiry.findMany({
        where: { emailVerified: true },
        distinct: ["customerEmail"],
        select: { customerEmail: true },
      }),
      prisma.marketplaceQuote.findMany({
        where: { status: "ACCEPTED" },
        select: { price: true, currency: true },
      }),
      prisma.marketplaceQuote.findMany({
        orderBy: { createdAt: "desc" },
        take: 6,
        include: {
          vendor: { select: { companyName: true } },
          inquiry: { select: { id: true, referenceCode: true } },
        },
      }),
    ]);

    const totalFreightValueUsd = Math.round(
      acceptedQuotes.reduce(
        (sum, q) => sum + convertCurrency(q.price, q.currency, "USD"),
        0
      )
    );
    const avgQuotesPerRfq =
      totalInquiriesCount > 0
        ? Number((totalQuotesCount / totalInquiriesCount).toFixed(1))
        : 0;

    // Build real DB-driven monthly trends (last 12 calendar months), mode distribution, and country breakdown
    const monthBuckets = new Map<string, { rfqs: number; awarded: number; quotes: number }>();
    const nowRef = new Date();
    for (let offset = 11; offset >= 0; offset--) {
      const d = new Date(nowRef.getFullYear(), nowRef.getMonth() - offset, 1);
      const key = d.toLocaleString("en-US", { month: "short", year: "2-digit" });
      monthBuckets.set(key, { rfqs: 0, awarded: 0, quotes: 0 });
    }
    const modeCounts = new Map<string, number>();
    const countryCounts = new Map<string, number>();

    for (const inq of inquiries) {
      const monthKey = new Date(inq.createdAt).toLocaleString("en-US", {
        month: "short",
        year: "2-digit",
      });
      const existing = monthBuckets.get(monthKey);
      if (existing) {
        existing.rfqs += 1;
        if (inq.status === "AWARDED") existing.awarded += 1;
        existing.quotes += inq.quotes.length;
      }

      modeCounts.set(inq.serviceMode, (modeCounts.get(inq.serviceMode) ?? 0) + 1);
      if (inq.originCountry) {
        countryCounts.set(inq.originCountry, (countryCounts.get(inq.originCountry) ?? 0) + 1);
      }
      if (inq.destinationCountry) {
        countryCounts.set(
          inq.destinationCountry,
          (countryCounts.get(inq.destinationCountry) ?? 0) + 1
        );
      }
    }

    const totalModeItems = Math.max(1, inquiries.length);
    const analytics: DashboardAnalytics = {
      monthlyTrends: Array.from(monthBuckets.entries()).map(([month, v]) => ({
        month,
        ...v,
      })),
      modeDistribution: Array.from(modeCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([mode, count]) => ({
          mode,
          label: getServiceModeLabel(mode),
          count,
          pct: Math.round((count / totalModeItems) * 100),
        })),
      countryBreakdown: Array.from(countryCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([country, count]) => ({ country, count })),
      topProviders: [...vendors]
        .sort(
          (a, b) =>
            b.completedShipments - a.completedShipments || b.rating - a.rating
        )
        .slice(0, 6)
        .map((v) => ({
          id: v.id,
          companyName: v.companyName,
          country: v.country,
          countryCode: v.countryCode,
          rating: v.rating,
          completedShipments: v.completedShipments,
          quoteCount: v.quoteCount ?? 0,
          verified: v.verified,
        })),
      recentActivities: inquiries.slice(0, 6).map((i) => ({
        id: i.id,
        referenceCode: i.referenceCode,
        route: `${i.originCity} → ${i.destinationCity}`,
        status: i.status,
        serviceMode: i.serviceMode,
        createdAt: i.createdAt,
      })),
      latestQuotes: latestQuotesRaw.map((q) => ({
        id: q.id,
        inquiryId: q.inquiry.id,
        referenceCode: q.inquiry.referenceCode,
        vendorName: q.vendor.companyName,
        price: q.price,
        currency: q.currency,
        status: q.status,
        createdAt: q.createdAt.toISOString(),
      })),
      recentAwards: inquiries
        .filter((i) => i.status === "AWARDED")
        .slice(0, 5)
        .map((i) => ({
          id: i.id,
          referenceCode: i.referenceCode,
          route: `${i.originCity} → ${i.destinationCity}`,
          shipmentStage: i.shipmentStage,
          createdAt: i.createdAt,
        })),
      pendingActions: inquiries
        .filter((i) => i.status === "QUOTED" || (i.status === "OPEN" && i.quotes.length > 0))
        .slice(0, 5)
        .map((i) => ({
          id: i.id,
          referenceCode: i.referenceCode,
          route: `${i.originCity} → ${i.destinationCity}`,
          quoteCount: i.quotes.length,
          status: i.status,
        })),
    };

    const planRows = await prisma.marketplacePlanConfig.findMany({
      orderBy: { monthlyPrice: "asc" },
    });
    const plans: MarketplacePlanTier[] = planRows.map((p) => ({
      id: p.id,
      tier: (p.tier as SubscriptionTier) || "FREE",
      name: p.name,
      tagline: p.tagline,
      monthlyPrice: p.monthlyPrice,
      annualPrice: p.annualPrice,
      currency: p.currency,
      monthlyRfqLimit: p.monthlyRfqLimit,
      maxEmployees: p.maxEmployees,
      payPerLeadPrice: p.payPerLeadPrice,
      featuredListingPrice: p.featuredListingPrice,
      featuredRfqPrice: p.featuredRfqPrice,
      commissionPct: p.commissionPct,
      featuredListingIncluded: p.featuredListingIncluded,
      priorityQuotation: p.priorityQuotation,
      analyticsAccess: p.analyticsAccess,
      apiAccess: p.apiAccess,
      automationAccess: p.automationAccess,
      premiumSupport: p.premiumSupport,
      features: parseStringArray(p.features),
      isActive: p.isActive,
    }));

    return {
      stats: {
        openInquiries: openInquiriesCount,
        totalInquiries: totalInquiriesCount,
        pendingQuotations: pendingQuotationsCount,
        totalVendors: totalVendorsCount,
        verifiedVendors: verifiedVendorsCount,
        activeCustomers: distinctCustomers.length,
        countriesCovered: countrySet.size,
        totalQuotes: totalQuotesCount,
        activeShipments: activeShipmentsCount,
        completedShipments: completedShipmentsCount,
        totalFreightValueUsd,
        avgQuotesPerRfq,
      },
      analytics,
      plans,
      inquiries: inquiries.filter(
        (inq) =>
          (inq.status !== "DRAFT" || inq.canManage) &&
          (inq.visibility !== "PRIVATE" || inq.canManage || currentVendor?.verified)
      ),
      vendors,
      currentVendor,
    };
  } catch (err) {
    console.error("Marketplace snapshot fallback:", err);
    return {
      stats: {
        openInquiries: 0,
        totalInquiries: 0,
        pendingQuotations: 0,
        totalVendors: 0,
        verifiedVendors: 0,
        activeCustomers: 0,
        countriesCovered: 0,
        totalQuotes: 0,
        activeShipments: 0,
        completedShipments: 0,
        totalFreightValueUsd: 0,
        avgQuotesPerRfq: 0,
      },
      inquiries: [],
      vendors: [],
      currentVendor: null,
    };
  }
}

export async function queryPaginatedVendors(opts: {
  page?: number;
  pageSize?: number;
  q?: string;
  providerType?: string;
  region?: string;
  country?: string;
}): Promise<PaginatedResult<PublicVendor>> {
  await ensureMarketplaceReady();
  const pageSize = Math.min(50, Math.max(1, opts.pageSize ?? 12));
  const requestedPage = Math.max(1, opts.page ?? 1);
  const q = (opts.q ?? "").trim();

  const where = {
    isActive: true,
    emailVerified: true,
    ...(opts.providerType && opts.providerType !== "ALL" ? { providerType: opts.providerType } : {}),
    ...(opts.country && opts.country !== "ALL" ? { country: opts.country } : {}),
    ...(q
      ? {
          OR: [
            { companyName: { contains: q } },
            { city: { contains: q } },
            { country: { contains: q } },
            { description: { contains: q } },
          ],
        }
      : {}),
  };

  const total = await prisma.marketplaceVendor.count({ where });
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(requestedPage, totalPages);

  const rows = await prisma.marketplaceVendor.findMany({
    where,
    orderBy: [{ verified: "desc" }, { rating: "desc" }, { completedShipments: "desc" }],
    skip: (page - 1) * pageSize,
    take: pageSize,
    include: { _count: { select: { quotes: true } } },
  });

  let items: PublicVendor[] = rows.map((v) => {
    const operatingCountries = parseStringArray(v.operatingCountries);
    return {
      id: v.id,
      organizationId: v.organizationId,
      accountSource: v.organizationId || v.userId ? "SAAS" : "GUEST",
      companyName: v.companyName,
      providerType: v.providerType,
      country: v.country,
      countryCode: v.countryCode,
      city: v.city,
      headquarters: v.headquarters || `${v.city ? `${v.city}, ` : ""}${v.country}`,
      operatingCountries: operatingCountries.length > 0 ? operatingCountries : [v.country],
      serviceModes: parseStringArray(v.serviceModes),
      regionsServed: parseStringArray(v.regionsServed),
      website: v.website,
      logoUrl: v.logoUrl ?? null,
      contactEmail: v.contactEmail,
      contactPhone: v.contactPhone ?? null,
      registrationNumber: v.registrationNumber ?? null,
      yearsInOperation: v.yearsInOperation ?? 5,
      responseRatePct: v.responseRatePct ?? 96,
      avgResponseHours: v.avgResponseHours ?? 2.5,
      serviceAvailability: v.serviceAvailability ?? "24/7 Global Desk",
      priceRangeTier: v.priceRangeTier ?? "MID_MARKET",
      typicalDeliveryDays: v.typicalDeliveryDays ?? "2-5 Days",
      reviews: parseVendorReviews(v.reviews),
      description: v.description,
      verified: v.verified,
      rating: v.rating,
      completedShipments: v.completedShipments,
      subscriptionTier: v.subscriptionTier ?? "FREE",
      billingCycle: v.billingCycle ?? "MONTHLY",
      isFeatured: Boolean(v.isFeatured),
      leadCredits: v.leadCredits ?? 0,
      quoteCount: v._count.quotes,
    };
  });

  if (opts.region && opts.region !== "ALL") {
    items = items.filter(
      (v) => v.regionsServed.includes(opts.region!) || v.regionsServed.includes("Global")
    );
  }

  return { items, total, page, pageSize, totalPages };
}
