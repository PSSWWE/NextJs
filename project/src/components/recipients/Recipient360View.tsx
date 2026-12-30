"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  BarChart3,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Globe,
  Lightbulb,
  Mail,
  MapPin,
  Package,
  Phone,
  PlusCircle,
  Printer,
  Radar,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Truck,
  User,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type {
  Recipient360Period,
  RecipientSenderMetric,
  RecipientShipmentRow,
} from "@/lib/recipients/recipient360";
import {
  BreakdownMixBars,
  CarrierVolumeChart,
  RecipientStatusDonutChart,
  RecipientVolumeTrendChart,
} from "./Recipient360Charts";
import {
  formatCompact,
  formatDateShort,
  formatMoney,
  formatRelativeDays,
  getInitials,
  type Recipient360Data,
} from "./recipient360Types";
import {
  DeltaPill,
  Entity360Error,
  Entity360Hero,
  Entity360KpiStrip,
  Entity360Skeleton,
  Entity360TopBar,
  EntityTable,
  type EntityTableColumn,
  HealthScoreDriversCard,
  KeyValueRows,
  type KpiStripItem,
  SearchField,
  SectionCard,
  SegmentedSwitch,
  StatusBadge,
  TableCard,
  useClientPagination,
  useEntity360Fetch,
} from "@/components/shared/entity360/primitives";
import {
  copyToClipboard,
  downloadCsvReport,
  printEntity360Brief,
} from "@/components/shared/entity360/utils";

interface Recipient360ViewProps {
  recipientId: number;
  mode?: "page" | "modal";
  onEditRecipient?: (recipient: Recipient360Data["recipient"]) => void;
  onCloseModal?: () => void;
}

const PERIOD_OPTIONS: Array<{ key: Recipient360Period; label: string }> = [
  { key: "30d", label: "30D" },
  { key: "90d", label: "90D" },
  { key: "6m", label: "6M" },
  { key: "12m", label: "12M" },
  { key: "ytd", label: "YTD" },
  { key: "all", label: "All" },
  { key: "custom", label: "Custom" },
];

const SEGMENT_STYLES: Record<string, string> = {
  Frequent: "bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800",
  "High Value": "bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800",
  Steady: "bg-blue-100 text-blue-800 border-blue-300 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800",
  "Remote Risk": "bg-orange-100 text-orange-800 border-orange-300 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-800",
  "At Risk": "bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800",
  Dormant: "bg-slate-200 text-slate-700 border-slate-300 dark:bg-zinc-800 dark:text-slate-300 dark:border-zinc-700",
  New: "bg-violet-100 text-violet-800 border-violet-300 dark:bg-violet-950/50 dark:text-violet-300 dark:border-violet-800",
};

const INSIGHT_STYLES = {
  positive: "border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/25 text-emerald-800 dark:text-emerald-200",
  info: "border-blue-200/80 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/25 text-blue-800 dark:text-blue-200",
  warning: "border-amber-200/80 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/25 text-amber-800 dark:text-amber-200",
  critical: "border-rose-200/80 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/25 text-rose-800 dark:text-rose-200",
} as const;

const INSIGHT_ICONS = {
  positive: CheckCircle2,
  critical: ShieldAlert,
  warning: AlertTriangle,
  info: Lightbulb,
} as const;

const BTN_CLS = "h-8 px-2.5 text-xs font-semibold rounded-lg";

