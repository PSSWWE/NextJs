import crypto from "node:crypto";
import { prisma } from "@/lib/prisma";

const FREIGHTNET_SEED_KEY = "marketplace_freightnet_seed_v1";
const FREIGHTNET_12M_KEY = "marketplace_freightnet_12m_v1";

type CountryHub = {
  country: string;
  countryCode: string;
  dialCode: string;
  regPrefix: string;
  region: string;
  cities: { city: string; postal: string; gateway: string }[];
  currency: string;
};

const GLOBAL_HUBS: CountryHub[] = [
  {
    country: "Pakistan",
    countryCode: "PK",
    dialCode: "+92",
    regPrefix: "PSW-SECP",
    region: "South Asia",
    currency: "USD",
    cities: [
      { city: "Karachi", postal: "74200", gateway: "KPT & Port Qasim / JIAP" },
      { city: "Lahore", postal: "54000", gateway: "Allama Iqbal Intl / Lahore Dry Port" },
      { city: "Sialkot", postal: "51310", gateway: "Sialkot Intl Airport & Dry Port" },
      { city: "Faisalabad", postal: "38000", gateway: "Faisalabad Dry Port / M-3 Hub" },
      { city: "Islamabad", postal: "44000", gateway: "Islamabad Intl Cargo Terminal" },
      { city: "Rawalpindi", postal: "46000", gateway: "Rawalpindi Logistics Corridor" },
      { city: "Multan", postal: "60000", gateway: "Multan Intl Air Cargo" },
      { city: "Gujranwala", postal: "52250", gateway: "GT Road Industrial Hub" },
      { city: "Peshawar", postal: "25000", gateway: "Torkham & Peshawar Air Cargo" },
    ],
  },
  {
    country: "United Arab Emirates",
    countryCode: "AE",
    dialCode: "+971",
    regPrefix: "AE-JAFZA",
    region: "Middle East & GCC",
    currency: "USD",
    cities: [
      { city: "Dubai", postal: "00000", gateway: "Jebel Ali Port & DXB Cargo Village" },
      { city: "Abu Dhabi", postal: "00000", gateway: "Khalifa Port & AUH Freight" },
      { city: "Sharjah", postal: "00000", gateway: "Port Khalid & SHJ Air Hub" },
    ],
  },
  {
    country: "United Kingdom",
    countryCode: "GB",
    dialCode: "+44",
    regPrefix: "UK-EORI",
    region: "Europe",
    currency: "GBP",
    cities: [
      { city: "London", postal: "EC1A 1BB", gateway: "LHR Heathrow & London Gateway" },
      { city: "Manchester", postal: "M1 1AE", gateway: "MAN Cargo & Trafford Park" },
      { city: "Birmingham", postal: "B1 1AA", gateway: "BHX Midlands Freight Hub" },
      { city: "Felixstowe", postal: "IP11 3SY", gateway: "Port of Felixstowe Terminal" },
    ],
  },
  {
    country: "United States",
    countryCode: "US",
    dialCode: "+1",
    regPrefix: "US-FMC",
    region: "North America",
    currency: "USD",
    cities: [
      { city: "Newark", postal: "07102", gateway: "Port Newark & EWR Air Cargo" },
      { city: "Los Angeles", postal: "90012", gateway: "POLA / Long Beach & LAX" },
      { city: "Houston", postal: "77002", gateway: "Port of Houston & IAH" },
      { city: "Chicago", postal: "60601", gateway: "ORD Air Hub & Midwest Rail" },
      { city: "Savannah", postal: "31401", gateway: "Garden City Container Terminal" },
    ],
  },
  {
    country: "Germany",
    countryCode: "DE",
    dialCode: "+49",
    regPrefix: "DE-HRB",
    region: "Europe",
    currency: "EUR",
    cities: [
      { city: "Hamburg", postal: "20457", gateway: "Port of Hamburg Eurogate" },
      { city: "Frankfurt", postal: "60311", gateway: "FRA CargoCity South" },
      { city: "Munich", postal: "80331", gateway: "MUC Bavaria Air & Road Hub" },
      { city: "Duisburg", postal: "47051", gateway: "Duisport Intermodal Rail" },
    ],
  },
  {
    country: "China",
    countryCode: "CN",
    dialCode: "+86",
    regPrefix: "CN-MOC",
    region: "Asia-Pacific",
    currency: "USD",
    cities: [
      { city: "Shenzhen", postal: "518000", gateway: "Yantian & Shekou Terminals" },
      { city: "Shanghai", postal: "200000", gateway: "Yangshan Port & PVG Cargo" },
      { city: "Ningbo", postal: "315000", gateway: "Ningbo-Zhoushan Deepwater" },
      { city: "Guangzhou", postal: "510000", gateway: "Nansha Port & CAN Hub" },
    ],
  },
  {
    country: "Netherlands",
    countryCode: "NL",
    dialCode: "+31",
    regPrefix: "NL-KVK",
    region: "Europe",
    currency: "EUR",
    cities: [
      { city: "Rotterdam", postal: "3011 AA", gateway: "Maasvlakte II Container Hub" },
      { city: "Amsterdam", postal: "1012 JS", gateway: "AMS Schiphol Smart Cargo" },
    ],
  },
  {
    country: "Singapore",
    countryCode: "SG",
    dialCode: "+65",
    regPrefix: "SG-UEN",
    region: "Asia-Pacific",
    currency: "USD",
    cities: [{ city: "Singapore", postal: "018956", gateway: "PSA Tuas & Changi Airfreight" }],
  },
  {
    country: "Saudi Arabia",
    countryCode: "SA",
    dialCode: "+966",
    regPrefix: "SA-CR",
    region: "Middle East & GCC",
    currency: "USD",
    cities: [
      { city: "Jeddah", postal: "21442", gateway: "Jeddah Islamic Port & JED" },
      { city: "Riyadh", postal: "11564", gateway: "Riyadh Dry Port & RUH" },
      { city: "Dammam", postal: "31411", gateway: "King Abdulaziz Port" },
    ],
  },
  {
    country: "Turkey",
    countryCode: "TR",
    dialCode: "+90",
    regPrefix: "TR-MERSIS",
    region: "Europe",
    currency: "EUR",
    cities: [
      { city: "Istanbul", postal: "34000", gateway: "Ambarli Port & IST Cargo" },
      { city: "Izmir", postal: "35210", gateway: "Alsancak Aegean Port" },
    ],
  },
  {
    country: "Canada",
    countryCode: "CA",
    dialCode: "+1",
    regPrefix: "CA-BN",
    region: "North America",
    currency: "USD",
    cities: [
      { city: "Toronto", postal: "M5V 2T6", gateway: "YYZ Pearson & CN Intermodal" },
      { city: "Vancouver", postal: "V6B 1A1", gateway: "Port of Vancouver Deltaport" },
    ],
  },
  {
    country: "Australia",
    countryCode: "AU",
    dialCode: "+61",
    regPrefix: "AU-ABN",
    region: "Asia-Pacific",
    currency: "USD",
    cities: [
      { city: "Sydney", postal: "2000", gateway: "Port Botany & SYD Cargo" },
      { city: "Melbourne", postal: "3000", gateway: "Port of Melbourne & MEL" },
    ],
  },
  {
    country: "Malaysia",
    countryCode: "MY",
    dialCode: "+60",
    regPrefix: "MY-SSM",
    region: "Asia-Pacific",
    currency: "USD",
    cities: [{ city: "Port Klang", postal: "42000", gateway: "Westports & KLIA Cargo" }],
  },
  {
    country: "Belgium",
    countryCode: "BE",
    dialCode: "+32",
    regPrefix: "BE-KBO",
    region: "Europe",
    currency: "EUR",
    cities: [{ city: "Antwerp", postal: "2000", gateway: "Port of Antwerp-Bruges" }],
  },
  {
    country: "France",
    countryCode: "FR",
    dialCode: "+33",
    regPrefix: "FR-SIRET",
    region: "Europe",
    currency: "EUR",
    cities: [
      { city: "Paris", postal: "75001", gateway: "CDG Roissy Air Cargo" },
      { city: "Marseille", postal: "13002", gateway: "Fos-sur-Mer Container Port" },
    ],
  },
  {
    country: "Italy",
    countryCode: "IT",
    dialCode: "+39",
    regPrefix: "IT-REA",
    region: "Europe",
    currency: "EUR",
    cities: [
      { city: "Milan", postal: "20121", gateway: "MXP Malpensa & Interporto" },
      { city: "Genoa", postal: "16121", gateway: "Port of Genoa PSA" },
    ],
  },
  {
    country: "Spain",
    countryCode: "ES",
    dialCode: "+34",
    regPrefix: "ES-CIF",
    region: "Europe",
    currency: "EUR",
    cities: [
      { city: "Barcelona", postal: "08001", gateway: "Port de Barcelona & BCN" },
      { city: "Valencia", postal: "46001", gateway: "Valencia Container Terminal" },
    ],
  },
  {
    country: "Qatar",
    countryCode: "QA",
    dialCode: "+974",
    regPrefix: "QA-CR",
    region: "Middle East & GCC",
    currency: "USD",
    cities: [{ city: "Doha", postal: "00000", gateway: "Hamad Port & DOH Cargo" }],
  },
  {
    country: "South Korea",
    countryCode: "KR",
    dialCode: "+82",
    regPrefix: "KR-BRN",
    region: "Asia-Pacific",
    currency: "USD",
    cities: [
      { city: "Busan", postal: "48926", gateway: "Busan New Port Terminal" },
      { city: "Seoul", postal: "04524", gateway: "ICN Incheon Airfreight" },
    ],
  },
  {
    country: "Japan",
    countryCode: "JP",
    dialCode: "+81",
    regPrefix: "JP-CN",
    region: "Asia-Pacific",
    currency: "USD",
    cities: [
      { city: "Tokyo", postal: "100-0001", gateway: "Port of Tokyo & NRT Cargo" },
      { city: "Osaka", postal: "530-0001", gateway: "KIX Kansai & Kobe Port" },
    ],
  },
  {
    country: "Brazil",
    countryCode: "BR",
    dialCode: "+55",
    regPrefix: "BR-CNPJ",
    region: "Latin America",
    currency: "USD",
    cities: [{ city: "Santos", postal: "11013-000", gateway: "Port of Santos & GRU" }],
  },
  {
    country: "South Africa",
    countryCode: "ZA",
    dialCode: "+27",
    regPrefix: "ZA-CIPC",
    region: "Africa",
    currency: "USD",
    cities: [
      { city: "Durban", postal: "4001", gateway: "Durban Container Terminal" },
      { city: "Johannesburg", postal: "2000", gateway: "JNB OR Tambo Cargo" },
    ],
  },
  {
    country: "Egypt",
    countryCode: "EG",
    dialCode: "+20",
    regPrefix: "EG-CR",
    region: "Africa",
    currency: "USD",
    cities: [{ city: "Alexandria", postal: "21500", gateway: "Alexandria & Sokhna Ports" }],
  },
];

