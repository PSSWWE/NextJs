import crypto from "node:crypto";
import { prisma } from "@/lib/prisma";

const BOT_ENABLED_KEY = "marketplace_bot_enabled";
const BOT_LAST_RUN_KEY = "marketplace_bot_last_run";
const BOT_TOTAL_CREATED_KEY = "marketplace_bot_total_created";
const ORIGINAL_SEED_KEY = "marketplace_original_seed_v1";
const ORIGINAL_CONTACTS_SYNC_KEY = "marketplace_original_contacts_v1";

function genRefCode(): string {
  const year = new Date().getFullYear();
  const suffix = crypto.randomInt(1000, 9999);
  return `RFQ-${year}-${suffix}`;
}

function genToken(): string {
  return crypto.randomBytes(16).toString("hex");
}

function futureDate(daysAhead: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return d.toISOString().slice(0, 10);
}

export const ORIGINAL_VENDORS = [
  // Pakistan Original Logistics Providers
  {
    companyName: "TCS Express & Logistics",
    providerType: "COURIER",
    country: "Pakistan",
    countryCode: "PK",
    city: "Karachi",
    serviceModes: ["COURIER_PARCEL", "AIR_FREIGHT", "DOOR_TO_DOOR", "ECOMMERCE_FULFILMENT"],
    regionsServed: ["South Asia", "Middle East & GCC", "Europe", "North America", "Global"],
    contactEmail: "customercare@tcs.com.pk",
    contactPhone: "+92 21 111 123 456",
    website: "https://tcsexpress.com",
    headquarters: "Jinnah International Airport Cargo Complex, Karachi",
    operatingCountries: ["Pakistan", "UAE", "United Kingdom", "United States", "Saudi Arabia"],
    registrationNumber: "SECP-PK-00101",
    yearsInOperation: 41,
    responseRatePct: 98,
    avgResponseHours: 1.5,
    serviceAvailability: "24/7 Global Desk",
    priceRangeTier: "MID_MARKET",
    typicalDeliveryDays: "2-4 Days",
    description:
      "Pakistan's flagship express courier and international air freight carrier with nationwide pickup hubs and direct UK, UAE, US, and GCC customs-cleared lanes.",
    verified: true,
    rating: 4.9,
    completedShipments: 4250,
  },
  {
    companyName: "Leopards Courier Services",
    providerType: "COURIER",
    country: "Pakistan",
    countryCode: "PK",
    city: "Karachi",
    serviceModes: ["COURIER_PARCEL", "ROAD_FREIGHT", "WAREHOUSING", "ECOMMERCE_FULFILMENT"],
    regionsServed: ["South Asia", "Middle East & GCC", "Europe"],
    contactEmail: "customerservice@leopardscourier.com",
    contactPhone: "+92 345 5367273",
    website: "https://leopardscourier.com",
    headquarters: "Shahrah-e-Faisal Logistics Hub, Karachi",
    operatingCountries: ["Pakistan", "UAE", "United Kingdom", "Saudi Arabia"],
    registrationNumber: "SECP-PK-00102",
    yearsInOperation: 40,
    responseRatePct: 96,
    avgResponseHours: 2.0,
    serviceAvailability: "Mon-Sat 24h Operations",
    priceRangeTier: "BUDGET",
    typicalDeliveryDays: "2-5 Days",
    description:
      "Over 1,500 domestic and export touchpoints across Pakistan offering COD e-commerce fulfilment, overland trucking, and international express parcel delivery.",
    verified: true,
    rating: 4.8,
    completedShipments: 3680,
  },
  {
    companyName: "M&P Express Logistics",
    providerType: "LOGISTICS_3PL",
    country: "Pakistan",
    countryCode: "PK",
    city: "Karachi",
    serviceModes: ["COURIER_PARCEL", "ROAD_FREIGHT", "WAREHOUSING", "DOOR_TO_DOOR"],
    regionsServed: ["South Asia", "Middle East & GCC", "Asia-Pacific"],
    contactEmail: "contact@mulphilog.com",
    contactPhone: "+92 21 111 202 202",
    website: "https://mulphilog.com",
    headquarters: "Korangi Industrial Area, Karachi",
    operatingCountries: ["Pakistan", "UAE", "China", "Malaysia"],
    registrationNumber: "SECP-PK-00103",
    yearsInOperation: 38,
    responseRatePct: 95,
    avgResponseHours: 2.2,
    serviceAvailability: "24/7 Dispatch",
    priceRangeTier: "MID_MARKET",
    typicalDeliveryDays: "3-5 Days",
    description:
      "Integrated 3PL warehousing, cold-chain distribution, and international express logistics connecting Karachi, Lahore, and Islamabad with GCC & APAC hubs.",
    verified: true,
    rating: 4.7,
    completedShipments: 2940,
  },
  {
    companyName: "Trax Logistics Pakistan",
    providerType: "COURIER",
    country: "Pakistan",
    countryCode: "PK",
    city: "Lahore",
    serviceModes: ["COURIER_PARCEL", "ECOMMERCE_FULFILMENT", "DOOR_TO_DOOR"],
    regionsServed: ["South Asia", "Middle East & GCC", "Europe"],
    contactEmail: "info@slgtrax.com",
    contactPhone: "+92 21 111 118 729",
    website: "https://trax.pk",
    headquarters: "Gulberg Tech & Logistics Hub, Lahore",
    operatingCountries: ["Pakistan", "UAE", "United Kingdom"],
    registrationNumber: "SECP-PK-00104",
    yearsInOperation: 9,
    responseRatePct: 94,
    avgResponseHours: 1.8,
    serviceAvailability: "Mon-Sat 9am-10pm PKT",
    priceRangeTier: "BUDGET",
    typicalDeliveryDays: "3-6 Days",
    description:
      "Tech-enabled parcel delivery and cross-border D2C e-commerce fulfilment from Lahore, Sialkot, and Faisalabad to global retail destinations.",
    verified: true,
    rating: 4.7,
    completedShipments: 1850,
  },
  {
    companyName: "PakShaheen Freight & Customs",
    providerType: "FREIGHT_FORWARDER",
    country: "Pakistan",
    countryCode: "PK",
    city: "Karachi",
    serviceModes: ["SEA_FCL", "SEA_LCL", "AIR_FREIGHT", "CUSTOMS_CLEARANCE"],
    regionsServed: ["South Asia", "Middle East & GCC", "Europe", "North America", "Asia-Pacific"],
    contactEmail: "info@pakshaheen.com.pk",
    contactPhone: "+92 21 3285 7790",
    website: "https://pakshaheen.com.pk",
    headquarters: "Port Qasim & KPT Freight Terminal, Karachi",
    operatingCountries: ["Pakistan", "China", "UAE", "Netherlands", "United Kingdom", "United States"],
    registrationNumber: "PSW-CHA-00419",
    yearsInOperation: 28,
    responseRatePct: 97,
    avgResponseHours: 2.5,
    serviceAvailability: "24/7 Port & Customs Desk",
    priceRangeTier: "MID_MARKET",
    typicalDeliveryDays: "12-24 Days (Ocean) / 3-5 Days (Air)",
    description:
      "Licensed customs house broker, WeBOC/PSW clearance specialist, and FCL/LCL ocean & air freight forwarder serving Karachi, Port Qasim, and Sialkot Dry Port.",
    verified: true,
    rating: 4.8,
    completedShipments: 2310,
  },
  // Global Original Logistics Providers
  {
    companyName: "DHL Express Global",
    providerType: "COURIER",
    country: "Germany",
    countryCode: "DE",
    city: "Bonn",
    serviceModes: ["COURIER_PARCEL", "AIR_FREIGHT", "CUSTOMS_CLEARANCE", "DOOR_TO_DOOR"],
    regionsServed: ["Global", "Europe", "North America", "Middle East & GCC", "South Asia", "Asia-Pacific"],
    contactEmail: "quotes-dhl@demo.psswwe.com",
    contactPhone: "+92 300 0345346",
    website: "https://dhl.com",
    headquarters: "Fritz-Erler-Strasse 5, Bonn, Germany",
    operatingCountries: ["Germany", "Pakistan", "United Kingdom", "United States", "UAE", "China", "Singapore"],
    registrationNumber: "DE-HRB-6792",
    yearsInOperation: 55,
    responseRatePct: 99,
    avgResponseHours: 1.0,
    serviceAvailability: "24/7 Global Desk",
    priceRangeTier: "PREMIUM",
    typicalDeliveryDays: "1-3 Days",
    description:
      "Worldwide time-definite express parcel and priority air freight across 220+ countries with automated customs clearance and end-to-end DDP visibility.",
    verified: true,
    rating: 4.9,
    completedShipments: 8900,
  },
  {
    companyName: "FedEx Express & Trade Networks",
    providerType: "COURIER",
    country: "United States",
    countryCode: "US",
    city: "Memphis",
    serviceModes: ["COURIER_PARCEL", "AIR_FREIGHT", "CUSTOMS_CLEARANCE", "DOOR_TO_DOOR"],
    regionsServed: ["Global", "North America", "Europe", "Asia-Pacific", "Middle East & GCC"],
    contactEmail: "fbosupport@fedex.com",
    contactPhone: "+1 800 463 3339",
    website: "https://fedex.com",
    headquarters: "Memphis World Hub, Tennessee, USA",
    operatingCountries: ["United States", "Canada", "United Kingdom", "Germany", "Pakistan", "UAE"],
    registrationNumber: "US-DOT-008412",
    yearsInOperation: 53,
    responseRatePct: 98,
    avgResponseHours: 1.2,
    serviceAvailability: "24/7 Global Desk",
    priceRangeTier: "PREMIUM",
    typicalDeliveryDays: "2-4 Days",
    description:
      "International priority air express, heavy freight uplift, and US/EU trade brokerage powered by the Memphis and Charles de Gaulle super-hubs.",
    verified: true,
    rating: 4.9,
    completedShipments: 7650,
  },
  {
    companyName: "UPS Supply Chain Solutions",
    providerType: "LOGISTICS_3PL",
    country: "United States",
    countryCode: "US",
    city: "Atlanta",
    serviceModes: ["COURIER_PARCEL", "AIR_FREIGHT", "WAREHOUSING", "CUSTOMS_CLEARANCE"],
    regionsServed: ["Global", "North America", "Europe", "Asia-Pacific"],
    contactEmail: "quotes-ups@demo.psswwe.com",
    contactPhone: "+1 800 443 6379",
    website: "https://ups.com",
    headquarters: "55 Glenlake Parkway, Atlanta, GA, USA",
    operatingCountries: ["United States", "United Kingdom", "Germany", "Netherlands", "China", "UAE"],
    registrationNumber: "US-FMC-00291",
    yearsInOperation: 117,
    responseRatePct: 97,
    avgResponseHours: 1.5,
    serviceAvailability: "24/7 Global Desk",
    priceRangeTier: "PREMIUM",
    typicalDeliveryDays: "2-5 Days",
    description:
      "Enterprise contract logistics, healthcare cold-chain, cross-border brokerage, and global parcel & air cargo delivery.",
    verified: true,
    rating: 4.8,
    completedShipments: 6400,
  },
  {
    companyName: "Maersk Line Logistics",
    providerType: "SHIPPING_LINE",
    country: "Denmark",
    countryCode: "DK",
    city: "Copenhagen",
    serviceModes: ["SEA_FCL", "SEA_LCL", "RAIL_FREIGHT", "WAREHOUSING", "CUSTOMS_CLEARANCE"],
    regionsServed: ["Global", "Europe", "Asia-Pacific", "Middle East & GCC", "South Asia", "North America"],
    contactEmail: "ae.export@maersk.com",
    contactPhone: "+45 33 001009",
    website: "https://maersk.com",
    headquarters: "Esplanaden 50, Copenhagen, Denmark",
    operatingCountries: ["Denmark", "Netherlands", "Pakistan", "UAE", "China", "United States", "United Kingdom"],
    registrationNumber: "DK-CVR-22756214",
    yearsInOperation: 120,
    responseRatePct: 98,
    avgResponseHours: 2.0,
    serviceAvailability: "24/7 Ocean Desk",
    priceRangeTier: "MID_MARKET",
    typicalDeliveryDays: "14-28 Days",
    description:
      "Integrated container shipping, 20ft/40ft FCL & reefer capacity, inland intermodal rail, and port-to-door supply chain solutions.",
    verified: true,
    rating: 4.9,
    completedShipments: 9120,
  },
  {
    companyName: "Kuehne+Nagel International",
    providerType: "FREIGHT_FORWARDER",
    country: "Switzerland",
    countryCode: "CH",
    city: "Zurich",
    serviceModes: ["AIR_FREIGHT", "SEA_FCL", "SEA_LCL", "ROAD_FREIGHT", "CUSTOMS_CLEARANCE"],
    regionsServed: ["Global", "Europe", "North America", "Asia-Pacific", "Middle East & GCC"],
    contactEmail: "media@kuehne-nagel.com",
    contactPhone: "+41 44 786 95 11",
    website: "https://kuehne-nagel.com",
    headquarters: "Schindellegi / Zurich, Switzerland",
    operatingCountries: ["Switzerland", "Germany", "United Kingdom", "United States", "Singapore", "UAE", "Pakistan"],
    registrationNumber: "CH-CHE-105928",
    yearsInOperation: 134,
    responseRatePct: 97,
    avgResponseHours: 1.8,
    serviceAvailability: "24/7 Control Tower",
    priceRangeTier: "PREMIUM",
    typicalDeliveryDays: "3-18 Days",
    description:
      "Global sea and air freight forwarding leader offering pharma-certified air charter, FCL/LCL consolidation, and European overland haulage.",
    verified: true,
    rating: 4.8,
    completedShipments: 5840,
  },
  {
    companyName: "DB Schenker Global Freight",
    providerType: "FREIGHT_FORWARDER",
    country: "Germany",
    countryCode: "DE",
    city: "Essen",
    serviceModes: ["AIR_FREIGHT", "ROAD_FREIGHT", "RAIL_FREIGHT", "SEA_FCL"],
    regionsServed: ["Europe", "Asia-Pacific", "North America", "Middle East & GCC"],
    contactEmail: "customerservice@dbschenker.com",
    contactPhone: "+49 201 87810",
    website: "https://dbschenker.com",
    headquarters: "Kruppstrasse 4, Essen, Germany",
    operatingCountries: ["Germany", "Netherlands", "Turkey", "China", "United Kingdom", "United States"],
    registrationNumber: "DE-HRB-17482",
    yearsInOperation: 152,
    responseRatePct: 96,
    avgResponseHours: 2.3,
    serviceAvailability: "24/7 European & Global Hub",
    priceRangeTier: "MID_MARKET",
    typicalDeliveryDays: "3-15 Days",
    description:
      "European land transport powerhouse, Eurasia rail corridors, and global air & ocean contract logistics.",
    verified: true,
    rating: 4.8,
    completedShipments: 4720,
  },
  {
    companyName: "Aramex Global Express",
    providerType: "COURIER",
    country: "United Arab Emirates",
    countryCode: "AE",
    city: "Dubai",
    serviceModes: ["COURIER_PARCEL", "AIR_FREIGHT", "ECOMMERCE_FULFILMENT", "DOOR_TO_DOOR"],
    regionsServed: ["Middle East & GCC", "South Asia", "Europe", "Africa", "Asia-Pacific"],
    contactEmail: "quotes-aramex@demo.psswwe.com",
    contactPhone: "+971 600 544000",
    website: "https://aramex.com",
    headquarters: "Dubai Logistics City, UAE",
    operatingCountries: ["UAE", "Saudi Arabia", "Qatar", "Pakistan", "United Kingdom", "Egypt"],
    registrationNumber: "AE-DXB-90412",
    yearsInOperation: 42,
    responseRatePct: 97,
    avgResponseHours: 1.6,
    serviceAvailability: "24/7 MENA & South Asia Hub",
    priceRangeTier: "MID_MARKET",
    typicalDeliveryDays: "2-4 Days",
    description:
      "Leading MENA and South Asia express courier, COD e-commerce cross-border logistics, and GCC air freight consolidator.",
    verified: true,
    rating: 4.8,
    completedShipments: 5190,
  },
  {
    companyName: "DP World Logistics",
    providerType: "LOGISTICS_3PL",
    country: "United Arab Emirates",
    countryCode: "AE",
    city: "Dubai",
    serviceModes: ["SEA_FCL", "SEA_LCL", "WAREHOUSING", "CUSTOMS_CLEARANCE"],
    regionsServed: ["Middle East & GCC", "South Asia", "Africa", "Europe", "Asia-Pacific"],
    contactEmail: "customerservice@dpworld.com",
    contactPhone: "+971 4 881 1110",
    website: "https://dpworld.com",
    headquarters: "Jebel Ali Free Zone (JAFZA), Dubai, UAE",
    operatingCountries: ["UAE", "Pakistan", "Saudi Arabia", "United Kingdom", "Netherlands", "Singapore"],
    registrationNumber: "AE-JAFZA-11209",
    yearsInOperation: 19,
    responseRatePct: 97,
    avgResponseHours: 2.1,
    serviceAvailability: "24/7 Port & Free Zone Hub",
    priceRangeTier: "MID_MARKET",
    typicalDeliveryDays: "7-18 Days",
    description:
      "End-to-end maritime terminal operator, bonded JAFZA warehousing, and Port Qasim to Jebel Ali container & LCL consolidation.",
    verified: true,
    rating: 4.9,
    completedShipments: 6100,
  },
];

