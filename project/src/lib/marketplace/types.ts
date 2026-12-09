export const PROVIDER_TYPES = [
  { value: "COURIER", label: "Courier Company" },
  { value: "FREIGHT_FORWARDER", label: "Freight Forwarder" },
  { value: "CARGO_AGENT", label: "Cargo Agent" },
  { value: "AIRLINE", label: "Airline / Air Cargo Carrier" },
  { value: "SHIPPING_LINE", label: "Shipping Line" },
  { value: "TRANSPORT_OPERATOR", label: "Transport & Trucking Operator" },
  { value: "LOGISTICS_3PL", label: "3PL Logistics Provider" },
  { value: "CUSTOMS_BROKER", label: "Customs Broker & Clearance" },
] as const;

export type ProviderType = (typeof PROVIDER_TYPES)[number]["value"];

export const CUSTOMER_SEGMENTS = [
  { value: "B2B_EXPORTER", label: "Exporter", customerType: "B2B" },
  { value: "B2B_IMPORTER", label: "Importer", customerType: "B2B" },
  { value: "ECOMMERCE", label: "E-Commerce Business", customerType: "B2B" },
  { value: "B2B_ENTERPRISE", label: "B2B Enterprise", customerType: "B2B" },
  { value: "INDIVIDUAL_B2C", label: "Individual / B2C", customerType: "B2C" },
] as const;

export type CustomerSegment = (typeof CUSTOMER_SEGMENTS)[number]["value"];

export const SHIPMENT_STAGES = [
  { value: "AWARDED", label: "Awarded" },
  { value: "BOOKING_CONFIRMED", label: "Booking Confirmed" },
  { value: "PICKED_UP", label: "Cargo Picked Up" },
  { value: "CUSTOMS_EXPORT", label: "Export Customs Cleared" },
  { value: "IN_TRANSIT", label: "In International Transit" },
  { value: "CUSTOMS_IMPORT", label: "Import Customs Cleared" },
  { value: "OUT_FOR_DELIVERY", label: "Out for Delivery" },
  { value: "DELIVERED", label: "Delivered" },
] as const;

export type ShipmentStage = (typeof SHIPMENT_STAGES)[number]["value"];

export const SUPPORTED_CURRENCIES = [
  "USD",
  "EUR",
  "GBP",
  "AED",
  "SAR",
  "PKR",
  "CNY",
  "SGD",
  "CAD",
  "AUD",
  "TRY",
  "INR",
] as const;

export type SupportedCurrency = (typeof SUPPORTED_CURRENCIES)[number];

export type JourneyEvent = {
  stage: string;
  location?: string | null;
  note: string;
  actorName: string;
  createdAt: string;
};

export const SERVICE_MODES = [
  { value: "COURIER_PARCEL", label: "Courier / Express Parcel" },
  { value: "AIR_FREIGHT", label: "Air Cargo & Freight" },
  { value: "SEA_FCL", label: "Sea Freight (FCL Container)" },
  { value: "SEA_LCL", label: "Sea Freight (LCL Consolidation)" },
  { value: "ROAD_FREIGHT", label: "Cross-Border Road Freight" },
  { value: "RAIL_FREIGHT", label: "Rail Freight & Intermodal" },
] as const;

export type ServiceMode = (typeof SERVICE_MODES)[number]["value"];

export const INCOTERMS = ["DDP", "DAP", "CIF", "FOB", "EXW"] as const;
export type Incoterm = (typeof INCOTERMS)[number];

export const GLOBAL_REGIONS = [
  "Global",
  "South Asia",
  "Middle East & GCC",
  "Europe",
  "North America",
  "Asia-Pacific",
  "Africa",
  "Latin America",
] as const;

