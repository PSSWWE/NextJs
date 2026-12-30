import {
  MS_PER_DAY,
  buildShipmentBreakdown,
  classifyDeliveryBucket,
  computeGrossMargin,
  computeWeightedScore,
  createInsightCollector,
  daysBetween,
  inDateWindow,
  makeHealthFactor,
  money,
  monthKey,
  monthLabel,
  pctDelta,
  resolveCountryName,
  round2,
  scoreToHealthTier,
  shareOf,
  sumBy,
  toDate,
  toIsoString,
  type BreakdownItem,
  type HealthFactor,
  type HealthTier,
  type InsightItem,
} from "@/lib/analytics/shared360";
import {
  resolvePeriodBounds,
  type Customer360Period as Recipient360Period,
  type PeriodBounds,
} from "@/lib/customers/customer360";

export { resolveCountryName, resolvePeriodBounds, round2 };
export type { BreakdownItem, HealthFactor, InsightItem, PeriodBounds, Recipient360Period };

export type RecipientSegment =
  | "Frequent"
  | "High Value"
  | "Steady"
  | "Remote Risk"
  | "At Risk"
  | "Dormant"
  | "New";

export interface RecipientInput {
  id: number;
  CompanyName: string;
  PersonName: string;
  Email: string;
  Phone: string;
  Country: string;
  State: string;
  City: string;
  Zip: string;
  Address: string;
  isRemoteArea: boolean;
  remoteAreaCompanies: unknown;
  createdAt: Date | string;
}

export interface RecipientShipmentInput {
  id: number;
  trackingId: string | null;
  invoiceNumber: string | null;
  referenceNumber: string;
  senderName: string;
  recipientName: string;
  destination: string;
  deliveryStatus: string | null;
  trackingStatus: string | null;
  trackingStatusHistory?: unknown;
  invoiceStatus: string | null;
  shippingMode: string | null;
  packaging: string | null;
  vendor: string | null;
  serviceMode: string | null;
  weight: number;
  totalWeight: number;
  totalPackages: number;
  amount: number;
  declaredValue?: unknown;
  decValue?: unknown;
  totalCost: unknown;
  cos: unknown;
  shipmentDate: Date | string;
  createdAt: Date | string;
}

export interface ProfileCompletenessField {
  key: string;
  label: string;
  filled: boolean;
  critical: boolean;
  value: string;
}

export interface ProfileCompleteness {
  score: number;
  completedCount: number;
  totalCount: number;
  missingLabels: string[];
  missingCritical: string[];
  fields: ProfileCompletenessField[];
}

export interface RecipientTimeSeriesPoint {
  key: string;
  label: string;
  shipments: number;
  delivered: number;
  inTransit: number;
  exceptions: number;
  pending: number;
  value: number;
  cost: number;
  profit: number;
  weight: number;
}

export interface RecipientSenderMetric {
  name: string;
  customerId: number | null;
  shipments: number;
  deliveredCount: number;
  exceptionCount: number;
  deliveryRatePct: number;
  weight: number;
  value: number;
  sharePct: number;
  carriers: string[];
  lastShippedAt: string | null;
}

export interface RecipientShipmentRow {
  id: number;
  trackingId: string;
  invoiceNumber: string | null;
  referenceNumber: string;
  senderName: string;
  senderCustomerId: number | null;
  destination: string;
  destinationName: string;
  vendor: string;
  serviceMode: string;
  shippingMode: string;
  packaging: string;
  weight: number;
  totalPackages: number;
  declaredValue: number;
  totalCost: number;
  cos: number;
  profit: number;
  shipmentDate: string;
  deliveryStatus: string;
  invoiceStatus: string;
  transitDays: number | null;
}

export interface Recipient360Kpis {
  totalShipments: number;
  deliveredCount: number;
  inTransitCount: number;
  pendingCount: number;
  exceptionCount: number;
  deliveryRatePct: number;
  exceptionRatePct: number;
  shippingValue: number;
  declaredValue: number;
  cost: number;
  grossProfit: number;
  grossMarginPct: number;
  avgShipmentValue: number;
  totalWeightKg: number;
  avgWeightKg: number;
  totalPackages: number;
  avgPackages: number;
  uniqueSenders: number;
  uniqueCarriers: number;
  uniqueServiceModes: number;
  activeDays: number;
  avgTransitDays: number | null;
  fastestTransitDays: number | null;
  slowestTransitDays: number | null;
  transitSampleCount: number;
  orgRank: number | null;
  orgRecipientCount: number;
  shipmentSharePct: number;
  remoteCarrierCount: number;
}