type InquiryTemplate = {
  isPakistan: boolean;
  customerType: "B2B" | "B2C";
  customerSegment: string;
  customerName: string;
  companyName: string | null;
  customerEmail: string;
  customerPhone: string;
  serviceMode: string;
  cargoType: string;
  originCountry: string;
  originCity: string;
  originPostalCode: string;
  destinationCountry: string;
  destinationCity: string;
  destinationPostalCode: string;
  weightKg: number;
  volumeCbm: number;
  pieces: number;
  incoterm: string;
  budgetMax: number;
  currency: string;
  notes: string;
};

const PAKISTAN_TEMPLATES: InquiryTemplate[] = [
  {
    isPakistan: true,
    customerType: "B2B",
    customerSegment: "EXPORTER",
    customerName: "Usman Tariq",
    companyName: "Sialkot ProGear Exports",
    customerEmail: "usman.sialkot@demo.psswwe.com",
    customerPhone: "+92 300 0002101",
    serviceMode: "AIR_FREIGHT",
    cargoType: "Textiles & Apparel",
    originCountry: "Pakistan",
    originCity: "Sialkot",
    originPostalCode: "51310",
    destinationCountry: "Germany",
    destinationCity: "Munich",
    destinationPostalCode: "80331",
    weightKg: 340,
    volumeCbm: 1.8,
    pieces: 16,
    incoterm: "DDP",
    budgetMax: 1950,
    currency: "USD",
    notes: "16 master cartons of custom teamwear & gloves. Need Sialkot pickup, export clearance, and DDP delivery to Munich.",
  },
  {
    isPakistan: true,
    customerType: "B2B",
    customerSegment: "EXPORTER",
    customerName: "Ayesha Siddiqui",
    companyName: "Indus Valley Knitwear",
    customerEmail: "ayesha.lhr@demo.psswwe.com",
    customerPhone: "+92 321 0002102",
    serviceMode: "SEA_LCL",
    cargoType: "Textiles & Apparel",
    originCountry: "Pakistan",
    originCity: "Lahore",
    originPostalCode: "54000",
    destinationCountry: "United States",
    destinationCity: "New York",
    destinationPostalCode: "10018",
    weightKg: 1450,
    volumeCbm: 6.2,
    pieces: 42,
    incoterm: "FOB",
    budgetMax: 2300,
    currency: "USD",
    notes: "42 export cartons palletized at Sundar Industrial Estate, Lahore. Consolidated LCL sailing from Karachi to Port Newark/NY.",
  },
  {
    isPakistan: true,
    customerType: "B2B",
    customerSegment: "B2B_ENTERPRISE",
    customerName: "Bilal Ahmed",
    companyName: "Karachi Precision Surgical",
    customerEmail: "bilal.khi@demo.psswwe.com",
    customerPhone: "+92 333 0002103",
    serviceMode: "COURIER_PARCEL",
    cargoType: "Healthcare & Pharma",
    originCountry: "Pakistan",
    originCity: "Karachi",
    originPostalCode: "74200",
    destinationCountry: "United Kingdom",
    destinationCity: "London",
    destinationPostalCode: "EC1A 1BB",
    weightKg: 48,
    volumeCbm: 0.35,
    pieces: 4,
    incoterm: "DDP",
    budgetMax: 520,
    currency: "USD",
    notes: "Stainless steel surgical instruments packed in 4 foam-lined boxes. Require urgent air express with commercial invoice clearance.",
  },
  {
    isPakistan: true,
    customerType: "B2B",
    customerSegment: "EXPORTER",
    customerName: "Faisal Mahmood",
    companyName: "Chenab Home Textiles Ltd",
    customerEmail: "faisal.fsd@demo.psswwe.com",
    customerPhone: "+92 301 0002104",
    serviceMode: "SEA_FCL",
    cargoType: "Textiles & Apparel",
    originCountry: "Pakistan",
    originCity: "Faisalabad",
    originPostalCode: "38000",
    destinationCountry: "Netherlands",
    destinationCity: "Rotterdam",
    destinationPostalCode: "3011 AA",
    weightKg: 16800,
    volumeCbm: 58,
    pieces: 320,
    incoterm: "CIF",
    budgetMax: 4100,
    currency: "USD",
    notes: "1x 40ft HC container of cotton bed linen from Faisalabad Dry Port to Rotterdam. Require PSW export filing and marine insurance.",
  },
  {
    isPakistan: true,
    customerType: "B2B",
    customerSegment: "ECOMMERCE",
    customerName: "Zainab Raza",
    companyName: "Lahore Heritage Leather",
    customerEmail: "zainab.lhr@demo.psswwe.com",
    customerPhone: "+92 345 0002105",
    serviceMode: "ECOMMERCE_FULFILMENT",
    cargoType: "Retail & E-Commerce",
    originCountry: "Pakistan",
    originCity: "Lahore",
    originPostalCode: "54600",
    destinationCountry: "United Arab Emirates",
    destinationCity: "Dubai",
    destinationPostalCode: "00000",
    weightKg: 185,
    volumeCbm: 1.1,
    pieces: 12,
    incoterm: "DDP",
    budgetMax: 890,
    currency: "USD",
    notes: "Handcrafted leather bags for Dubai e-commerce fulfilment center. Need fast customs-cleared DDP air transit.",
  },
  {
    isPakistan: true,
    customerType: "B2B",
    customerSegment: "EXPORTER",
    customerName: "Kamran Qureshi",
    companyName: "Multan Agro & Mango Exporters",
    customerEmail: "kamran.mux@demo.psswwe.com",
    customerPhone: "+92 302 0002106",
    serviceMode: "AIR_FREIGHT",
    cargoType: "Food & Perishables",
    originCountry: "Pakistan",
    originCity: "Multan",
    originPostalCode: "60000",
    destinationCountry: "Saudi Arabia",
    destinationCity: "Riyadh",
    destinationPostalCode: "11564",
    weightKg: 920,
    volumeCbm: 3.4,
    pieces: 60,
    incoterm: "CIP",
    budgetMax: 2150,
    currency: "USD",
    notes: "Temperature-sensitive fresh produce crates requiring phytosanitary clearance and priority cooling uplift to RUH.",
  },
  {
    isPakistan: true,
    customerType: "B2C",
    customerSegment: "INDIVIDUAL_B2C",
    customerName: "Hamza Javed",
    companyName: null,
    customerEmail: "hamza.isb@demo.psswwe.com",
    customerPhone: "+92 312 0002107",
    serviceMode: "DOOR_TO_DOOR",
    cargoType: "Household & Personal Effects",
    originCountry: "Pakistan",
    originCity: "Islamabad",
    originPostalCode: "44000",
    destinationCountry: "Canada",
    destinationCity: "Toronto",
    destinationPostalCode: "M5V 2T6",
    weightKg: 65,
    volumeCbm: 0.45,
    pieces: 3,
    incoterm: "DAP",
    budgetMax: 680,
    currency: "USD",
    notes: "3 heavy-duty boxes of personal clothing, books, and household items. Doorstep pickup in Sector F-7 Islamabad.",
  },
  {
    isPakistan: true,
    customerType: "B2B",
    customerSegment: "IMPORTER",
    customerName: "Noman Sheikh",
    companyName: "Rawal Solar & Engineering",
    customerEmail: "noman.rwp@demo.psswwe.com",
    customerPhone: "+92 334 0002108",
    serviceMode: "CUSTOMS_CLEARANCE",
    cargoType: "Industrial Machinery",
    originCountry: "Pakistan",
    originCity: "Rawalpindi",
    originPostalCode: "46000",
    destinationCountry: "Qatar",
    destinationCity: "Doha",
    destinationPostalCode: "00000",
    weightKg: 780,
    volumeCbm: 2.9,
    pieces: 8,
    incoterm: "DDP",
    budgetMax: 1750,
    currency: "USD",
    notes: "Commercial switchgear and inverter assemblies in wooden crates. Require full export/import customs brokerage.",
  },
  {
    isPakistan: true,
    customerType: "B2B",
    customerSegment: "EXPORTER",
    customerName: "Sadia Malik",
    companyName: "Lahore Artisan Rugs",
    customerEmail: "sadia.lhr@demo.psswwe.com",
    customerPhone: "+92 300 0002109",
    serviceMode: "AIR_FREIGHT",
    cargoType: "Retail & E-Commerce",
    originCountry: "Pakistan",
    originCity: "Lahore",
    originPostalCode: "54000",
    destinationCountry: "Australia",
    destinationCity: "Melbourne",
    destinationPostalCode: "3000",
    weightKg: 260,
    volumeCbm: 1.5,
    pieces: 10,
    incoterm: "DDP",
    budgetMax: 1620,
    currency: "USD",
    notes: "10 rolled hand-knotted wool rugs wrapped in waterproof poly-bales. Require door delivery to Melbourne showroom.",
  },
];