export const MARKETPLACE_COUNTRIES = [
  { name: "Pakistan", code: "PK", region: "South Asia" },
  { name: "United Arab Emirates", code: "AE", region: "Middle East & GCC" },
  { name: "Saudi Arabia", code: "SA", region: "Middle East & GCC" },
  { name: "Qatar", code: "QA", region: "Middle East & GCC" },
  { name: "United Kingdom", code: "GB", region: "Europe" },
  { name: "Germany", code: "DE", region: "Europe" },
  { name: "Netherlands", code: "NL", region: "Europe" },
  { name: "Spain", code: "ES", region: "Europe" },
  { name: "Turkey", code: "TR", region: "Europe" },
  { name: "United States", code: "US", region: "North America" },
  { name: "Canada", code: "CA", region: "North America" },
  { name: "China", code: "CN", region: "Asia-Pacific" },
  { name: "Singapore", code: "SG", region: "Asia-Pacific" },
  { name: "Malaysia", code: "MY", region: "Asia-Pacific" },
  { name: "Australia", code: "AU", region: "Asia-Pacific" },
  { name: "Nigeria", code: "NG", region: "Africa" },
  { name: "Kenya", code: "KE", region: "Africa" },
  { name: "South Africa", code: "ZA", region: "Africa" },
] as const;

export const CARGO_TYPES = [
  "Commercial Electronics",
  "Documents & Express Parcels",
  "Textiles & Apparel",
  "Industrial Machinery & Parts",
  "E-Commerce Fulfillment",
  "Healthcare & Pharma",
  "Household & Personal Effects",
  "General Palletized Cargo",
] as const;

export type PublicVendor = {
  id: number;
  organizationId: number | null;
  accountSource: "SAAS" | "GUEST";
  companyName: string;
  providerType: string;
  country: string;
  countryCode: string;
  city: string;
  serviceModes: string[];
  regionsServed: string[];
  website: string | null;
  description: string;
  verified: boolean;
  rating: number;
  completedShipments: number;
  quoteCount?: number;
};

export type PublicMarketplaceMessage = {
  id: number;
  inquiryId: number;
  senderType: "CUSTOMER" | "VENDOR";
  senderName: string;
  vendorId: number | null;
  message: string;
  createdAt: string;
};

export type PublicQuote = {
  id: number;
  inquiryId: number;
  vendorId: number;
  price: number;
  currency: string;
  transitDaysMin: number;
  transitDaysMax: number;
  validUntil: string | null;
  serviceIncluded: string;
  customsIncluded: boolean;
  insuranceIncluded: boolean;
  notes: string;
  status: string;
  counterPrice: number | null;
  counterNote: string | null;
  negotiationStatus: string;
  revisedAt: string | null;
  createdAt: string;
  vendor: {
    id: number;
    companyName: string;
    providerType: string;
    country: string;
    countryCode: string;
    city: string;
    verified: boolean;
    rating: number;
    completedShipments: number;
  };
  vendorContact?: {
    email: string;
    phone: string | null;
    website: string | null;
  } | null;
};

export type PublicInquiry = {
  id: number;
  referenceCode: string;
  customerType: string;
  customerSegment: string;
  customerName: string;
  companyName: string | null;
  serviceMode: string;
  cargoType: string;
  originCountry: string;
  originCity: string;
  destinationCountry: string;
  destinationCity: string;
  weightKg: number;
  volumeCbm: number | null;
  pieces: number;
  incoterm: string;
  targetDate: string | null;
  budgetMax: number | null;
  currency: string;
  notes: string;
  status: string;
  awardedQuoteId: number | null;
  shipmentStage: string;
  trackingReference: string | null;
  journeyEvents: JourneyEvent[];
  createdAt: string;
  accountSource: "SAAS" | "GUEST";
  canManage: boolean;
  customerContact?: {
    email: string;
    phone: string | null;
  } | null;
  quotes: PublicQuote[];
  messages: PublicMarketplaceMessage[];
};

export type MarketplaceStats = {
  openInquiries: number;
  totalInquiries: number;
  totalVendors: number;
  countriesCovered: number;
  totalQuotes: number;
  activeShipments: number;
};

export type PaginatedResult<T> = {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export type MarketplaceSnapshot = {
  stats: MarketplaceStats;
  inquiries: PublicInquiry[];
  vendors: PublicVendor[];
  currentVendor: PublicVendor | null;
};

export function getProviderTypeLabel(value: string): string {
  return PROVIDER_TYPES.find((p) => p.value === value)?.label ?? value;
}

export function getCustomerSegmentLabel(value: string): string {
  return CUSTOMER_SEGMENTS.find((s) => s.value === value)?.label ?? value;
}

export function getShipmentStageLabel(value: string): string {
  return SHIPMENT_STAGES.find((s) => s.value === value)?.label ?? value;
}

export function getServiceModeLabel(value: string): string {
  return SERVICE_MODES.find((s) => s.value === value)?.label ?? value;
}