export interface Recipient360Deltas {
  shipmentsPct: number | null;
  shippingValuePct: number | null;
  profitPct: number | null;
  avgValuePct: number | null;
  weightPct: number | null;
}

export function parseRemoteCompanies(raw: unknown): string[] {
  let values: unknown[] = [];
  if (Array.isArray(raw)) {
    values = raw;
  } else if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) values = parsed;
      else if (typeof parsed === "string") values = [parsed];
      else return [];
    } catch {
      values = trimmed.includes(",") ? trimmed.split(",") : [trimmed];
    }
  } else {
    return [];
  }

  const seen = new Set<string>();
  const out: string[] = [];
  for (const v of values) {
    if (typeof v !== "string") continue;
    const label = v.trim();
    if (!label) continue;
    const key = label.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(label);
    }
  }
  return out;
}

export function evaluateProfileCompleteness(
  recipient: Pick<
    RecipientInput,
    "PersonName" | "Phone" | "Email" | "Country" | "State" | "City" | "Zip" | "Address"
  >
): ProfileCompleteness {
  const specs: Array<{ key: keyof typeof recipient; label: string; critical: boolean; weight: number }> = [
    { key: "PersonName", label: "Contact Person", critical: true, weight: 12 },
    { key: "Phone", label: "Phone Number", critical: true, weight: 18 },
    { key: "Email", label: "Email Address", critical: false, weight: 10 },
    { key: "Country", label: "Country", critical: true, weight: 14 },
    { key: "State", label: "State / Province", critical: false, weight: 6 },
    { key: "City", label: "City", critical: true, weight: 12 },
    { key: "Zip", label: "Postal / ZIP Code", critical: true, weight: 14 },
    { key: "Address", label: "Street Address", critical: true, weight: 14 },
  ];

  const fields: ProfileCompletenessField[] = specs.map((s) => {
    const value = String(recipient[s.key] ?? "").trim();
    return { key: s.key, label: s.label, filled: value.length > 0, critical: s.critical, value };
  });

  const weightTotal = sumBy(specs, (s) => s.weight);
  const weightDone = sumBy(specs, (s) => (String(recipient[s.key] ?? "").trim().length > 0 ? s.weight : 0));
  const completedCount = fields.filter((f) => f.filled).length;

  return {
    score: weightTotal > 0 ? Math.round((weightDone / weightTotal) * 100) : 0,
    completedCount,
    totalCount: fields.length,
    missingLabels: fields.filter((f) => !f.filled).map((f) => f.label),
    missingCritical: fields.filter((f) => f.critical && !f.filled).map((f) => f.label),
    fields,
  };
}

function getShipmentWeight(s: Pick<RecipientShipmentInput, "weight" | "totalWeight">): number {
  const tw = Number(s.totalWeight || 0);
  if (tw > 0) return tw;
  return Number(s.weight || 0);
}

function getShipmentDeclared(s: Pick<RecipientShipmentInput, "declaredValue" | "decValue">): number {
  const dv = money(s.declaredValue);
  return dv > 0 ? dv : money(s.decValue);
}