const GLOBAL_TEMPLATES: InquiryTemplate[] = [
  {
    isPakistan: false,
    customerType: "B2B",
    customerSegment: "IMPORTER",
    customerName: "Liam Carter",
    companyName: "PacificTech Distribution LLC",
    customerEmail: "liam.us@demo.psswwe.com",
    customerPhone: "+1 310 0003101",
    serviceMode: "SEA_FCL",
    cargoType: "Commercial Electronics",
    originCountry: "China",
    originCity: "Shenzhen",
    originPostalCode: "518000",
    destinationCountry: "United States",
    destinationCity: "Los Angeles",
    destinationPostalCode: "90012",
    weightKg: 14200,
    volumeCbm: 32,
    pieces: 28,
    incoterm: "CIF",
    budgetMax: 4600,
    currency: "USD",
    notes: "1x 40ft FCL smart home accessories from Yantian port to LA/Long Beach. Need ISF filing and drayage quote.",
  },
  {
    isPakistan: false,
    customerType: "B2B",
    customerSegment: "B2B_ENTERPRISE",
    customerName: "Amira Al-Mansoor",
    companyName: "Emirates Luxe Retail Group",
    customerEmail: "amira.dxb@demo.psswwe.com",
    customerPhone: "+971 50 0003102",
    serviceMode: "AIR_FREIGHT",
    cargoType: "Retail & E-Commerce",
    originCountry: "United Arab Emirates",
    originCity: "Dubai",
    originPostalCode: "00000",
    destinationCountry: "United Kingdom",
    destinationCity: "London",
    destinationPostalCode: "W1B 5AH",
    weightKg: 420,
    volumeCbm: 2.1,
    pieces: 20,
    incoterm: "DDP",
    budgetMax: 2250,
    currency: "USD",
    notes: "High-value retail displays and packaged accessories from JAFZA Dubai to central London.",
  },
  {
    isPakistan: false,
    customerType: "B2B",
    customerSegment: "EXPORTER",
    customerName: "Emre Yilmaz",
    companyName: "Anatolia Auto Components",
    customerEmail: "emre.ist@demo.psswwe.com",
    customerPhone: "+90 212 0003103",
    serviceMode: "ROAD_FREIGHT",
    cargoType: "Automotive & Spare Parts",
    originCountry: "Turkey",
    originCity: "Istanbul",
    originPostalCode: "34000",
    destinationCountry: "Germany",
    destinationCity: "Frankfurt",
    destinationPostalCode: "60311",
    weightKg: 3200,
    volumeCbm: 14,
    pieces: 12,
    incoterm: "DAP",
    budgetMax: 2700,
    currency: "EUR",
    notes: "12 Euro-pallets of precision brake calipers. Require bonded FTL/LTL road transport Istanbul to Frankfurt.",
  },
  {
    isPakistan: false,
    customerType: "B2B",
    customerSegment: "B2B_ENTERPRISE",
    customerName: "Mei Lin Tan",
    companyName: "Straits BioMed Asia",
    customerEmail: "meilin.sg@demo.psswwe.com",
    customerPhone: "+65 6555 3104",
    serviceMode: "SEA_LCL",
    cargoType: "Healthcare & Pharma",
    originCountry: "Singapore",
    originCity: "Singapore",
    originPostalCode: "018956",
    destinationCountry: "Australia",
    destinationCity: "Sydney",
    destinationPostalCode: "2000",
    weightKg: 1150,
    volumeCbm: 4.8,
    pieces: 18,
    incoterm: "DDP",
    budgetMax: 2100,
    currency: "USD",
    notes: "Medical diagnostic consumables on heat-treated ISPM-15 pallets. Need Australian biosecurity clearance.",
  },
  {
    isPakistan: false,
    customerType: "B2B",
    customerSegment: "EXPORTER",
    customerName: "Carlos Rivera",
    companyName: "GulfCoast Valve & Energy",
    customerEmail: "carlos.us@demo.psswwe.com",
    customerPhone: "+1 713 0003105",
    serviceMode: "SEA_FCL",
    cargoType: "Industrial Machinery",
    originCountry: "United States",
    originCity: "Houston",
    originPostalCode: "77002",
    destinationCountry: "Belgium",
    destinationCity: "Antwerp",
    destinationPostalCode: "2000",
    weightKg: 18500,
    volumeCbm: 30,
    pieces: 14,
    incoterm: "FOB",
    budgetMax: 3900,
    currency: "USD",
    notes: "1x 20ft heavy-duty container of industrial steel valves from Port of Houston to Antwerp.",
  },
  {
    isPakistan: false,
    customerType: "B2B",
    customerSegment: "IMPORTER",
    customerName: "Oliver Bennett",
    companyName: "Thames Trade Imports",
    customerEmail: "oliver.uk@demo.psswwe.com",
    customerPhone: "+44 20 0003106",
    serviceMode: "COURIER_PARCEL",
    cargoType: "Documents & Express Parcels",
    originCountry: "United Kingdom",
    originCity: "London",
    originPostalCode: "E14 5AB",
    destinationCountry: "Pakistan",
    destinationCity: "Lahore",
    destinationPostalCode: "54000",
    weightKg: 18,
    volumeCbm: 0.12,
    pieces: 2,
    incoterm: "DDP",
    budgetMax: 290,
    currency: "USD",
    notes: "Urgent commercial engineering samples and signed tender documents from Canary Wharf to Lahore.",
  },
];

