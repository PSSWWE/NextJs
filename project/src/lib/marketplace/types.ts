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
  { value: "COURIER_PARCEL", label: "International Courier / Express" },
  { value: "AIR_FREIGHT", label: "Air Freight" },
  { value: "SEA_FCL", label: "Sea Freight FCL" },
  { value: "SEA_LCL", label: "Sea Freight LCL" },
  { value: "ROAD_FREIGHT", label: "Road Freight" },
  { value: "RAIL_FREIGHT", label: "Rail Freight" },
  { value: "CUSTOMS_CLEARANCE", label: "Customs Clearance" },
  { value: "WAREHOUSING", label: "Warehousing" },
  { value: "DOOR_TO_DOOR", label: "Door-to-Door Logistics" },
  { value: "ECOMMERCE_FULFILLMENT", label: "E-commerce Fulfilment" },
] as const;

export type ServiceMode = (typeof SERVICE_MODES)[number]["value"];

export const INCOTERMS = ["DDP", "DAP", "CIF", "FOB", "EXW", "FCA", "CPT", "CIP"] as const;
export type Incoterm = (typeof INCOTERMS)[number];

export const RFQ_VISIBILITIES = [
  { value: "PUBLIC", label: "Public Marketplace" },
  { value: "PRIVATE", label: "Private (Verified Only)" },
  { value: "INVITE_ONLY", label: "Invitation Only" },
] as const;

export type RfqVisibility = (typeof RFQ_VISIBILITIES)[number]["value"];

export type RfqAttachment = {
  name: string;
  size: number;
  type: string;
  dataUrl?: string;
};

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

export type VendorReview = {
  id: string;
  authorName: string;
  company?: string | null;
  rating: number;
  comment: string;
  createdAt: string;
};

export const PRICE_RANGE_TIERS = [
  { value: "ECONOMY", label: "Economy / Budget" },
  { value: "MID_MARKET", label: "Competitive / Mid-Market" },
  { value: "PREMIUM", label: "Premium Express" },
] as const;

export type PriceRangeTier = (typeof PRICE_RANGE_TIERS)[number]["value"];

export const DELIVERY_TIME_WINDOWS = [
  { value: "EXPRESS_1_3", label: "Express (1–3 Days)" },
  { value: "STANDARD_3_7", label: "Standard (3–7 Days)" },
  { value: "FREIGHT_7_21", label: "Ocean / Rail (7–21+ Days)" },
] as const;

export type SubscriptionTier = "FREE" | "PRO" | "ENTERPRISE";

export type MarketplacePlanTier = {
  id: number;
  tier: SubscriptionTier;
  name: string;
  tagline: string;
  monthlyPrice: number;
  annualPrice: number;
  currency: string;
  monthlyRfqLimit: number;
  maxEmployees: number;
  payPerLeadPrice: number;
  featuredListingPrice: number;
  featuredRfqPrice: number;
  commissionPct: number;
  featuredListingIncluded: boolean;
  priorityQuotation: boolean;
  analyticsAccess: boolean;
  apiAccess: boolean;
  automationAccess: boolean;
  premiumSupport: boolean;
  features: string[];
  isActive: boolean;
};

export type PublicVendor = {
  id: number;
  organizationId: number | null;
  accountSource: "SAAS" | "GUEST";
  companyName: string;
  providerType: string;
  country: string;
  countryCode: string;
  city: string;
  headquarters: string;
  operatingCountries: string[];
  serviceModes: string[];
  regionsServed: string[];
  website: string | null;
  logoUrl: string | null;
  contactEmail: string;
  contactPhone: string | null;
  registrationNumber: string | null;
  yearsInOperation: number;
  responseRatePct: number;
  avgResponseHours: number;
  serviceAvailability: string;
  priceRangeTier: string;
  typicalDeliveryDays: string;
  reviews: VendorReview[];
  description: string;
  verified: boolean;
  rating: number;
  completedShipments: number;
  subscriptionTier: string;
  billingCycle: string;
  isFeatured: boolean;
  leadCredits: number;
  quoteCount?: number;
};

export type PublicMarketplaceMessage = {
  id: number;
  inquiryId: number;
  senderType: "CUSTOMER" | "VENDOR";
  senderName: string;
  vendorId: number | null;
  quoteId: number | null;
  shipmentRef: string | null;
  message: string;
  attachments: RfqAttachment[];
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
};