function formatFullAddress(r: Recipient360Data["recipient"]): string {
  return [
    r.CompanyName,
    r.PersonName,
    r.Address,
    [r.City, r.State, r.Zip].filter(Boolean).join(", "),
    r.CountryName || r.Country,
    r.Phone ? `Tel: ${r.Phone}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

export default function Recipient360View({
  recipientId,
  mode = "page",
  onEditRecipient,
  onCloseModal,
}: Recipient360ViewProps) {
  const router = useRouter();
  const [period, setPeriod] = useState<Recipient360Period>("12m");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [checkingRemote, setCheckingRemote] = useState(false);

  const apiUrl = useMemo(() => {
    if (recipientId <= 0) return null;
    const qs = new URLSearchParams({ period });
    if (period === "custom" && customFrom) qs.set("fromDate", customFrom);
    if (period === "custom" && customTo) qs.set("toDate", customTo);
    return `/api/recipients/${recipientId}/360?${qs.toString()}`;
  }, [recipientId, period, customFrom, customTo]);

  const { data, loading, refreshing, error, refetch } = useEntity360Fetch<Recipient360Data>(
    apiUrl,
    "Unable to load Recipient 360° profile"
  );

  const [shipmentSearch, setShipmentSearch] = useState("");
  const [shipmentStatusFilter, setShipmentStatusFilter] = useState("ALL");
  const [shipmentCarrierFilter, setShipmentCarrierFilter] = useState("ALL");
  const [senderSearch, setSenderSearch] = useState("");

  const handleRecheckRemote = async () => {
    if (!data || checkingRemote) return;
    setCheckingRemote(true);
    try {
      const { recipient } = data;
      const res = await fetch(`/api/recipients/${recipient.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          Address: recipient.Address,
          City: recipient.City,
          State: recipient.State,
          Country: recipient.Country,
          Zip: recipient.Zip,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || json?.message || "Failed to re-check remote area status");
      }
      const updated = json.recipient as { isRemoteArea?: boolean; remoteAreaCompanies?: string | null };
      if (updated?.isRemoteArea) {
        let carriers = "";
        try {
          const parsed = JSON.parse(String(updated.remoteAreaCompanies || "[]"));
          carriers = Array.isArray(parsed) ? parsed.join(", ") : String(updated.remoteAreaCompanies || "");
        } catch {
          carriers = String(updated.remoteAreaCompanies || "");
        }
        toast.warning(
          carriers
            ? `Remote area confirmed for delivery (${carriers})`
            : "Remote area confirmed for delivery"
        );
      } else {
        toast.success("Standard delivery area — no active remote-area surcharge flags");
      }
      await refetch(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to re-check remote area status");
    } finally {
      setCheckingRemote(false);
    }
  };

  const handleExportCsv = () => {
    if (!data) return;
    const { recipient, kpis, organization, records, period: p, health, remoteArea } = data;
    downloadCsvReport(
      `recipient_360_${recipient.CompanyName.replace(/[^a-z0-9]+/gi, "_").toLowerCase()}_${p.key}.csv`,
      [
        ["Recipient 360° Intelligence Report"],
        ["Recipient", recipient.CompanyName],
        ["Recipient ID", recipient.id],
        ["Contact Person", recipient.PersonName || ""],
        ["Email", recipient.Email || ""],
        ["Phone", recipient.Phone || ""],
        ["Address", [recipient.Address, recipient.City, recipient.State, recipient.Zip, recipient.CountryName].filter(Boolean).join(", ")],
        ["Remote Area", remoteArea.isRemoteArea ? `Yes (${remoteArea.companies.join(", ") || "Unspecified"})` : "No (Standard)"],
        ["Segment", health.segment],
        ["Health Score", `${health.score}/100 (${health.tier})`],
        ["Timeframe", p.label],
        ["Currency", organization.currency],
        ["Generated At", new Date().toISOString()],
        [],
        ["KEY METRICS", "VALUE"],
        ["Total Shipments", kpis.totalShipments],
        ["Delivered", kpis.deliveredCount],
        ["In Transit", kpis.inTransitCount],
        ["Pending", kpis.pendingCount],
        ["Exceptions", kpis.exceptionCount],
        ["Delivery Success %", `${kpis.deliveryRatePct}%`],
        ["Shipping Value", kpis.shippingValue],
        ["Carrier Cost", kpis.cost],
        ["Gross Profit", kpis.grossProfit],
        ["Gross Margin %", `${kpis.grossMarginPct}%`],
        ["Declared Value", kpis.declaredValue],
        ["Total Weight (kg)", kpis.totalWeightKg],
        ["Total Packages", kpis.totalPackages],
        ["Avg Transit Days", kpis.avgTransitDays ?? "N/A"],
        ["Unique Senders", kpis.uniqueSenders],
        [],
        ["INBOUND SHIPMENTS"],
        ["Tracking ID", "Date", "Sender", "Carrier", "Service", "Weight (kg)", "Packages", "Shipping Value", "Transit Days", "Delivery Status", "Invoice Status"],
        ...records.shipments.map((s) => [
          s.trackingId,
          formatDateShort(s.shipmentDate),
          s.senderName,
          s.vendor,
          s.serviceMode,
          s.weight,
          s.totalPackages,
          s.totalCost,
          s.transitDays ?? "",
          s.deliveryStatus,
          s.invoiceStatus,
        ]),
      ],
      "Recipient 360° CSV exported"
    );
  };

  const handlePrintReport = () => {
    if (!data) return;
    const { recipient, kpis, health, organization, period: p, remoteArea, insights, records } = data;
    const cur = organization.currency;
    printEntity360Brief({
      title: `${recipient.CompanyName} — Recipient 360° Brief`,
      heading: recipient.CompanyName,
      subtitleLines: [
        `Recipient #${recipient.id} · ${recipient.PersonName || "—"} · ${recipient.Phone || "—"} · ${recipient.Email || "—"}`,
        [recipient.Address, recipient.City, recipient.State, recipient.Zip, recipient.CountryName].filter(Boolean).join(", "),
        remoteArea.isRemoteArea
          ? `Remote Area: ${remoteArea.companies.join(", ") || "Yes"}`
          : "Delivery Zone: Standard Area",
      ].filter(Boolean),
      rightBadge: `${health.segment} · Health ${health.score}/100 (${health.tier})`,
      rightLines: [`Period: ${p.label}`, `Generated: ${formatDateShort(data.generatedAt)}`],
      kpis: [
        { label: "Total Shipments", value: kpis.totalShipments.toLocaleString() },
        { label: "Delivery Success", value: `${kpis.deliveryRatePct}% (${kpis.deliveredCount} deliv)` },
        { label: "Exceptions", value: `${kpis.exceptionCount} (${kpis.exceptionRatePct}%)` },
        { label: "Shipping Value", value: formatMoney(kpis.shippingValue, cur) },
        { label: "Gross Profit", value: `${formatMoney(kpis.grossProfit, cur)} (${kpis.grossMarginPct}%)` },
        { label: "Total Weight", value: `${kpis.totalWeightKg.toFixed(1)} kg` },
        { label: "Avg Transit", value: kpis.avgTransitDays != null ? `${kpis.avgTransitDays} days` : "—" },
        { label: "Unique Senders", value: String(kpis.uniqueSenders) },
      ],
      bullets: { title: "Operational Insights", items: insights },
      tables: [
        {
          title: "Recent Inbound Shipments",
          headers: ["Tracking #", "Date", "Sender", "Carrier", "Weight", "Value", "Transit", "Status"],
          rows: records.shipments.slice(0, 20).map((s) => [
            s.trackingId,
            formatDateShort(s.shipmentDate),
            s.senderName,
            s.vendor,
            `${s.weight} kg`,
            formatMoney(s.totalCost, cur),
            s.transitDays != null ? `${s.transitDays}d` : "—",
            s.deliveryStatus,
          ]),
        },
      ],
    });
  };

  const filteredShipments = useMemo(() => {
    if (!data) return [];
    const q = shipmentSearch.trim().toLowerCase();
    return data.records.shipments.filter(
      (s) =>
        (shipmentStatusFilter === "ALL" || s.deliveryStatus === shipmentStatusFilter) &&
        (shipmentCarrierFilter === "ALL" || s.vendor === shipmentCarrierFilter) &&
        (!q ||
          [s.trackingId, s.invoiceNumber, s.referenceNumber, s.senderName, s.vendor, s.serviceMode].some((v) =>
            (v || "").toLowerCase().includes(q)
          ))
    );
  }, [data, shipmentSearch, shipmentStatusFilter, shipmentCarrierFilter]);

  const availableStatuses = useMemo(
    () => (data ? Array.from(new Set(data.records.shipments.map((s) => s.deliveryStatus).filter(Boolean))).sort() : []),
    [data]
  );

  const availableCarriers = useMemo(
    () => (data ? Array.from(new Set(data.records.shipments.map((s) => s.vendor).filter((v) => v && v !== "—"))).sort() : []),
    [data]
  );

  const filteredSenders = useMemo(() => {
    if (!data) return [];
    const q = senderSearch.trim().toLowerCase();
    if (!q) return data.senders;
    return data.senders.filter(
      (s) => s.name.toLowerCase().includes(q) || s.carriers.some((c) => c.toLowerCase().includes(q))
    );
  }, [data, senderSearch]);

  const shipPager = useClientPagination(
    filteredShipments,
    `${period}|${customFrom}|${customTo}|${shipmentSearch}|${shipmentStatusFilter}|${shipmentCarrierFilter}`
  );
  const senderPager = useClientPagination(filteredSenders, `${period}|${customFrom}|${customTo}|${senderSearch}`);

  if (loading && !data) {
    return (
      <div className={mode === "page" ? "p-2 sm:p-3 max-w-[1600px] mx-auto" : "p-0.5"}>
        <Entity360Skeleton />
      </div>
    );
  }

  if (error || !data) {
    return (
      <Entity360Error
        title="Could not load Recipient 360° profile"
        message={error || "Recipient record not found or inaccessible."}
        onBack={mode === "page" ? () => router.push("/dashboard/recipients") : undefined}
        backLabel="Back to Recipients"
        onRetry={() => refetch(false)}
      />
    );
  }

  const { recipient, organization, health, kpis, deltas, lifetime, remoteArea, profileCompleteness, insights } = data;
  const currency = organization.currency || "PKR";
  const formattedAddress = formatFullAddress(recipient);

  const insightGridClass =
    insights.length === 1
      ? "grid-cols-1"
      : insights.length === 2
        ? "grid-cols-1 sm:grid-cols-2"
        : insights.length === 3
          ? "grid-cols-1 md:grid-cols-3"
          : insights.length === 4
            ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
            : "grid-cols-1 sm:grid-cols-2 xl:grid-cols-3";

  const kpiItems: KpiStripItem[] = [
    {
      label: "Shipments",
      right: <DeltaPill value={deltas.shipmentsPct} />,
      value: kpis.totalShipments.toLocaleString(),
      valueClassName: "text-teal-600 dark:text-teal-400",
      subtext: `LTV: ${lifetime.totalShipments} · ${kpis.totalPackages} pcs`,
    },
    {
      label: "Delivery Rate",
      right: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />,
      value: kpis.totalShipments > 0 ? `${kpis.deliveryRatePct}%` : "—",
      valueClassName:
        kpis.totalShipments === 0
          ? "text-slate-500"
          : kpis.deliveryRatePct >= 85
            ? "text-emerald-600 dark:text-emerald-400"
            : kpis.deliveryRatePct >= 65
              ? "text-amber-600 dark:text-amber-400"
              : "text-rose-600 dark:text-rose-400",
      subtext: `${kpis.deliveredCount} deliv · ${kpis.exceptionCount} exc`,
    },
    {
      label: "Shipping Value",
      right: <DeltaPill value={deltas.shippingValuePct} />,
      value: `${currency} ${formatCompact(kpis.shippingValue)}`,
      valueTitle: formatMoney(kpis.shippingValue, currency),
      subtext: `Avg: ${currency} ${formatCompact(kpis.avgShipmentValue)}`,
    },
    {
      label: "Gross Profit",
      right: <DeltaPill value={deltas.profitPct} />,
      value: `${currency} ${formatCompact(kpis.grossProfit)}`,
      valueTitle: formatMoney(kpis.grossProfit, currency),
      valueClassName:
        kpis.grossProfit >= 0
          ? "text-emerald-600 dark:text-emerald-400"
          : "text-rose-600 dark:text-rose-400",
      subtext: (
        <>
          Margin: <strong className="tabular-nums">{kpis.grossMarginPct}%</strong>
        </>
      ),
    },
    {
      label: "Total Weight",
      right: <DeltaPill value={deltas.weightPct} />,
      value: `${kpis.totalWeightKg.toFixed(1)} kg`,
      subtext: `${kpis.avgWeightKg.toFixed(1)} kg avg · ${kpis.uniqueCarriers} carriers`,
    },
    {
      label: "Avg Transit",
      right: <Clock className="w-3.5 h-3.5 text-slate-400" />,
      value: kpis.avgTransitDays != null ? `${kpis.avgTransitDays}d` : `${kpis.uniqueSenders} Senders`,
      valueTitle:
        kpis.avgTransitDays != null
          ? `Fastest: ${kpis.fastestTransitDays}d · Slowest: ${kpis.slowestTransitDays}d (${kpis.transitSampleCount} tracked)`
          : `${kpis.uniqueSenders} unique senders in period`,
      subtext:
        kpis.avgTransitDays != null
          ? `${kpis.fastestTransitDays}d–${kpis.slowestTransitDays}d (${kpis.transitSampleCount} tracked)`
          : `Lifetime: ${lifetime.uniqueSenders} unique senders`,
    },
  ];

  const shipmentColumns: EntityTableColumn<RecipientShipmentRow>[] = [
    {
      key: "tracking",
      header: "Tracking ID",
      cellClassName: "whitespace-nowrap",
      render: (s) => (
        <Link
          href={`/dashboard/shipments/${s.id}`}
          className="font-bold text-[#0057FF] dark:text-sky-400 hover:underline inline-flex items-center gap-1"
        >
          {s.trackingId}
          <ExternalLink className="w-3 h-3 opacity-60" />
        </Link>
      ),
    },
    {
      key: "date",
      header: "Date",
      cellClassName: "whitespace-nowrap text-slate-600 dark:text-slate-300",
      render: (s) => formatDateShort(s.shipmentDate),
    },
    {
      key: "sender",
      header: "Sender / Customer",
      cellClassName: "font-medium text-slate-900 dark:text-slate-100 max-w-[180px] truncate",
      render: (s) =>
        s.senderCustomerId != null ? (
          <Link
            href={`/dashboard/customers/${s.senderCustomerId}`}
            className="text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1"
            title="Open Customer 360° Profile"
          >
            <span className="truncate">{s.senderName}</span>
            <ExternalLink className="w-3 h-3 opacity-60 shrink-0" />
          </Link>
        ) : (
          s.senderName || "—"
        ),
    },
    {
      key: "carrier",
      header: "Carrier / Service",
      cellClassName: "whitespace-nowrap text-slate-600 dark:text-slate-300",
      render: (s) => (
        <>
          <span className="font-medium">{s.vendor}</span>
          {s.serviceMode !== "—" && <span className="text-[10px] text-slate-400 block">{s.serviceMode}</span>}
        </>
      ),
    },
    {
      key: "weight",
      header: "Weight / Pcs",
      align: "right",
      cellClassName: "whitespace-nowrap",
      render: (s) => (
        <>
          <span className="font-medium">{s.weight.toFixed(1)} kg</span>
          <span className="text-[10px] text-slate-400 block">{s.totalPackages} pcs</span>
        </>
      ),
    },
    {
      key: "value",
      header: "Shipping Value",
      align: "right",
      cellClassName: "whitespace-nowrap font-bold text-slate-900 dark:text-white",
      render: (s) => formatMoney(s.totalCost, currency),
    },
    {
      key: "transit",
      header: "Transit",
      align: "right",
      cellClassName: "whitespace-nowrap text-slate-600 dark:text-slate-300",
      render: (s) => (s.transitDays != null ? `${s.transitDays}d` : "—"),
    },
    {
      key: "delivery",
      header: "Delivery",
      cellClassName: "whitespace-nowrap",
      render: (s) => <StatusBadge kind="delivery" status={s.deliveryStatus} />,
    },
    {
      key: "invoice",
      header: "Invoice",
      cellClassName: "whitespace-nowrap",
      render: (s) => <StatusBadge kind="invoice" status={s.invoiceStatus} />,
    },
  ];

  const senderColumns: EntityTableColumn<RecipientSenderMetric>[] = [
    {
      key: "name",
      header: "Sender / Shipper",
      cellClassName: "font-bold text-slate-900 dark:text-white",
      render: (s) =>
        s.customerId != null ? (
          <Link
            href={`/dashboard/customers/${s.customerId}`}
            className="text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1"
          >
            {s.name}
            <ExternalLink className="w-3 h-3 opacity-60" />
          </Link>
        ) : (
          s.name
        ),
    },
    {
      key: "carriers",
      header: "Carriers Used",
      cellClassName: "text-slate-600 dark:text-slate-300",
      render: (s) => (
        <div className="flex flex-wrap gap-1">
          {s.carriers.length > 0
            ? s.carriers.slice(0, 3).map((c) => (
                <Badge key={c} variant="secondary" className="text-[10px] font-semibold">
                  {c}
                </Badge>
              ))
            : "—"}
        </div>
      ),
    },
    {
      key: "shipments",
      header: "Shipments",
      align: "right",
      cellClassName: "font-semibold",
      render: (s) => (
        <span>
          {s.shipments}{" "}
          <span className="text-[10px] text-slate-400 font-medium">({s.sharePct}%)</span>
        </span>
      ),
    },
    {
      key: "delivery",
      header: "Success Rate",
      align: "right",
      render: (s) => (
        <span
          className={`font-bold ${
            s.deliveryRatePct >= 85
              ? "text-emerald-600 dark:text-emerald-400"
              : s.deliveryRatePct >= 65
                ? "text-amber-600 dark:text-amber-400"
                : "text-rose-600 dark:text-rose-400"
          }`}
        >
          {s.deliveryRatePct}%
        </span>
      ),
    },
    {
      key: "weight",
      header: "Weight",
      align: "right",
      render: (s) => `${s.weight.toFixed(1)} kg`,
    },
    {
      key: "value",
      header: "Value",
      align: "right",
      cellClassName: "font-bold text-emerald-600 dark:text-emerald-400",
      render: (s) => formatMoney(s.value, currency),
    },
    {
      key: "last",
      header: "Last Shipped",
      align: "right",
      cellClassName: "whitespace-nowrap text-slate-500",
      render: (s) => formatDateShort(s.lastShippedAt),
    },
  ];

  const contactRows = [
    { icon: Building2, label: "Company Name", value: recipient.CompanyName },
    { icon: User, label: "Contact Person", value: recipient.PersonName },
    { icon: Phone, label: "Phone Number", value: recipient.Phone },
    { icon: Mail, label: "Email Address", value: recipient.Email },
    { icon: Globe, label: "Country", value: recipient.CountryName || recipient.Country },
    {
      icon: MapPin,
      label: "State / City / ZIP",
      value: [recipient.State, recipient.City, recipient.Zip].filter(Boolean).join(", "),
    },
    { icon: MapPin, label: "Street Address", value: recipient.Address, full: true },
  ];

  return (
    <div
      className={
        mode === "page"
          ? "p-2 sm:p-3 lg:p-4 w-full max-w-[1600px] mx-auto space-y-2.5 bg-white dark:bg-zinc-900 min-h-screen"
          : "space-y-2.5"
      }
    >
      <Entity360TopBar
        breadcrumb={`Recipient 360° · #${recipient.id}`}
        leftButton={
          mode === "page" ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.push("/dashboard/recipients")}
              className={BTN_CLS}
            >
              <ArrowLeft className="w-3.5 h-3.5 mr-1" /> Recipients
            </Button>
          ) : (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                onCloseModal?.();
                router.push(`/dashboard/recipients/${recipient.id}`);
              }}
              className={BTN_CLS}
            >
              <ExternalLink className="w-3.5 h-3.5 mr-1" /> Open Full 360° Page
            </Button>
          )
        }
        actions={
          <>
            <SegmentedSwitch size="sm" value={period} onChange={setPeriod} options={PERIOD_OPTIONS} />
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetch(true)}
              disabled={refreshing}
              className="h-8 w-8 p-0 rounded-lg"
              title="Refresh Intelligence"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleRecheckRemote}
              disabled={checkingRemote}
              className={BTN_CLS}
              title="Re-check recipient location against uploaded carrier remote area tables"
            >
              <Radar className={`w-3.5 h-3.5 mr-1 ${checkingRemote ? "animate-spin" : ""}`} />
              Check Remote
            </Button>
            <Button variant="outline" size="sm" onClick={handleExportCsv} className={BTN_CLS}>
              <Download className="w-3.5 h-3.5 mr-1" />
              CSV
            </Button>
            <Button variant="outline" size="sm" onClick={handlePrintReport} className={BTN_CLS}>
              <Printer className="w-3.5 h-3.5 mr-1" />
              Print
            </Button>
            <Link href="/dashboard/add-shipment">
              <Button size="sm" className="h-8 px-3 text-xs font-semibold rounded-lg bg-[#0057FF] hover:bg-[#0046CC] text-white">
                <PlusCircle className="w-3.5 h-3.5 mr-1" /> New Shipment
              </Button>
            </Link>
          </>
        }
      />

      {period === "custom" && (
        <div className="flex flex-wrap items-center justify-end gap-2 px-3 py-2 rounded-lg border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-900/60">
          <span className="text-[11px] font-semibold text-slate-500">Custom Range:</span>
          <Input
            type="date"
            value={customFrom}
            onChange={(e) => setCustomFrom(e.target.value)}
            className="h-7 w-36 text-xs rounded-md"
          />
          <span className="text-xs text-slate-400">to</span>
          <Input
            type="date"
            value={customTo}
            onChange={(e) => setCustomTo(e.target.value)}
            className="h-7 w-36 text-xs rounded-md"
          />
        </div>
      )}

      <Entity360Hero
        gradientClassName={
          remoteArea.isRemoteArea
            ? "bg-gradient-to-br from-rose-50/85 via-white to-amber-50/70 dark:from-rose-950/35 dark:via-zinc-900 dark:to-amber-950/20 border-rose-200/80 dark:border-rose-900/50"
            : "bg-gradient-to-br from-emerald-50/80 via-white to-teal-50/70 dark:from-emerald-950/30 dark:via-zinc-900 dark:to-teal-950/25"
        }
        avatarClassName={
          remoteArea.isRemoteArea
            ? "bg-gradient-to-br from-rose-600 to-amber-600 font-black text-base sm:text-lg shadow-rose-500/20"
            : "bg-gradient-to-br from-emerald-600 to-teal-600 font-black text-base sm:text-lg shadow-emerald-500/20"
        }
        avatar={getInitials(recipient.CompanyName)}
        healthLabel="Delivery Health"
        healthScore={health.score}
        healthTier={health.tier}
        titleRow={
          <>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight truncate">
              {recipient.CompanyName}
            </h1>
            {remoteArea.isRemoteArea ? (
              <Badge className="border text-[11px] font-bold bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800">
                <AlertTriangle className="w-3 h-3 mr-1" />
                Remote Area{remoteArea.companies.length > 0 ? `: ${remoteArea.companies.join(", ")}` : ""}
              </Badge>
            ) : (
              <Badge className="border text-[11px] font-bold bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800">
                <CheckCircle2 className="w-3 h-3 mr-1" />
                Standard Area
              </Badge>
            )}
            <Badge variant="outline" className={`text-[11px] font-bold ${SEGMENT_STYLES[health.segment] || ""}`}>
              <Sparkles className="w-3 h-3 mr-1" />
              {health.segment}
            </Badge>
            {kpis.orgRank != null && (
              <Badge
                variant="secondary"
                className="text-[11px] font-bold bg-white/90 dark:bg-zinc-800 border border-slate-200/80 dark:border-zinc-700"
              >
                <Award className="w-3 h-3 mr-1 text-amber-500" />
                Rank #{kpis.orgRank} of {kpis.orgRecipientCount}
              </Badge>
            )}
          </>
        }
        metaRow={
          <>
            {recipient.PersonName && (
              <span className="inline-flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-slate-400" />
                {recipient.PersonName}
              </span>
            )}
            {recipient.Phone && (
              <button
                type="button"
                onClick={() => copyToClipboard("Phone", recipient.Phone)}
                className="inline-flex items-center gap-1.5 hover:text-teal-600 dark:hover:text-teal-400 cursor-pointer"
              >
                <Phone className="w-3.5 h-3.5 text-slate-400" />
                {recipient.Phone}
                <Copy className="w-3 h-3 opacity-50" />
              </button>
            )}
            {recipient.Email && (
              <button
                type="button"
                onClick={() => copyToClipboard("Email", recipient.Email)}
                className="inline-flex items-center gap-1.5 hover:text-teal-600 dark:hover:text-teal-400 cursor-pointer"
              >
                <Mail className="w-3.5 h-3.5 text-slate-400" />
                {recipient.Email}
                <Copy className="w-3 h-3 opacity-50" />
              </button>
            )}
            <button
              type="button"
              onClick={() => copyToClipboard("Shipping Address", formattedAddress)}
              className="inline-flex items-center gap-1.5 hover:text-teal-600 dark:hover:text-teal-400 cursor-pointer"
              title="Click to copy full shipping address"
            >
              <MapPin className="w-3.5 h-3.5 text-slate-400" />
              {[recipient.City, recipient.Zip, recipient.CountryName].filter(Boolean).join(", ") || "Location not set"}
              <Copy className="w-3 h-3 opacity-50" />
            </button>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              Last shipment:{" "}
              <strong className="text-slate-800 dark:text-slate-100">
                {formatRelativeDays(lifetime.daysSinceLastShipment)}
              </strong>
            </span>
          </>
        }
        healthDetails={
          <>
            <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
              Delivery Risk:{" "}
              <span
                className={
                  health.riskLevel === "Low"
                    ? "text-emerald-600 dark:text-emerald-400"
                    : health.riskLevel === "Medium"
                      ? "text-amber-600 dark:text-amber-400"
                      : "text-rose-600 dark:text-rose-400"
                }
              >
                {health.riskLevel}
              </span>
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Share: <strong className="tabular-nums">{kpis.shipmentSharePct}%</strong> of org vol
            </p>
            {onEditRecipient && (
              <button
                type="button"
                onClick={() => onEditRecipient(recipient)}
                className="block ml-auto mt-1 text-[11px] font-bold text-teal-600 dark:text-teal-400 hover:underline cursor-pointer"
              >
                Edit Profile →
              </button>
            )}
          </>
        }
      />

      <Entity360KpiStrip items={kpiItems} />

      <Tabs defaultValue="overview" className="w-full space-y-2.5">
        <div className="overflow-x-auto pb-0.5">
          <TabsList className="h-9 bg-slate-100 dark:bg-zinc-800/80 p-0.5 rounded-lg border border-slate-200/80 dark:border-zinc-700/80 w-max sm:w-auto">
            <TabsTrigger value="overview" className="px-3.5 text-xs font-bold rounded-lg">
              <BarChart3 className="w-3.5 h-3.5 mr-1.5" />
              Overview &amp; BI
            </TabsTrigger>
            <TabsTrigger value="shipments" className="px-3.5 text-xs font-bold rounded-lg">
              <Truck className="w-3.5 h-3.5 mr-1.5" />
              Shipments ({kpis.totalShipments})
            </TabsTrigger>
            <TabsTrigger value="senders" className="px-3.5 text-xs font-bold rounded-lg">
              <Users className="w-3.5 h-3.5 mr-1.5" />
              Senders &amp; Carriers ({kpis.uniqueSenders})
            </TabsTrigger>
            <TabsTrigger value="address" className="px-3.5 text-xs font-bold rounded-lg">
              <ShieldCheck className="w-3.5 h-3.5 mr-1.5" />
              Address &amp; Remote
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="overview" className="space-y-2.5 mt-0">
          {insights.length > 0 && (
            <div className={`grid ${insightGridClass} gap-2 items-stretch`}>
              {insights.map((ins) => {
                const Icon = INSIGHT_ICONS[ins.severity];
                return (
                  <div
                    key={ins.id}
                    className={`h-full rounded-lg border px-2.5 py-2 flex items-start gap-2 ${INSIGHT_STYLES[ins.severity]}`}
                  >
                    <Icon className="w-4 h-4 mt-0.5 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold truncate">{ins.title}</p>
                        {ins.metric && (
                          <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-white/70 dark:bg-black/25 shrink-0 tabular-nums">
                            {ins.metric}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] opacity-90 mt-0.5 leading-snug">{ins.description}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-2.5 items-stretch">
            <SectionCard className="xl:col-span-8 h-full" contentClassName="h-full">
              <RecipientVolumeTrendChart data={data.timeSeries} currency={currency} />
            </SectionCard>
            <HealthScoreDriversCard
              className="xl:col-span-4"
              score={health.score}
              factors={health.factors}
              footer={
                <div className="pt-3 border-t border-slate-100 dark:border-zinc-800 grid grid-cols-2 gap-2 text-[11px]">
                  <div className="rounded-lg bg-slate-50 dark:bg-zinc-800/60 p-2">
                    <span className="text-slate-400 block">Delivery Cadence</span>
                    <span className="font-bold text-slate-800 dark:text-slate-100">
                      {lifetime.avgDeliveryCadenceDays != null ? `Every ${lifetime.avgDeliveryCadenceDays}d` : "—"}
                    </span>
                  </div>
                  <div className="rounded-lg bg-slate-50 dark:bg-zinc-800/60 p-2">
                    <span className="text-slate-400 block">Next Expected</span>
                    <span className="font-bold text-slate-800 dark:text-slate-100">
                      {formatDateShort(lifetime.nextExpectedDeliveryDate)}
                    </span>
                  </div>
                </div>
              }
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-stretch">
            <SectionCard className="md:col-span-6 xl:col-span-4 h-full" contentClassName="h-full">
              <RecipientStatusDonutChart
                title="Delivery Status Mix"
                items={data.breakdowns.deliveryStatuses}
                variant="delivery"
                currency={currency}
              />
            </SectionCard>
            <SectionCard className="md:col-span-6 xl:col-span-4 h-full" contentClassName="h-full">
              <RecipientStatusDonutChart
                title="Invoice Status Mix"
                items={data.breakdowns.invoiceStatuses}
                variant="invoice"
                currency={currency}
              />
            </SectionCard>
            <SectionCard className="md:col-span-12 xl:col-span-4 h-full" contentClassName="h-full space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">Remote &amp; Profile Status</h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Last-mile delivery readiness</p>
                </div>
                <Badge
                  className={`text-[10px] font-bold ${
                    remoteArea.isRemoteArea
                      ? "bg-rose-100 text-rose-800 dark:bg-rose-950/50 dark:text-rose-300"
                      : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
                  }`}
                >
                  {remoteArea.isRemoteArea ? "Remote" : "Standard"}
                </Badge>
              </div>
              <div className="space-y-2 text-xs">
                <div className="rounded-lg bg-slate-50 dark:bg-zinc-800/60 p-2.5">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Affected Carriers</span>
                  {remoteArea.isRemoteArea && remoteArea.companies.length > 0 ? (
                    <div className="flex flex-wrap gap-1">
                      {remoteArea.companies.map((c) => (
                        <Badge key={c} variant="destructive" className="text-[10px]">
                          {c}
                        </Badge>
                      ))}
                    </div>
                  ) : remoteArea.isRemoteArea ? (
                    <span className="text-amber-600 dark:text-amber-400 font-semibold">
                      Flagged remote (re-check to list carriers)
                    </span>
                  ) : (
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                      No remote delivery surcharges detected
                    </span>
                  )}
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Address Completeness</span>
                    <span className="font-extrabold tabular-nums text-slate-900 dark:text-white">
                      {profileCompleteness.score}% ({profileCompleteness.completedCount}/{profileCompleteness.totalCount})
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        profileCompleteness.score >= 85
                          ? "bg-emerald-500"
                          : profileCompleteness.score >= 60
                            ? "bg-amber-500"
                            : "bg-rose-500"
                      }`}
                      style={{ width: `${Math.max(4, profileCompleteness.score)}%` }}
                    />
                  </div>
                  {profileCompleteness.missingCritical.length > 0 && (
                    <p className="text-[10px] text-amber-600 dark:text-amber-400">
                      Missing: {profileCompleteness.missingCritical.join(", ")}
                    </p>
                  )}
                </div>
              </div>
            </SectionCard>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 items-stretch">
            <SectionCard className="h-full" contentClassName="h-full space-y-2">
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">Top Senders / Shippers</h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {data.senders.length} unique sender{data.senders.length === 1 ? "" : "s"} shipping to this recipient
                </p>
              </div>
              {data.senders.length === 0 ? (
                <div className="py-8 text-center rounded-xl border border-dashed border-slate-200 dark:border-zinc-700 text-xs text-slate-400">
                  No senders recorded yet.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-zinc-800">
                  {data.senders.slice(0, 5).map((s) => (
                    <div key={s.name} className="py-1.5 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        {s.customerId != null ? (
                          <Link
                            href={`/dashboard/customers/${s.customerId}`}
                            className="font-bold text-indigo-600 dark:text-indigo-400 hover:underline truncate inline-flex items-center gap-1"
                          >
                            <span className="truncate">{s.name}</span>
                            <ExternalLink className="w-3 h-3 opacity-60 shrink-0" />
                          </Link>
                        ) : (
                          <p className="font-bold text-slate-900 dark:text-white truncate">{s.name}</p>
                        )}
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {s.carriers.slice(0, 2).join(", ") || "—"} · Last: {formatDateShort(s.lastShippedAt)}
                        </p>
                      </div>
                      <div className="text-right shrink-0 tabular-nums">
                        <p className="font-extrabold text-slate-900 dark:text-white">
                          {s.shipments} shpmt ({s.sharePct}%)
                        </p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400">
                          {currency} {formatCompact(s.value)} · {s.weight.toFixed(1)}kg
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>

            <SectionCard className="h-full" contentClassName="h-full flex flex-col justify-between">
              <BreakdownMixBars
                title="Carrier Performance Mix"
                subtitle="Shipment count and value by carrier partner"
                items={data.breakdowns.carriers}
                currency={currency}
                maxItems={5}
              />
            </SectionCard>
          </div>
        </TabsContent>

        <TabsContent value="shipments" className="space-y-2.5 mt-0">
          <TableCard
            header={
              <>
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">Inbound Shipment History</h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {filteredShipments.length} shipment{filteredShipments.length === 1 ? "" : "s"} in {data.period.label}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <SearchField
                    value={shipmentSearch}
                    onChange={setShipmentSearch}
                    placeholder="Search tracking, sender, carrier..."
                  />
                  <select
                    value={shipmentStatusFilter}
                    onChange={(e) => setShipmentStatusFilter(e.target.value)}
                    className="h-8 px-2.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-slate-800 dark:text-slate-200"
                  >
                    <option value="ALL">All Statuses</option>
                    {availableStatuses.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                  <select
                    value={shipmentCarrierFilter}
                    onChange={(e) => setShipmentCarrierFilter(e.target.value)}
                    className="h-8 px-2.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-slate-800 dark:text-slate-200"
                  >
                    <option value="ALL">All Carriers</option>
                    {availableCarriers.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            }
          >
            <EntityTable
              rows={filteredShipments}
              columns={shipmentColumns}
              rowKey={(s) => s.id}
              pager={shipPager}
              entityName="shipments"
              emptyContent={
                <>
                  <Package className="w-8 h-8 mx-auto mb-2 opacity-40" />
                  No shipments match your filter.
                </>
              }
            />
          </TableCard>
        </TabsContent>

        <TabsContent value="senders" className="space-y-2.5 mt-0">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
            <SectionCard contentClassName="space-y-2">
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">Carrier Utilization</h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Shipping value delivered to this recipient by carrier
                </p>
              </div>
              <CarrierVolumeChart items={data.breakdowns.carriers} currency={currency} />
            </SectionCard>
            <SectionCard>
              <BreakdownMixBars
                title="Service Modes"
                subtitle="Express, economy, or priority preference"
                items={data.breakdowns.serviceModes}
                currency={currency}
                maxItems={6}
              />
            </SectionCard>
            <SectionCard>
              <BreakdownMixBars
                title="Shipping Modes"
                subtitle="Air, sea, courier, or ground mix"
                items={data.breakdowns.shippingModes}
                currency={currency}
                maxItems={6}
              />
            </SectionCard>
            <SectionCard>
              <BreakdownMixBars
                title="Packaging Types"
                subtitle="Boxes, envelopes, pallets, or custom packs"
                items={data.breakdowns.packagingTypes}
                currency={currency}
                maxItems={6}
              />
            </SectionCard>
          </div>

          <TableCard
            header={
              <>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-teal-600" />
                  Senders Directory ({filteredSenders.length})
                </h4>
                <SearchField
                  value={senderSearch}
                  onChange={setSenderSearch}
                  placeholder="Search sender or carrier..."
                />
              </>
            }
          >
            <EntityTable
              rows={filteredSenders}
              columns={senderColumns}
              rowKey={(s) => s.name}
              pager={senderPager}
              entityName="senders"
              emptyContent="No senders match your search."
            />
          </TableCard>
        </TabsContent>

        <TabsContent value="address" className="space-y-2.5 mt-0">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-2.5">
            <SectionCard className="lg:col-span-2" contentClassName="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-teal-600" />
                  Contact &amp; Delivery Address
                </h4>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => copyToClipboard("Shipping Label Address", formattedAddress)}
                    className="h-7 text-xs font-semibold"
                  >
                    <Copy className="w-3 h-3 mr-1" />
                    Copy Full Label
                  </Button>
                  {onEditRecipient && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => onEditRecipient(recipient)}
                      className="h-7 text-xs font-semibold"
                    >
                      Edit Details
                    </Button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                {contactRows.map((row) => (
                  <div
                    key={row.label}
                    className={`${row.full ? "sm:col-span-2 " : ""}rounded-lg border border-slate-100 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-900/50 px-3 py-2 flex items-start justify-between gap-2`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <row.icon className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{row.label}</p>
                        <p className={`text-xs sm:text-sm font-semibold text-slate-900 dark:text-white mt-0.5 ${row.full ? "" : "truncate"}`}>
                          {row.value || "Not specified"}
                        </p>
                      </div>
                    </div>
                    {row.value && (
                      <button
                        type="button"
                        onClick={() => copyToClipboard(row.label, row.value)}
                        className="p-1 text-slate-400 hover:text-teal-600 cursor-pointer shrink-0"
                        title={`Copy ${row.label}`}
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-zinc-800">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    Address &amp; Last-Mile Completeness Checklist
                  </p>
                  <Badge variant="outline" className="text-[10px] font-black tabular-nums">
                    {profileCompleteness.score}% Complete
                  </Badge>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {profileCompleteness.fields.map((f) => (
                    <div
                      key={f.key}
                      className={`rounded-lg border px-2 py-1.5 text-[11px] flex items-center gap-1.5 ${
                        f.filled
                          ? "border-emerald-200/80 bg-emerald-50/60 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/20 dark:text-emerald-300"
                          : f.critical
                            ? "border-amber-200/80 bg-amber-50/60 text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/20 dark:text-amber-300"
                            : "border-slate-200/80 bg-slate-50/60 text-slate-500 dark:border-zinc-800 dark:bg-zinc-900/40 dark:text-slate-400"
                      }`}
                    >
                      {f.filled ? (
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span className="truncate font-semibold">{f.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            </SectionCard>

            <div className="space-y-2.5">
              <SectionCard contentClassName="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Radar className="w-4 h-4 text-rose-600" />
                    Remote Area Surcharge
                  </h4>
                  <Badge
                    className={`text-[10px] font-bold ${
                      remoteArea.isRemoteArea
                        ? "bg-rose-100 text-rose-800 dark:bg-rose-950/50 dark:text-rose-300"
                        : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
                    }`}
                  >
                    {remoteArea.isRemoteArea ? "Remote" : "Standard"}
                  </Badge>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                  Checked against your organization&apos;s uploaded carrier remote-area lists using delivery scope (destination city &amp; postal code).
                </p>
                {remoteArea.isRemoteArea && remoteArea.companies.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {remoteArea.companies.map((c) => (
                      <Badge key={c} variant="destructive" className="text-[11px] font-bold">
                        {c}
                      </Badge>
                    ))}
                  </div>
                )}
                <div className="flex flex-wrap gap-2 pt-1">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleRecheckRemote}
                    disabled={checkingRemote}
                    className="h-8 text-xs font-semibold flex-1"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 mr-1 ${checkingRemote ? "animate-spin" : ""}`} />
                    {checkingRemote ? "Checking..." : "Re-check Status"}
                  </Button>
                  <Link href="/tools/remote-area-lookup" className="flex-1">
                    <Button size="sm" variant="secondary" className="h-8 text-xs font-semibold w-full">
                      Open Lookup <ExternalLink className="w-3 h-3 ml-1" />
                    </Button>
                  </Link>
                </div>
              </SectionCard>

              <SectionCard contentClassName="space-y-1.5">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 mb-1">
                  <Calendar className="w-4 h-4 text-violet-600" />
                  Relationship Lifecycle
                </h4>
                <KeyValueRows
                  rows={[
                    ["Added On", formatDateShort(recipient.createdAt)],
                    ["First Shipment", formatDateShort(lifetime.firstShipmentDate)],
                    ["Last Shipment", formatDateShort(lifetime.lastShipmentDate)],
                    ["Avg Cadence", lifetime.avgDeliveryCadenceDays != null ? `Every ${lifetime.avgDeliveryCadenceDays} days` : "—"],
                    ["Lifetime Shipments", lifetime.totalShipments.toLocaleString(), "font-bold"],
                    ["Lifetime Weight", `${lifetime.totalWeightKg.toFixed(1)} kg`, "font-bold"],
                    ["Lifetime Value", formatMoney(lifetime.totalShippingValue, currency), "font-bold"],
                  ]}
                />
              </SectionCard>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