const NAME_PREFIXES = [
  "Meridian", "Apex", "Vanguard", "Horizon", "Atlas", "Beacon", "Pinnacle", "Summit",
  "Pacific", "Atlantic", "Continental", "Sterling", "Crown", "Emerald", "Orient", "Crescent",
  "Falcon", "Eagle", "Titan", "Pioneer", "United", "Global", "TransWorld", "InterLink",
  "EuroPort", "SeaBridge", "AirWave", "SkyLine", "SilkRoute", "TradeWind", "NorthStar",
  "SouthPort", "BlueWave", "PrimeGate", "SwiftLine", "AnchorPoint", "HarborLink", "CargoNet",
  "FreightLine", "PortMaster", "Vector", "Velocity", "Nexus", "BridgeWay", "CrossBorder",
  "OmniFreight", "Zenith", "Alpha", "Magnum", "Indus", "Delta", "Vertex", "Polaris",
];

const NAME_DESCRIPTORS = [
  "Freight Systems", "Maritime & Air", "Cargo Services", "Global Logistics",
  "Shipping & Forwarding", "Container Lines", "Express & Customs", "Supply Chain",
  "Air & Ocean", "Port Logistics", "NVOCC & Brokerage", "International Cargo",
  "Intermodal Solutions", "Trade Forwarding", "3PL & Fulfilment", "Transport Group",
];