export type MarketplaceNotificationItem = {
  id: number;
  inquiryId: number | null;
  vendorId: number | null;
  quoteId: number | null;
  category: string;
  title: string;
  body: string;
  actionUrl: string | null;
  isRead: boolean;
  createdAt: string;
};

export type NotificationPreference = {
  email: string;
  whatsappNumber: string | null;
  emailEnabled: boolean;
  whatsappEnabled: boolean;
  inAppEnabled: boolean;
  rfqUpdates: boolean;
  quoteUpdates: boolean;
  messageUpdates: boolean;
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
  isPriority: boolean;
  commissionPct: number;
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
  originPostalCode: string | null;
  destinationCountry: string;
  destinationCity: string;
  destinationPostalCode: string | null;
  pickupRequired: boolean;
  deliveryRequired: boolean;
  weightKg: number;
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
  chargeableWeightKg: number | null;
  volumeCbm: number | null;
  pieces: number;
  incoterm: string;
  targetDate: string | null;
  preferredDeliveryTime: string | null;
  expiresAt: string | null;
  visibility: string;
  invitedVendorEmails: string[];
  insuranceRequired: boolean;
  customsRequired: boolean;
  specialHandling: string | null;
  attachments: RfqAttachment[];
  budgetMax: number | null;
  currency: string;
  notes: string;
  status: string;
  isFeatured: boolean;
  awardedQuoteId: number | null;
  shipmentStage: string;
  trackingReference: string | null;
  journeyEvents: JourneyEvent[];
  viewCount: number;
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
  pendingQuotations: number;
  totalVendors: number;
  verifiedVendors: number;
  activeCustomers: number;
  countriesCovered: number;
  totalQuotes: number;
  activeShipments: number;
  completedShipments: number;
  totalFreightValueUsd: number;
  avgQuotesPerRfq: number;
};

export type DashboardAnalytics = {
  monthlyTrends: { month: string; rfqs: number; awarded: number; quotes: number }[];
  modeDistribution: { mode: string; label: string; count: number; pct: number }[];
  countryBreakdown: { country: string; count: number }[];
  topProviders: {
    id: number;
    companyName: string;
    country: string;
    countryCode: string;
    rating: number;
    completedShipments: number;
    quoteCount: number;
    verified: boolean;
  }[];
  recentActivities: {
    id: number;
    referenceCode: string;
    route: string;
    status: string;
    serviceMode: string;
    createdAt: string;
  }[];
  latestQuotes: {
    id: number;
    inquiryId: number;
    referenceCode: string;
    vendorName: string;
    price: number;
    currency: string;
    status: string;
    createdAt: string;
  }[];
  recentAwards: {
    id: number;
    referenceCode: string;
    route: string;
    shipmentStage: string;
    createdAt: string;
  }[];
  pendingActions: {
    id: number;
    referenceCode: string;
    route: string;
    quoteCount: number;
    status: string;
  }[];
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
  analytics?: DashboardAnalytics;
  plans?: MarketplacePlanTier[];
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

export type ListingDayBucket = "today" | "yesterday" | "week" | "month" | "older";

export function getListingDayInfo(createdAtIso: string): {
  label: string;
  bucket: ListingDayBucket;
} {
  const created = new Date(createdAtIso);
  if (Number.isNaN(created.getTime())) {
    return { label: "Recent", bucket: "older" };
  }

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfCreated = new Date(
    created.getFullYear(),
    created.getMonth(),
    created.getDate()
  ).getTime();
  const diffDays = Math.round((startOfToday - startOfCreated) / (24 * 60 * 60 * 1000));

  if (diffDays <= 0) {
    return { label: "Today", bucket: "today" };
  }
  if (diffDays === 1) {
    return { label: "Yesterday", bucket: "yesterday" };
  }
  if (diffDays <= 6) {
    return { label: "This Week", bucket: "week" };
  }
  if (
    (created.getFullYear() === now.getFullYear() && created.getMonth() === now.getMonth()) ||
    diffDays <= 30
  ) {
    return { label: "This Month", bucket: "month" };
  }

  return {
    label: created.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }),
    bucket: "older",
  };
}

export function getServiceModeLabel(value: string): string {
  return SERVICE_MODES.find((s) => s.value === value)?.label ?? value;
}