export function extractTransitDays(s: Pick<RecipientShipmentInput, "shipmentDate" | "deliveryStatus" | "trackingStatus" | "trackingStatusHistory">): number | null {
  const shippedAt = toDate(s.shipmentDate);
  if (!shippedAt) return null;

  let history: unknown = s.trackingStatusHistory;
  if (typeof history === "string") {
    try {
      history = JSON.parse(history);
    } catch {
      return null;
    }
  }
  if (!Array.isArray(history) || history.length === 0) return null;

  let deliveredAt: Date | null = null;
  for (const entry of history) {
    if (!entry || typeof entry !== "object") continue;
    const rec = entry as Record<string, unknown>;
    const statusText = String(rec.status ?? rec.trackingStatus ?? rec.deliveryStatus ?? rec.event ?? "");
    if (classifyDeliveryBucket(statusText) !== "delivered") continue;
    const ts = toDate((rec.timestamp ?? rec.date ?? rec.createdAt ?? rec.updatedAt) as Date | string | null);
    if (!ts) continue;
    if (!deliveredAt || ts.getTime() < deliveredAt.getTime()) {
      deliveredAt = ts;
    }
  }

  if (!deliveredAt) return null;
  const diff = daysBetween(shippedAt, deliveredAt, { round: "exact" });
  if (diff == null || diff < 0 || diff > 365) return null;
  return diff;
}

function buildMonthlySeries(
  shipments: readonly RecipientShipmentInput[],
  period: PeriodBounds
): RecipientTimeSeriesPoint[] {
  const buckets = new Map<string, RecipientTimeSeriesPoint>();
  const ensure = (key: string, label: string): RecipientTimeSeriesPoint => {
    const existing = buckets.get(key);
    if (existing) return existing;
    const created: RecipientTimeSeriesPoint = {
      key,
      label,
      shipments: 0,
      delivered: 0,
      inTransit: 0,
      exceptions: 0,
      pending: 0,
      value: 0,
      cost: 0,
      profit: 0,
      weight: 0,
    };
    buckets.set(key, created);
    return created;
  };

  if (period.from) {
    const cursor = new Date(period.from.getFullYear(), period.from.getMonth(), 1);
    const limit = new Date(period.to.getFullYear(), period.to.getMonth(), 1);
    let guard = 0;
    while (cursor <= limit && guard < 24) {
      const k = monthKey(cursor);
      ensure(k, monthLabel(k));
      cursor.setMonth(cursor.getMonth() + 1);
      guard += 1;
    }
  }

  for (const s of shipments) {
    const d = toDate(s.shipmentDate);
    if (!d) continue;
    const k = monthKey(d);
    const row = ensure(k, monthLabel(k));
    const val = money(s.totalCost);
    const cos = money(s.cos);
    row.shipments += 1;
    row.value += val;
    row.cost += cos;
    row.profit += cos > 0 ? val - cos : 0;
    row.weight += getShipmentWeight(s);

    const b = classifyDeliveryBucket(s.deliveryStatus || s.trackingStatus);
    if (b === "delivered") row.delivered += 1;
    else if (b === "exception") row.exceptions += 1;
    else if (b === "in_transit") row.inTransit += 1;
    else row.pending += 1;
  }

  return Array.from(buckets.values())
    .sort((a, b) => a.key.localeCompare(b.key))
    .slice(-24)
    .map((p) => ({
      ...p,
      value: round2(p.value),
      cost: round2(p.cost),
      profit: round2(p.profit),
      weight: round2(p.weight),
    }));
}

function summarizeWindow(rows: readonly RecipientShipmentInput[]) {
  const shippingValue = round2(sumBy(rows, (s) => money(s.totalCost)));
  const cost = round2(sumBy(rows, (s) => money(s.cos)));
  const { grossProfit, grossMarginPct } = computeGrossMargin(shippingValue, cost);
  const weight = round2(sumBy(rows, getShipmentWeight));
  const avgValue = rows.length > 0 ? round2(shippingValue / rows.length) : 0;
  return { count: rows.length, shippingValue, cost, grossProfit, grossMarginPct, weight, avgValue };
}

function computeAvgCadenceDays(shipments: readonly RecipientShipmentInput[]): number | null {
  const times = shipments
    .map((s) => toDate(s.shipmentDate)?.getTime() ?? NaN)
    .filter((t) => Number.isFinite(t))
    .sort((a, b) => a - b);
  if (times.length < 2) return null;
  const spanDays = (times[times.length - 1] - times[0]) / MS_PER_DAY;
  return Math.max(1, Math.round(spanDays / (times.length - 1)));
}