const LEGAL_SUFFIXES: Record<string, string> = {
  PK: "(Pvt) Ltd",
  AE: "LLC",
  GB: "Ltd",
  US: "Inc.",
  DE: "GmbH",
  CN: "Co., Ltd",
  NL: "B.V.",
  SG: "Pte Ltd",
  SA: "Est.",
  TR: "A.S.",
  CA: "Corp.",
  AU: "Pty Ltd",
  MY: "Sdn Bhd",
  BE: "NV",
  FR: "SAS",
  IT: "S.r.l.",
  ES: "S.L.",
  QA: "W.L.L.",
  KR: "Co., Ltd",
  JP: "K.K.",
  BR: "Ltda",
  ZA: "(Pty) Ltd",
  EG: "S.A.E.",
};

const PROVIDER_TYPES_POOL = [
  {
    type: "FREIGHT_FORWARDER",
    modes: ["AIR_FREIGHT", "SEA_FCL", "SEA_LCL", "CUSTOMS_CLEARANCE"],
    delivery: "3-18 Days",
  },
  {
    type: "COURIER",
    modes: ["COURIER_PARCEL", "AIR_FREIGHT", "DOOR_TO_DOOR", "ECOMMERCE_FULFILMENT"],
    delivery: "2-5 Days",
  },
  {
    type: "LOGISTICS_3PL",
    modes: ["WAREHOUSING", "ECOMMERCE_FULFILMENT", "DOOR_TO_DOOR", "ROAD_FREIGHT"],
    delivery: "3-7 Days",
  },
  {
    type: "SHIPPING_LINE",
    modes: ["SEA_FCL", "SEA_LCL", "RAIL_FREIGHT"],
    delivery: "14-28 Days",
  },
  {
    type: "CARGO_AGENT",
    modes: ["AIR_FREIGHT", "ROAD_FREIGHT", "CUSTOMS_CLEARANCE", "COURIER_PARCEL"],
    delivery: "2-6 Days",
  },
  {
    type: "CUSTOMS_BROKER",
    modes: ["CUSTOMS_CLEARANCE", "AIR_FREIGHT", "SEA_FCL", "SEA_LCL"],
    delivery: "1-3 Days Clearance",
  },
];