async function getSetting(key: string): Promise<string | null> {
  const row = await prisma.appSetting.findUnique({ where: { key } });
  return row?.value ?? null;
}

async function setSetting(key: string, value: string): Promise<void> {
  await prisma.appSetting.upsert({
    where: { key },
    update: { value },
    create: { key, value },
  });
}

/**
 * Idempotently seeds original logistics vendor profiles (dummy email/WhatsApp)
 * and a 60% Pakistan / 40% Global baseline inquiry dataset with quotes/awards
 * so the Overview Dashboard immediately reflects real DB-driven analytics.
 */
export async function ensureOriginalMarketplaceData(): Promise<{
  seeded: boolean;
  vendorsAdded: number;
  inquiriesAdded: number;
}> {
  const alreadySeeded = await getSetting(ORIGINAL_SEED_KEY);
  if (alreadySeeded === "1") {
    const contactsSynced = await getSetting(ORIGINAL_CONTACTS_SYNC_KEY);
    if (contactsSynced !== "1") {
      for (const v of ORIGINAL_VENDORS) {
        await prisma.marketplaceVendor.updateMany({
          where: { companyName: v.companyName },
          data: {
            contactEmail: v.contactEmail,
            contactPhone: v.contactPhone,
          },
        });
      }
      await setSetting(ORIGINAL_CONTACTS_SYNC_KEY, "1");
    }
    return { seeded: false, vendorsAdded: 0, inquiriesAdded: 0 };
  }

  let vendorsAdded = 0;
  let inquiriesAdded = 0;

  const vendorByName = new Map<string, number>();
  const existingVendors = await prisma.marketplaceVendor.findMany({
    select: { id: true, companyName: true },
  });
  for (const ev of existingVendors) {
    vendorByName.set(ev.companyName.toLowerCase(), ev.id);
  }

  for (const v of ORIGINAL_VENDORS) {
    const existingId = vendorByName.get(v.companyName.toLowerCase());
    if (existingId) {
      vendorByName.set(v.companyName.toLowerCase(), existingId);
      continue;
    }
    const created = await prisma.marketplaceVendor.create({
      data: {
        ...v,
        emailVerified: true,
        isActive: true,
      },
    });
    vendorByName.set(v.companyName.toLowerCase(), created.id);
    vendorsAdded += 1;
  }

  const allVendors = await prisma.marketplaceVendor.findMany({
    where: { isActive: true, emailVerified: true },
    select: { id: true, companyName: true, country: true },
  });

  if (allVendors.length > 0) {
    // 9 Pakistan + 6 Global = 15 inquiries (60% Pakistan / 40% Global)
    const combined = [...PAKISTAN_TEMPLATES, ...GLOBAL_TEMPLATES];
    for (let idx = 0; idx < combined.length; idx++) {
      const tpl = combined[idx];
      const ref = genRefCode();
      const isAwarded = idx === 2 || idx === 3 || idx === 9 || idx === 14;
      const isQuoted = !isAwarded && (idx % 2 === 0 || idx === 6);
      const status = isAwarded ? "AWARDED" : isQuoted ? "QUOTED" : "OPEN";

      const createdAt = new Date();
      createdAt.setDate(createdAt.getDate() - (idx % 12));

      const inquiry = await prisma.marketplaceInquiry.create({
        data: {
          referenceCode: ref,
          customerType: tpl.customerType,
          customerSegment: tpl.customerSegment,
          customerName: tpl.customerName,
          companyName: tpl.companyName,
          customerEmail: tpl.customerEmail,
          customerPhone: tpl.customerPhone,
          accessToken: genToken(),
          serviceMode: tpl.serviceMode,
          cargoType: tpl.cargoType,
          originCountry: tpl.originCountry,
          originCity: tpl.originCity,
          originPostalCode: tpl.originPostalCode,
          destinationCountry: tpl.destinationCountry,
          destinationCity: tpl.destinationCity,
          destinationPostalCode: tpl.destinationPostalCode,
          pickupRequired: true,
          deliveryRequired: true,
          weightKg: tpl.weightKg,
          volumeCbm: tpl.volumeCbm,
          pieces: tpl.pieces,
          incoterm: tpl.incoterm,
          targetDate: futureDate(5 + (idx % 10)),
          expiresAt: futureDate(21),
          visibility: "PUBLIC",
          budgetMax: tpl.budgetMax,
          currency: tpl.currency,
          notes: tpl.notes,
          status,
          shipmentStage: isAwarded && idx !== 14 ? "DELIVERED" : status,
          emailVerified: true,
          createdAt,
        },
      });
      inquiriesAdded += 1;

      if (isQuoted || isAwarded) {
        const quoteVendor1 = allVendors[idx % allVendors.length];
        const quoteVendor2 = allVendors[(idx + 3) % allVendors.length];
        const basePrice = Math.round(tpl.budgetMax * 0.88);
        const q1 = await prisma.marketplaceQuote.create({
          data: {
            inquiryId: inquiry.id,
            vendorId: quoteVendor1.id,
            price: basePrice,
            currency: tpl.currency,
            transitDaysMin: tpl.serviceMode.startsWith("SEA") ? 14 : 3,
            transitDaysMax: tpl.serviceMode.startsWith("SEA") ? 20 : 5,
            validUntil: futureDate(14),
            serviceIncluded: `Door-to-Door ${tpl.incoterm} + Export/Import Clearance`,
            customsIncluded: true,
            insuranceIncluded: true,
            notes: "Confirmed carrier space allocation with live milestone tracking.",
            status: isAwarded ? "ACCEPTED" : "PENDING",
          },
        });

        if (quoteVendor2.id !== quoteVendor1.id) {
          await prisma.marketplaceQuote.create({
            data: {
              inquiryId: inquiry.id,
              vendorId: quoteVendor2.id,
              price: Math.round(tpl.budgetMax * 0.95),
              currency: tpl.currency,
              transitDaysMin: tpl.serviceMode.startsWith("SEA") ? 12 : 2,
              transitDaysMax: tpl.serviceMode.startsWith("SEA") ? 18 : 4,
              validUntil: futureDate(14),
              serviceIncluded: `Priority Express ${tpl.incoterm}`,
              customsIncluded: true,
              insuranceIncluded: false,
              notes: "Direct priority uplift with dedicated account desk.",
              status: isAwarded ? "REJECTED" : "PENDING",
            },
          });
        }

        if (isAwarded) {
          await prisma.marketplaceInquiry.update({
            where: { id: inquiry.id },
            data: { awardedQuoteId: q1.id },
          });
        }
      }
    }
  }

  await setSetting(ORIGINAL_SEED_KEY, "1");
  return { seeded: true, vendorsAdded, inquiriesAdded };
}