function resolveSegment(args: {
  lifetimeShipments: number;
  daysSinceLastShipment: number | null;
  deliveryRatePct: number;
  exceptionRatePct: number;
  isRemoteArea: boolean;
  remoteCarrierCount: number;
  shippingValue: number;
  totalShipments: number;
}): { segment: RecipientSegment; riskLevel: "Low" | "Medium" | "High" } {
  const {
    lifetimeShipments,
    daysSinceLastShipment,
    deliveryRatePct,
    exceptionRatePct,
    isRemoteArea,
    remoteCarrierCount,
    shippingValue,
    totalShipments,
  } = args;

  if (lifetimeShipments === 0) return { segment: "New", riskLevel: isRemoteArea ? "Medium" : "Low" };
  if (daysSinceLastShipment != null && daysSinceLastShipment > 120) {
    return { segment: "Dormant", riskLevel: "Medium" };
  }
  if (totalShipments >= 3 && (exceptionRatePct >= 15 || deliveryRatePct < 60)) {
    return { segment: "At Risk", riskLevel: "High" };
  }
  if (isRemoteArea && remoteCarrierCount >= 2) {
    return { segment: "Remote Risk", riskLevel: "Medium" };
  }
  if (totalShipments >= 10) return { segment: "Frequent", riskLevel: isRemoteArea ? "Medium" : "Low" };
  if (shippingValue >= 250000 || (totalShipments >= 3 && shippingValue / Math.max(1, totalShipments) >= 50000)) {
    return { segment: "High Value", riskLevel: isRemoteArea ? "Medium" : "Low" };
  }
  return { segment: "Steady", riskLevel: isRemoteArea ? "Medium" : "Low" };
}