const CARGO_TYPES = [
  "Textiles & Apparel",
  "Commercial Electronics",
  "Healthcare & Pharma",
  "Industrial Machinery",
  "Automotive & Spare Parts",
  "Food & Perishables",
  "Retail & E-Commerce",
  "Household & Personal Effects",
  "Documents & Express Parcels",
  "Chemicals & Hazmat",
];

const INCOTERMS = ["DDP", "DAP", "FOB", "CIF", "EXW", "FCA"];

const PK_SHIPPER_NAMES = [
  "Ahmed Raza", "Muhammad Bilal", "Fatima Noor", "Usman Farooq", "Hina Khalid",
  "Zeeshan Malik", "Tariq Mahmood", "Saad Qureshi", "Amna Sheikh", "Hamza Butt",
  "Fawad Chaudry", "Sanaullah Khan", "Nadia Hussain", "Imran Siddiqui", "Hassan Javed",
  "Kiran Aslam", "Waqas Ali", "Maryam Tariq", "Salman Baig", "Zohaib Akhtar",
];

const GLOBAL_SHIPPER_NAMES = [
  "Marcus Weber", "Elena Rossi", "David Chen", "Sophia Lindqvist", "James Carter",
  "Aisha Al-Harbi", "Lucas Moreau", "Hiroshi Sato", "Priya Nair", "Carlos Mendoza",
  "Hannah Schmidt", "Liam O'Connor", "Yusuf Demir", "Chloe Martin", "Daniel Kim",
  "Mateo Silva", "Rachel Green", "Nadia Mansour", "Kofi Mensah", "Eva Kowalski",
];