export async function getMarketplaceBotStatus() {
  const [enabledRaw, lastRun, totalRaw] = await Promise.all([
    getSetting(BOT_ENABLED_KEY),
    getSetting(BOT_LAST_RUN_KEY),
    getSetting(BOT_TOTAL_CREATED_KEY),
  ]);
  return {
    enabled: enabledRaw !== "false",
    lastRun,
    totalCreated: Number(totalRaw ?? "0") || 0,
  };
}

export async function setMarketplaceBotEnabled(enabled: boolean) {
  await setSetting(BOT_ENABLED_KEY, enabled ? "true" : "false");
  return getMarketplaceBotStatus();
}

/**
 * Generates 2-3 new realistic inquiries (maintaining ~60% Pakistan / 40% Global)
 * until the team disables the bot. Safe to call from Cron or Admin Panel.
 */
export async function runMarketplaceInquiryBot(options?: {
  force?: boolean;
  count?: 2 | 3;
}): Promise<{
  ran: boolean;
  reason?: string;
  createdCount: number;
  pakistanCount: number;
  globalCount: number;
  referenceCodes: string[];
}> {
  const status = await getMarketplaceBotStatus();
  if (!status.enabled && !options?.force) {
    return {
      ran: false,
      reason: "Bot is paused",
      createdCount: 0,
      pakistanCount: 0,
      globalCount: 0,
      referenceCodes: [],
    };
  }

  // If not forced, rate-limit automatic runs to once every 20 hours
  if (!options?.force && status.lastRun) {
    const elapsedMs = Date.now() - new Date(status.lastRun).getTime();
    if (elapsedMs < 20 * 60 * 60 * 1000) {
      return {
        ran: false,
        reason: "Already ran recently",
        createdCount: 0,
        pakistanCount: 0,
        globalCount: 0,
        referenceCodes: [],
      };
    }
  }

  const batchCount: 2 | 3 = options?.count ?? (crypto.randomInt(0, 2) === 0 ? 2 : 3);
  // Maintain ~60% Pakistan / 40% Global:
  // For 3 inquiries -> 2 Pakistan + 1 Global (67% / 33%)
  // For 2 inquiries -> alternate/weighted so overall stays ~60% PK / 40% Global
  const pkCount = batchCount === 3 ? 2 : crypto.randomInt(0, 5) < 3 ? 1 : 2;
  const globalCount = batchCount - pkCount;

  const picked: InquiryTemplate[] = [];
  const shuffledPk = [...PAKISTAN_TEMPLATES].sort(() => crypto.randomInt(-1, 2));
  const shuffledGl = [...GLOBAL_TEMPLATES].sort(() => crypto.randomInt(-1, 2));
  picked.push(...shuffledPk.slice(0, pkCount), ...shuffledGl.slice(0, globalCount));

  const referenceCodes: string[] = [];
  for (const tpl of picked) {
    const ref = genRefCode();
    const weightJitter = Number((tpl.weightKg * (0.9 + crypto.randomInt(0, 21) / 100)).toFixed(1));
    const budgetJitter = Math.round(tpl.budgetMax * (0.92 + crypto.randomInt(0, 17) / 100));

    await prisma.marketplaceInquiry.create({
      data: {
        referenceCode: ref,
        customerType: tpl.customerType,
        customerSegment: tpl.customerSegment,
        customerName: tpl.customerName,
        companyName: tpl.companyName,
        customerEmail: tpl.customerEmail,
        customerPhone: tpl.customerPhone,
        accessToken: genToken(),
        serviceMode: tpl.serviceMode,
        cargoType: tpl.cargoType,
        originCountry: tpl.originCountry,
        originCity: tpl.originCity,
        originPostalCode: tpl.originPostalCode,
        destinationCountry: tpl.destinationCountry,
        destinationCity: tpl.destinationCity,
        destinationPostalCode: tpl.destinationPostalCode,
        pickupRequired: true,
        deliveryRequired: true,
        weightKg: weightJitter,
        volumeCbm: tpl.volumeCbm,
        pieces: tpl.pieces,
        incoterm: tpl.incoterm,
        targetDate: futureDate(4 + crypto.randomInt(1, 10)),
        expiresAt: futureDate(21),
        visibility: "PUBLIC",
        budgetMax: budgetJitter,
        currency: tpl.currency,
        notes: tpl.notes,
        status: "OPEN",
        shipmentStage: "OPEN",
        emailVerified: true,
      },
    });
    referenceCodes.push(ref);
  }

  const nowIso = new Date().toISOString();
  await Promise.all([
    setSetting(BOT_LAST_RUN_KEY, nowIso),
    setSetting(BOT_TOTAL_CREATED_KEY, String(status.totalCreated + referenceCodes.length)),
  ]);

  return {
    ran: true,
    createdCount: referenceCodes.length,
    pakistanCount: pkCount,
    globalCount,
    referenceCodes,
  };
}
