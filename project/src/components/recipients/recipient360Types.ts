import type {
  BreakdownItem,
  HealthFactor,
  InsightItem,
  ProfileCompleteness,
  Recipient360Deltas,
  Recipient360Kpis,
  Recipient360Period,
  RecipientSegment,
  RecipientSenderMetric,
  RecipientShipmentRow,
  RecipientTimeSeriesPoint,
} from "@/lib/recipients/recipient360";
import type { Entity360Org } from "@/components/shared/entity360/utils";

export {
  formatCompact,
  formatDateShort,
  formatMoneyWhole as formatMoney,
  formatRelativeDays,
  getInitials,
} from "@/components/shared/entity360/utils";

export interface Recipient360Data {
  recipient: {
    id: number;
    CompanyName: string;
    PersonName: string;
    Email: string;
    Phone: string;
    Country: string;
    CountryName: string;
    State: string;
    City: string;
    Zip: string;
    Address: string;
    isRemoteArea: boolean;
    remoteAreaCompanies: string[];
    createdAt: string;
  };
  organization: Entity360Org;
  currency: string;
  period: {
    key: Recipient360Period;
    label: string;
    from: string | null;
    to: string;
  };
  lifetime: {
    totalShipments: number;
    totalShippingValue: number;
    totalWeightKg: number;
    firstShipmentDate: string | null;
    lastShipmentDate: string | null;
    daysSinceLastShipment: number | null;
    avgDeliveryCadenceDays: number | null;
    nextExpectedDeliveryDate: string | null;
    uniqueSenders: number;
  };
  remoteArea: {
    isRemoteArea: boolean;
    companies: string[];
    count: number;
  };
  profileCompleteness: ProfileCompleteness;
  health: {
    score: number;
    tier: "Excellent" | "Healthy" | "Watch" | "At Risk" | "New";
    segment: RecipientSegment;
    riskLevel: "Low" | "Medium" | "High";
    factors: HealthFactor[];
  };
  kpis: Recipient360Kpis;
  deltas: Recipient360Deltas;
  timeSeries: RecipientTimeSeriesPoint[];
  breakdowns: {
    senders: BreakdownItem[];
    carriers: BreakdownItem[];
    serviceModes: BreakdownItem[];
    shippingModes: BreakdownItem[];
    packagingTypes: BreakdownItem[];
    deliveryStatuses: BreakdownItem[];
    invoiceStatuses: BreakdownItem[];
  };
  senders: RecipientSenderMetric[];
  insights: InsightItem[];
  records: {
    shipments: RecipientShipmentRow[];
  };
  generatedAt: string;
}