const COMPANY_SUFFIXES = [
  "Exports", "Industries", "Trading Co.", "Supply Group", "Manufacturing",
  "Enterprises", "Distribution", "Global Retail", "Holdings", "Apparel",
];

function slugify(input: string): string {
  return input.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function genToken(): string {
  return crypto.randomBytes(16).toString("hex");
}

function daysFromNow(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

/**
 * Idempotently seeds 230 realistic Freightnet-style global logistics vendors
 * and 240 realistic shipping inquiries (60% Pakistan / 40% International)
 * with multi-month timestamps and competitive quotes so the Overview Dashboard,
 * RFQ Board, and Global Provider Directory reflect a full-scale marketplace.
 */
async function ensureFreightnet12MonthSpread(): Promise<void> {
  const spreadMarker = await prisma.appSetting.findUnique({
    where: { key: FREIGHTNET_12M_KEY },
  });
  if (spreadMarker?.value === "1") return;

  const fnRows = await prisma.marketplaceInquiry.findMany({
    where: { referenceCode: { startsWith: "RFQ-FN-" } },
    orderBy: { id: "asc" },
    select: { id: true },
  });

  if (fnRows.length > 0) {
    const now = new Date();
    const chunkSize = 25;
    for (let start = 0; start < fnRows.length; start += chunkSize) {
      const slice = fnRows.slice(start, start + chunkSize);
      await Promise.all(
        slice.map((row, offset) => {
          const i = start + offset;
          const d = new Date(now);
          d.setDate(d.getDate() - ((i * 3) % 360));
          return prisma.marketplaceInquiry.update({
            where: { id: row.id },
            data: { createdAt: d },
          });
        })
      );
    }
  }

  await prisma.appSetting.upsert({
    where: { key: FREIGHTNET_12M_KEY },
    update: { value: "1" },
    create: { key: FREIGHTNET_12M_KEY, value: "1" },
  });
}

export async function ensureFreightnetSeedData(): Promise<{
  seeded: boolean;
  vendorsAdded: number;
  inquiriesAdded: number;
  quotesAdded: number;
}> {
  const marker = await prisma.appSetting.findUnique({
    where: { key: FREIGHTNET_SEED_KEY },
  });
  if (marker?.value === "1") {
    await ensureFreightnet12MonthSpread();
    return { seeded: false, vendorsAdded: 0, inquiriesAdded: 0, quotesAdded: 0 };
  }

  // 1. Build 230 unique Freightnet-style vendor profiles
  const existingVendors = await prisma.marketplaceVendor.findMany({
    select: { companyName: true },
  });
  const usedNames = new Set(existingVendors.map((v) => v.companyName.toLowerCase()));

  const vendorsToCreate = [];
  const totalTargetVendors = 230;
  let attempt = 0;

  while (vendorsToCreate.length < totalTargetVendors && attempt < 1500) {
    const idx = attempt++;
    const hub = GLOBAL_HUBS[idx % GLOBAL_HUBS.length];
    const cityObj = hub.cities[Math.floor(idx / GLOBAL_HUBS.length) % hub.cities.length];
    const prefix = NAME_PREFIXES[(idx * 7 + Math.floor(idx / 11)) % NAME_PREFIXES.length];
    const desc = NAME_DESCRIPTORS[(idx * 3 + Math.floor(idx / 7)) % NAME_DESCRIPTORS.length];
    const suffix = LEGAL_SUFFIXES[hub.countryCode] ?? "Ltd";
    const companyName = `${prefix} ${cityObj.city} ${desc} ${suffix}`;

    if (usedNames.has(companyName.toLowerCase())) continue;
    usedNames.add(companyName.toLowerCase());

    const pt = PROVIDER_TYPES_POOL[idx % PROVIDER_TYPES_POOL.length];
    const tier = idx % 5 === 0 ? "PREMIUM" : idx % 3 === 0 ? "BUDGET" : "MID_MARKET";
    const verified = idx % 5 !== 4; // ~80% verified
    const rating = Number((4.5 + ((idx % 6) * 0.08)).toFixed(1));
    const completedShipments = 140 + ((idx * 97) % 4800);
    const yearsInOperation = 3 + ((idx * 5) % 42);
    const responseRatePct = 91 + (idx % 9);
    const avgResponseHours = Number((1.1 + ((idx % 14) * 0.25)).toFixed(1));

    const slug = slugify(`${prefix}-${cityObj.city}-${idx}`);
    const phoneDigits = String(1000000 + ((idx * 7919) % 8999999));
    const secondaryRegion = GLOBAL_HUBS[(idx + 4) % GLOBAL_HUBS.length].region;
    const regionsServed = Array.from(new Set([hub.region, secondaryRegion, "Global"]));
    const operatingCountries = Array.from(
      new Set([
        hub.country,
        GLOBAL_HUBS[(idx + 1) % GLOBAL_HUBS.length].country,
        GLOBAL_HUBS[(idx + 3) % GLOBAL_HUBS.length].country,
        "Pakistan",
      ])
    );

    vendorsToCreate.push({
      companyName,
      providerType: pt.type,
      country: hub.country,
      countryCode: hub.countryCode,
      city: cityObj.city,
      serviceModes: pt.modes,
      regionsServed,
      contactEmail: `fn-${slug}@demo.psswwe.com`,
      contactPhone: `${hub.dialCode} ${phoneDigits.slice(0, 3)} ${phoneDigits.slice(3)}`,
      website: `https://freightnet-partner-${slug.slice(0, 22)}.example.com`,
      headquarters: `${cityObj.gateway}, ${cityObj.city}`,
      operatingCountries,
      registrationNumber: `${hub.regPrefix}-${10200 + idx}`,
      yearsInOperation,
      responseRatePct,
      avgResponseHours,
      serviceAvailability: idx % 3 === 0 ? "24/7 Control Tower" : "Mon-Sat Global Desk",
      priceRangeTier: tier,
      typicalDeliveryDays: pt.delivery,
      description: `Freightnet-listed ${pt.type.toLowerCase().replace(/_/g, " ")} operating out of ${cityObj.gateway} (${cityObj.city}, ${hub.country}). Specializes in ${pt.modes.join(", ").replace(/_/g, " ")} across ${regionsServed.join(", ")}.`,
      verified,
      emailVerified: true,
      rating: Math.min(5.0, rating),
      completedShipments,
      isActive: true,
      isFeatured: idx < 12,
    });
  }

  let vendorsAdded = 0;
  if (vendorsToCreate.length > 0) {
    const res = await prisma.marketplaceVendor.createMany({
      data: vendorsToCreate,
      skipDuplicates: true,
    });
    vendorsAdded = res.count;
  }

  // 2. Build 240 realistic Freightnet-style inquiries (60% Pakistan = 144, 40% Global = 96)
  const pkHub = GLOBAL_HUBS[0]; // Pakistan
  const intlHubs = GLOBAL_HUBS.slice(1);
  const allModes = [
    "AIR_FREIGHT",
    "SEA_FCL",
    "SEA_LCL",
    "COURIER_PARCEL",
    "ROAD_FREIGHT",
    "RAIL_FREIGHT",
    "CUSTOMS_CLEARANCE",
    "WAREHOUSING",
    "DOOR_TO_DOOR",
    "ECOMMERCE_FULFILMENT",
  ];

  const totalTargetInquiries = 240;
  const pkTarget = 144; // 60%
  const inquiriesToCreate = [];

  for (let i = 0; i < totalTargetInquiries; i++) {
    const isPk = i < pkTarget;
    const originHub = isPk ? pkHub : intlHubs[i % intlHubs.length];
    const originCity = originHub.cities[i % originHub.cities.length];

    const destHub = isPk
      ? intlHubs[(i * 3) % intlHubs.length]
      : i % 5 === 0
        ? pkHub
        : intlHubs[(i + 5) % intlHubs.length];
    const destCity = destHub.cities[(i * 2) % destHub.cities.length];

    const serviceMode = allModes[i % allModes.length];
    const cargoType = CARGO_TYPES[(i * 3) % CARGO_TYPES.length];
    const incoterm = INCOTERMS[i % INCOTERMS.length];
    const isB2C = i % 7 === 0;
    const shipperName = isPk
      ? PK_SHIPPER_NAMES[i % PK_SHIPPER_NAMES.length]
      : GLOBAL_SHIPPER_NAMES[i % GLOBAL_SHIPPER_NAMES.length];
    const companyName = isB2C
      ? null
      : `${originCity.city} ${COMPANY_SUFFIXES[i % COMPANY_SUFFIXES.length]}`;

    const isSea = serviceMode === "SEA_FCL" || serviceMode === "SEA_LCL";
    const isCourier = serviceMode === "COURIER_PARCEL";
    const weightKg = isSea
      ? 2400 + ((i * 571) % 18000)
      : isCourier
        ? Number((2.5 + ((i * 7) % 45)).toFixed(1))
        : 180 + ((i * 89) % 2400);
    const volumeCbm = isSea
      ? Number((4 + ((i * 3) % 52)).toFixed(1))
      : Number((Math.max(0.2, weightKg / 220)).toFixed(2));
    const pieces = isCourier ? 1 + (i % 5) : 4 + ((i * 3) % 120);
    const budgetMax = isSea
      ? 1800 + ((i * 211) % 4500)
      : isCourier
        ? 140 + ((i * 37) % 580)
        : 650 + ((i * 173) % 3200);

    const status = i % 5 === 0 ? "AWARDED" : i % 3 === 0 ? "QUOTED" : "OPEN";
    const shipmentStage = status === "AWARDED" && i % 10 !== 0 ? "DELIVERED" : status;

    const createdAt = new Date();
    createdAt.setDate(createdAt.getDate() - ((i * 3) % 360));

    inquiriesToCreate.push({
      referenceCode: `RFQ-FN-${1001 + i}`,
      customerType: isB2C ? "B2C" : "B2B",
      customerSegment: isB2C
        ? "INDIVIDUAL_B2C"
        : isPk
          ? i % 2 === 0
            ? "EXPORTER"
            : "B2B_ENTERPRISE"
          : i % 2 === 0
            ? "IMPORTER"
            : "ECOMMERCE",
      customerName: shipperName,
      companyName,
      customerEmail: `fn-rfq-${1001 + i}@demo.psswwe.com`,
      customerPhone: `${originHub.dialCode} 300 ${String(1000000 + i).slice(0, 7)}`,
      accessToken: genToken(),
      serviceMode,
      cargoType,
      originCountry: originHub.country,
      originCity: originCity.city,
      originPostalCode: originCity.postal,
      destinationCountry: destHub.country,
      destinationCity: destCity.city,
      destinationPostalCode: destCity.postal,
      pickupRequired: true,
      deliveryRequired: true,
      weightKg,
      volumeCbm,
      pieces,
      incoterm,
      targetDate: daysFromNow(3 + (i % 14)),
      expiresAt: daysFromNow(25),
      visibility: "PUBLIC",
      budgetMax,
      currency: "USD",
      notes: `${pieces} pkgs (${weightKg} kg / ${volumeCbm} CBM) of ${cargoType} from ${originCity.city} (${originCity.gateway}) to ${destCity.city}, ${destHub.country}. Terms: ${incoterm}.`,
      status,
      shipmentStage,
      emailVerified: true,
      createdAt,
    });
  }

  const inqRes = await prisma.marketplaceInquiry.createMany({
    data: inquiriesToCreate,
    skipDuplicates: true,
  });

  // 3. Batch-insert quotes for QUOTED & AWARDED Freightnet inquiries
  const [fnInquiries, activeVendors] = await Promise.all([
    prisma.marketplaceInquiry.findMany({
      where: {
        referenceCode: { startsWith: "RFQ-FN-" },
        status: { in: ["QUOTED", "AWARDED"] },
      },
      select: { id: true, referenceCode: true, status: true, budgetMax: true, serviceMode: true },
    }),
    prisma.marketplaceVendor.findMany({
      where: { isActive: true, emailVerified: true },
      select: { id: true },
      take: 120,
    }),
  ]);

  let quotesAdded = 0;
  if (fnInquiries.length > 0 && activeVendors.length > 0) {
    const quotesToCreate = [];
    for (let idx = 0; idx < fnInquiries.length; idx++) {
      const inq = fnInquiries[idx];
      const v1 = activeVendors[idx % activeVendors.length];
      const v2 = activeVendors[(idx + 7) % activeVendors.length];
      const base = inq.budgetMax ?? 1200;
      const isSea = inq.serviceMode === "SEA_FCL" || inq.serviceMode === "SEA_LCL";

      quotesToCreate.push({
        inquiryId: inq.id,
        vendorId: v1.id,
        price: Math.round(base * 0.87),
        currency: "USD",
        transitDaysMin: isSea ? 14 : 3,
        transitDaysMax: isSea ? 22 : 5,
        validUntil: daysFromNow(14),
        serviceIncluded: "Door-to-Door + Export/Import Customs",
        customsIncluded: true,
        insuranceIncluded: true,
        notes: "Confirmed Freightnet partner space allocation with milestone tracking.",
        status: inq.status === "AWARDED" ? "ACCEPTED" : "PENDING",
      });

      if (v2.id !== v1.id) {
        quotesToCreate.push({
          inquiryId: inq.id,
          vendorId: v2.id,
          price: Math.round(base * 0.94),
          currency: "USD",
          transitDaysMin: isSea ? 12 : 2,
          transitDaysMax: isSea ? 19 : 4,
          validUntil: daysFromNow(14),
          serviceIncluded: "Priority Uplift & Brokerage",
          customsIncluded: true,
          insuranceIncluded: false,
          notes: "Direct carrier routing with priority customs release.",
          status: inq.status === "AWARDED" ? "REJECTED" : "PENDING",
        });
      }
    }

    const qRes = await prisma.marketplaceQuote.createMany({
      data: quotesToCreate,
      skipDuplicates: true,
    });
    quotesAdded = qRes.count;

    // Link awardedQuoteId on AWARDED inquiries
    const awardedQuotes = await prisma.marketplaceQuote.findMany({
      where: {
        status: "ACCEPTED",
        inquiry: { referenceCode: { startsWith: "RFQ-FN-" }, awardedQuoteId: null },
      },
      select: { id: true, inquiryId: true },
    });

    for (const aq of awardedQuotes) {
      await prisma.marketplaceInquiry.update({
        where: { id: aq.inquiryId },
        data: { awardedQuoteId: aq.id },
      });
    }
  }

  await prisma.appSetting.upsert({
    where: { key: FREIGHTNET_SEED_KEY },
    update: { value: "1" },
    create: { key: FREIGHTNET_SEED_KEY, value: "1" },
  });

  return {
    seeded: true,
    vendorsAdded,
    inquiriesAdded: inqRes.count,
    quotesAdded,
  };
}