export function buildRecipient360Analytics(input: {
  recipient: RecipientInput;
  currency: string;
  period: PeriodBounds;
  shipments: readonly RecipientShipmentInput[];
  senderCustomerIdMap?: ReadonlyMap<string, number>;
  orgRank: number | null;
  orgRecipientCount: number;
  orgTotalShipments: number;
  now?: Date;
}) {
  const now = input.now ?? new Date();
  const { recipient, currency, period, shipments, orgRank, orgRecipientCount, orgTotalShipments } = input;
  const senderCustomerIdMap = input.senderCustomerIdMap ?? new Map<string, number>();

  const remoteCompanies = recipient.isRemoteArea ? parseRemoteCompanies(recipient.remoteAreaCompanies) : [];
  const profileCompleteness = evaluateProfileCompleteness(recipient);

  const sortedAll = [...shipments].sort((a, b) => {
    const ta = toDate(a.shipmentDate)?.getTime() ?? 0;
    const tb = toDate(b.shipmentDate)?.getTime() ?? 0;
    return tb - ta;
  });

  const periodShipments = period.from
    ? sortedAll.filter((s) => inDateWindow(s.shipmentDate, period.from, period.to))
    : sortedAll;

  const { previousFrom, previousTo } = period;
  const previousShipments =
    previousFrom && previousTo
      ? sortedAll.filter((s) => inDateWindow(s.shipmentDate, previousFrom, previousTo))
      : [];

  const currSummary = summarizeWindow(periodShipments);
  const prevSummary = summarizeWindow(previousShipments);
  const hasPrev = Boolean(previousFrom && previousTo);

  let deliveredCount = 0;
  let inTransitCount = 0;
  let pendingCount = 0;
  let exceptionCount = 0;
  let declaredValue = 0;
  let totalPackages = 0;
  const activeDaySet = new Set<string>();
  const carrierSet = new Set<string>();
  const serviceSet = new Set<string>();
  const transitSamples: number[] = [];

  for (const s of periodShipments) {
    const bucket = classifyDeliveryBucket(s.deliveryStatus || s.trackingStatus);
    if (bucket === "delivered") deliveredCount += 1;
    else if (bucket === "exception") exceptionCount += 1;
    else if (bucket === "in_transit") inTransitCount += 1;
    else pendingCount += 1;

    declaredValue += getShipmentDeclared(s);
    totalPackages += Math.max(0, Number(s.totalPackages || s.amount || 0));
    const dt = toDate(s.shipmentDate);
    if (dt) activeDaySet.add(dt.toISOString().slice(0, 10));
    if (s.vendor?.trim()) carrierSet.add(s.vendor.trim());
    if (s.serviceMode?.trim()) serviceSet.add(s.serviceMode.trim());

    const transit = extractTransitDays(s);
    if (transit != null) transitSamples.push(transit);
  }

  const finalizedCount = deliveredCount + exceptionCount;
  const deliveryRatePct = finalizedCount > 0 ? shareOf(deliveredCount, finalizedCount) : shareOf(deliveredCount, periodShipments.length);
  const exceptionRatePct = shareOf(exceptionCount, periodShipments.length);

  const avgTransitDays = transitSamples.length > 0 ? round2(sumBy(transitSamples, (d) => d) / transitSamples.length) : null;
  const fastestTransitDays = transitSamples.length > 0 ? Math.min(...transitSamples) : null;
  const slowestTransitDays = transitSamples.length > 0 ? Math.max(...transitSamples) : null;

  // Lifetime stats
  const lifetimeWeightKg = round2(sumBy(sortedAll, getShipmentWeight));
  const lifetimeShippingValue = round2(sumBy(sortedAll, (s) => money(s.totalCost)));
  const firstShipmentDate = sortedAll.length > 0 ? toIsoString(sortedAll[sortedAll.length - 1].shipmentDate) : null;
  const lastShipmentDate = sortedAll.length > 0 ? toIsoString(sortedAll[0].shipmentDate) : null;
  const daysSinceLastShipment = lastShipmentDate ? daysBetween(lastShipmentDate, now, { round: "floor", clampMinZero: true }) : null;
  const avgDeliveryCadenceDays = computeAvgCadenceDays(sortedAll);
  const nextExpectedDeliveryDate =
    lastShipmentDate && avgDeliveryCadenceDays != null
      ? new Date(new Date(lastShipmentDate).getTime() + avgDeliveryCadenceDays * MS_PER_DAY).toISOString()
      : null;
  const lifetimeSenderSet = new Set(sortedAll.map((s) => (s.senderName || "").trim()).filter(Boolean));

  // Sender breakdown (detailed)
  const senderMap = new Map<
    string,
    {
      name: string;
      shipments: number;
      deliveredCount: number;
      exceptionCount: number;
      weight: number;
      value: number;
      carriers: Set<string>;
      lastShippedAt: string | null;
    }
  >();

  for (const s of periodShipments) {
    const rawName = (s.senderName || "Unknown Sender").trim();
    const key = rawName.toLowerCase();
    let entry = senderMap.get(key);
    if (!entry) {
      entry = {
        name: rawName,
        shipments: 0,
        deliveredCount: 0,
        exceptionCount: 0,
        weight: 0,
        value: 0,
        carriers: new Set<string>(),
        lastShippedAt: null,
      };
      senderMap.set(key, entry);
    }
    entry.shipments += 1;
    const bucket = classifyDeliveryBucket(s.deliveryStatus || s.trackingStatus);
    if (bucket === "delivered") entry.deliveredCount += 1;
    if (bucket === "exception") entry.exceptionCount += 1;
    entry.weight += getShipmentWeight(s);
    entry.value += money(s.totalCost);
    if (s.vendor?.trim()) entry.carriers.add(s.vendor.trim());
    const iso = toIsoString(s.shipmentDate);
    if (!entry.lastShippedAt || iso > entry.lastShippedAt) entry.lastShippedAt = iso;
  }

  const senders: RecipientSenderMetric[] = Array.from(senderMap.values())
    .map((e) => {
      const fin = e.deliveredCount + e.exceptionCount;
      return {
        name: e.name,
        customerId: senderCustomerIdMap.get(e.name.toLowerCase()) ?? null,
        shipments: e.shipments,
        deliveredCount: e.deliveredCount,
        exceptionCount: e.exceptionCount,
        deliveryRatePct: fin > 0 ? shareOf(e.deliveredCount, fin) : shareOf(e.deliveredCount, e.shipments),
        weight: round2(e.weight),
        value: round2(e.value),
        sharePct: shareOf(e.shipments, periodShipments.length),
        carriers: Array.from(e.carriers).sort(),
        lastShippedAt: e.lastShippedAt,
      };
    })
    .sort((a, b) => b.shipments - a.shipments || b.value - a.value);

  // Health & Delivery Reliability Score
  const deliveryScore = periodShipments.length === 0 ? 75 : deliveryRatePct;
  const exceptionScore = periodShipments.length === 0 ? 80 : Math.max(0, 100 - exceptionRatePct * 3);
  const recencyBase =
    daysSinceLastShipment == null
      ? 40
      : daysSinceLastShipment <= 14
        ? 100
        : daysSinceLastShipment <= 30
          ? 88
          : daysSinceLastShipment <= 60
            ? 72
            : daysSinceLastShipment <= 90
              ? 55
              : daysSinceLastShipment <= 180
                ? 35
                : 15;
  const volumeBonus = periodShipments.length >= 12 ? 12 : periodShipments.length >= 5 ? 6 : 0;
  const activityScore = Math.min(100, recencyBase + volumeBonus);
  const remoteScore = !recipient.isRemoteArea
    ? 100
    : remoteCompanies.length >= 3
      ? 30
      : remoteCompanies.length === 2
        ? 45
        : 60;

  const factors: HealthFactor[] = [
    makeHealthFactor(
      "delivery",
      "Delivery Success",
      deliveryScore,
      30,
      periodShipments.length === 0 ? "No shipments in period yet" : `${deliveredCount}/${Math.max(1, finalizedCount)} finalized delivered`
    ),
    makeHealthFactor(
      "exceptions",
      "Exception Control",
      exceptionScore,
      20,
      periodShipments.length === 0 ? "No exceptions recorded" : `${exceptionCount} exception${exceptionCount === 1 ? "" : "s"} (${exceptionRatePct}%)`
    ),
    makeHealthFactor(
      "activity",
      "Activity & Recency",
      activityScore,
      20,
      daysSinceLastShipment == null
        ? "No delivery history yet"
        : `Last delivery ${daysSinceLastShipment}d ago · ${periodShipments.length} in period`
    ),
    makeHealthFactor(
      "profile",
      "Address Quality",
      profileCompleteness.score,
      15,
      `${profileCompleteness.completedCount}/${profileCompleteness.totalCount} contact & address fields filled`
    ),
    makeHealthFactor(
      "deliverability",
      "Remote Accessibility",
      remoteScore,
      15,
      recipient.isRemoteArea
        ? remoteCompanies.length > 0
          ? `Remote surcharge: ${remoteCompanies.join(", ")}`
          : "Flagged as remote delivery area"
        : "Standard delivery zone (no remote flags)"
    ),
  ];

  const score = computeWeightedScore(factors);
  const tier: HealthTier | "New" = sortedAll.length === 0 ? "New" : scoreToHealthTier(score);
  const { segment, riskLevel } = resolveSegment({
    lifetimeShipments: sortedAll.length,
    daysSinceLastShipment,
    deliveryRatePct,
    exceptionRatePct,
    isRemoteArea: recipient.isRemoteArea,
    remoteCarrierCount: remoteCompanies.length,
    shippingValue: currSummary.shippingValue,
    totalShipments: periodShipments.length,
  });

  // Actionable Insights
  const insights = createInsightCollector(6);
  if (recipient.isRemoteArea) {
    insights.add(
      "remote-area",
      remoteCompanies.length >= 2 ? "critical" : "warning",
      "Remote Area Delivery Surcharge",
      remoteCompanies.length > 0
        ? `Flagged as remote/extended delivery area by ${remoteCompanies.join(", ")}. Confirm surcharges before quoting.`
        : "This address is flagged as a remote delivery location. Run a remote area check to list affected carriers.",
      remoteCompanies.length > 0 ? `${remoteCompanies.length} carrier${remoteCompanies.length === 1 ? "" : "s"}` : "Remote"
    );
  }
  if (periodShipments.length >= 3 && exceptionRatePct >= 10) {
    insights.add(
      "exception-spike",
      exceptionRatePct >= 20 ? "critical" : "warning",
      "Elevated Delivery Exceptions",
      `${exceptionCount} of ${periodShipments.length} shipments encountered holds, returns, failures, or loss.`,
      `${exceptionRatePct}%`
    );
  } else if (periodShipments.length >= 5 && deliveryRatePct >= 92) {
    insights.add(
      "high-reliability",
      "positive",
      "High Delivery Reliability",
      `${deliveredCount} of ${Math.max(1, finalizedCount)} finalized shipments completed cleanly in ${period.label}.`,
      `${deliveryRatePct}%`
    );
  }
  if (profileCompleteness.missingCritical.length > 0) {
    insights.add(
      "missing-address",
      "warning",
      "Incomplete Last-Mile Details",
      `Missing required fields: ${profileCompleteness.missingCritical.join(", ")}. Complete profile to avoid clearance delays.`,
      `${profileCompleteness.score}%`
    );
  }
  if (daysSinceLastShipment != null && daysSinceLastShipment > 90) {
    insights.add(
      "dormant-recipient",
      "info",
      "Inactive Consignee",
      `No shipments recorded to this recipient in ${daysSinceLastShipment} days.`,
      `${daysSinceLastShipment}d`
    );
  }
  if (senders.length > 0 && periodShipments.length >= 4 && senders[0].sharePct >= 75) {
    insights.add(
      "sender-concentration",
      "info",
      "Single-Sender Concentration",
      `${senders[0].name} originates ${senders[0].sharePct}% of shipments delivered to this recipient.`,
      `${senders[0].sharePct}%`
    );
  }
  if (!recipient.isRemoteArea && periodShipments.length >= 8 && avgTransitDays != null) {
    insights.add(
      "transit-baseline",
      "positive",
      "Predictable Transit Baseline",
      `Average delivery transit is ${avgTransitDays} days across ${transitSamples.length} tracked shipments.`,
      `${avgTransitDays}d avg`
    );
  }

  // Breakdowns
  const breakdowns = {
    senders: buildShipmentBreakdown(periodShipments, (s) => ({
      key: (s.senderName || "Unknown Sender").trim(),
      value: money(s.totalCost),
      weight: getShipmentWeight(s),
    })),
    carriers: buildShipmentBreakdown(periodShipments, (s) => ({
      key: (s.vendor || "Unassigned").trim(),
      value: money(s.totalCost),
      weight: getShipmentWeight(s),
    })),
    serviceModes: buildShipmentBreakdown(periodShipments, (s) => ({
      key: (s.serviceMode || "Standard").trim(),
      value: money(s.totalCost),
      weight: getShipmentWeight(s),
    })),
    shippingModes: buildShipmentBreakdown(periodShipments, (s) => ({
      key: (s.shippingMode || "Unspecified").trim(),
      value: money(s.totalCost),
      weight: getShipmentWeight(s),
    })),
    packagingTypes: buildShipmentBreakdown(periodShipments, (s) => ({
      key: (s.packaging || "Standard").trim(),
      value: money(s.totalCost),
      weight: getShipmentWeight(s),
    })),
    deliveryStatuses: buildShipmentBreakdown(periodShipments, (s) => ({
      key: (s.deliveryStatus || s.trackingStatus || "Pending").trim(),
      value: money(s.totalCost),
      weight: getShipmentWeight(s),
    })),
    invoiceStatuses: buildShipmentBreakdown(periodShipments, (s) => ({
      key: (s.invoiceStatus || "Pending").trim(),
      value: money(s.totalCost),
      weight: getShipmentWeight(s),
    })),
  };

  const shipmentRows: RecipientShipmentRow[] = periodShipments.map((s) => {
    const totalCost = round2(money(s.totalCost));
    const cos = round2(money(s.cos));
    const senderName = (s.senderName || "").trim();
    return {
      id: s.id,
      trackingId: s.trackingId || s.referenceNumber || `SHP-${s.id}`,
      invoiceNumber: s.invoiceNumber,
      referenceNumber: s.referenceNumber,
      senderName: senderName || "—",
      senderCustomerId: senderCustomerIdMap.get(senderName.toLowerCase()) ?? null,
      destination: s.destination || "",
      destinationName: resolveCountryName(s.destination),
      vendor: (s.vendor || "—").trim() || "—",
      serviceMode: (s.serviceMode || "—").trim() || "—",
      shippingMode: (s.shippingMode || "—").trim() || "—",
      packaging: (s.packaging || "—").trim() || "—",
      weight: round2(getShipmentWeight(s)),
      totalPackages: Math.max(0, Number(s.totalPackages || s.amount || 0)),
      declaredValue: round2(getShipmentDeclared(s)),
      totalCost,
      cos,
      profit: cos > 0 ? round2(totalCost - cos) : 0,
      shipmentDate: toIsoString(s.shipmentDate),
      deliveryStatus: (s.deliveryStatus || s.trackingStatus || "Pending").trim() || "Pending",
      invoiceStatus: (s.invoiceStatus || "Pending").trim() || "Pending",
      transitDays: extractTransitDays(s),
    };
  });

  const kpis: Recipient360Kpis = {
    totalShipments: currSummary.count,
    deliveredCount,
    inTransitCount,
    pendingCount,
    exceptionCount,
    deliveryRatePct,
    exceptionRatePct,
    shippingValue: currSummary.shippingValue,
    declaredValue: round2(declaredValue),
    cost: currSummary.cost,
    grossProfit: currSummary.grossProfit,
    grossMarginPct: currSummary.grossMarginPct,
    avgShipmentValue: currSummary.avgValue,
    totalWeightKg: currSummary.weight,
    avgWeightKg: periodShipments.length > 0 ? round2(currSummary.weight / periodShipments.length) : 0,
    totalPackages,
    avgPackages: periodShipments.length > 0 ? round2(totalPackages / periodShipments.length) : 0,
    uniqueSenders: senders.length,
    uniqueCarriers: carrierSet.size,
    uniqueServiceModes: serviceSet.size,
    activeDays: activeDaySet.size,
    avgTransitDays,
    fastestTransitDays,
    slowestTransitDays,
    transitSampleCount: transitSamples.length,
    orgRank,
    orgRecipientCount,
    shipmentSharePct: shareOf(sortedAll.length, orgTotalShipments),
    remoteCarrierCount: remoteCompanies.length,
  };

  const deltas: Recipient360Deltas = {
    shipmentsPct: hasPrev ? pctDelta(currSummary.count, prevSummary.count, true) : null,
    shippingValuePct: hasPrev ? pctDelta(currSummary.shippingValue, prevSummary.shippingValue, true) : null,
    profitPct: hasPrev ? pctDelta(currSummary.grossProfit, prevSummary.grossProfit, true) : null,
    avgValuePct: hasPrev ? pctDelta(currSummary.avgValue, prevSummary.avgValue, true) : null,
    weightPct: hasPrev ? pctDelta(currSummary.weight, prevSummary.weight, true) : null,
  };

  return {
    recipient: {
      id: recipient.id,
      CompanyName: recipient.CompanyName,
      PersonName: recipient.PersonName,
      Email: recipient.Email,
      Phone: recipient.Phone,
      Country: recipient.Country,
      CountryName: resolveCountryName(recipient.Country),
      State: recipient.State,
      City: recipient.City,
      Zip: recipient.Zip,
      Address: recipient.Address,
      isRemoteArea: recipient.isRemoteArea,
      remoteAreaCompanies: remoteCompanies,
      createdAt: toIsoString(recipient.createdAt),
    },
    period: {
      key: period.key,
      label: period.label,
      from: period.from ? period.from.toISOString() : null,
      to: period.to.toISOString(),
    },
    lifetime: {
      totalShipments: sortedAll.length,
      totalShippingValue: lifetimeShippingValue,
      totalWeightKg: lifetimeWeightKg,
      firstShipmentDate,
      lastShipmentDate,
      daysSinceLastShipment,
      avgDeliveryCadenceDays,
      nextExpectedDeliveryDate,
      uniqueSenders: lifetimeSenderSet.size,
    },
    remoteArea: {
      isRemoteArea: recipient.isRemoteArea,
      companies: remoteCompanies,
      count: remoteCompanies.length,
    },
    profileCompleteness,
    health: {
      score,
      tier,
      segment,
      riskLevel,
      factors,
    },
    kpis,
    deltas,
    timeSeries: buildMonthlySeries(periodShipments, period),
    breakdowns,
    senders,
    insights: insights.list(),
    records: {
      shipments: shipmentRows,
    },
    currency,
  };
}
