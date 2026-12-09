"use client";

import { useEffect, useState } from "react";
import {
  Activity,
  ArrowUpRight,
  Award,
  BarChart3,
  Bot,
  CheckCircle2,
  Clock,
  DollarSign,
  Globe2,
  Loader2,
  PackageCheck,
  ShieldCheck,
  Star,
  TrendingUp,
  Truck,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { convertCurrency, formatMoney } from "@/lib/marketplace/currency";
import { getShipmentStageLabel, type DashboardAnalytics, type MarketplaceStats } from "@/lib/marketplace/types";

type AutomationStatus = {
  summary: {
    openNoQuotes: number;
    expiringSoon: number;
    inactiveVendorCount: number;
  };
  logs: {
    id: string;
    action: string;
    actorEmail: string | null;
    createdAt: string;
  }[];
};

export default function MarketplaceDashboard({
  stats,
  analytics,
  displayCurrency,
  isSuperAdmin = false,
  onSelectInquiry,
  onOpenBoard,
}: {
  stats: MarketplaceStats;
  analytics?: DashboardAnalytics;
  displayCurrency: string;
  isSuperAdmin?: boolean;
  onSelectInquiry: (inquiryId: number) => void;
  onOpenBoard: () => void;
}) {
  const [automation, setAutomation] = useState<AutomationStatus | null>(null);
  const [runningSweep, setRunningSweep] = useState(false);

  useEffect(() => {
    if (!isSuperAdmin) return;
    fetch("/api/marketplace/automation", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.success) setAutomation({ summary: d.summary, logs: d.logs || [] });
      })
      .catch(() => {});
  }, [isSuperAdmin]);

  const handleRunAutomationSweep = async () => {
    setRunningSweep(true);
    try {
      const res = await fetch("/api/marketplace/automation", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Automation sweep failed.");
        return;
      }
      toast.success(
        `Sweep complete: ${data.expiredUpdated} expired, ${data.followUpRemindersSent} reminders sent, ${data.inactiveVendorsDetected} inactive providers flagged.`
      );
      const refresh = await fetch("/api/marketplace/automation", { cache: "no-store" });
      if (refresh.ok) {
        const d = await refresh.json();
        if (d?.success) setAutomation({ summary: d.summary, logs: d.logs || [] });
      }
    } catch {
      toast.error("Unable to run automation sweep.");
    } finally {
      setRunningSweep(false);
    }
  };
  const convertedFreightValue = convertCurrency(
    stats.totalFreightValueUsd,
    "USD",
    displayCurrency
  );

  const kpiCards = [
    {
      label: "Total Shipping RFQs",
      value: stats.totalInquiries.toLocaleString(),
      sub: "All verified inquiries",
      icon: Activity,
      tone: "from-blue-50/90 via-white to-white dark:from-blue-950/30 dark:via-zinc-900 dark:to-zinc-900 border-blue-200/80 dark:border-blue-900/50",
      iconColor: "text-[#0057FF]",
    },
    {
      label: "Open RFQs",
      value: stats.openInquiries.toLocaleString(),
      sub: "Accepting live quotes",
      icon: TrendingUp,
      tone: "from-emerald-50/90 via-white to-white dark:from-emerald-950/30 dark:via-zinc-900 dark:to-zinc-900 border-emerald-200/80 dark:border-emerald-900/50",
      iconColor: "text-emerald-600",
    },
    {
      label: "Pending Quotations",
      value: stats.pendingQuotations.toLocaleString(),
      sub: "Open RFQs awaiting 1st bid",
      icon: Clock,
      tone: "from-amber-50/90 via-white to-white dark:from-amber-950/30 dark:via-zinc-900 dark:to-zinc-900 border-amber-200/80 dark:border-amber-900/50",
      iconColor: "text-amber-600",
    },
    {
      label: "Received Quotations",
      value: stats.totalQuotes.toLocaleString(),
      sub: "Competitive provider bids",
      icon: BarChart3,
      tone: "from-indigo-50/90 via-white to-white dark:from-indigo-950/30 dark:via-zinc-900 dark:to-zinc-900 border-indigo-200/80 dark:border-indigo-900/50",
      iconColor: "text-indigo-600",
    },
    {
      label: "Registered Providers",
      value: stats.totalVendors.toLocaleString(),
      sub: "Global logistics partners",
      icon: Truck,
      tone: "from-sky-50/90 via-white to-white dark:from-sky-950/30 dark:via-zinc-900 dark:to-zinc-900 border-sky-200/80 dark:border-sky-900/50",
      iconColor: "text-sky-600",
    },
    {
      label: "Verified Providers",
      value: stats.verifiedVendors.toLocaleString(),
      sub: `${stats.totalVendors > 0 ? Math.round((stats.verifiedVendors / stats.totalVendors) * 100) : 0}% KYC & email verified`,
      icon: ShieldCheck,
      tone: "from-violet-50/90 via-white to-white dark:from-violet-950/30 dark:via-zinc-900 dark:to-zinc-900 border-violet-200/80 dark:border-violet-900/50",
      iconColor: "text-violet-600",
    },
    {
      label: "Active Customers",
      value: stats.activeCustomers.toLocaleString(),
      sub: "Exporters, importers & B2C",
      icon: Users,
      tone: "from-cyan-50/90 via-white to-white dark:from-cyan-950/30 dark:via-zinc-900 dark:to-zinc-900 border-cyan-200/80 dark:border-cyan-900/50",
      iconColor: "text-cyan-600",
    },
    {
      label: "Awarded Shipments",
      value: stats.activeShipments.toLocaleString(),
      sub: "Matched & in execution",
      icon: Award,
      tone: "from-teal-50/90 via-white to-white dark:from-teal-950/30 dark:via-zinc-900 dark:to-zinc-900 border-teal-200/80 dark:border-teal-900/50",
      iconColor: "text-teal-600",
    },
    {
      label: "Completed Shipments",
      value: stats.completedShipments.toLocaleString(),
      sub: "Delivered milestones",
      icon: PackageCheck,
      tone: "from-lime-50/90 via-white to-white dark:from-lime-950/30 dark:via-zinc-900 dark:to-zinc-900 border-lime-200/80 dark:border-lime-900/50",
      iconColor: "text-lime-700",
    },
    {
      label: "Total Freight Value",
      value: formatMoney(convertedFreightValue, displayCurrency),
      sub: "Awarded contract volume",
      icon: DollarSign,
      tone: "from-emerald-50/90 via-white to-white dark:from-emerald-950/30 dark:via-zinc-900 dark:to-zinc-900 border-emerald-200/80 dark:border-emerald-900/50",
      iconColor: "text-emerald-700",
    },
    {
      label: "Countries Connected",
      value: stats.countriesCovered.toLocaleString(),
      sub: "Origin & destination hubs",
      icon: Globe2,
      tone: "from-purple-50/90 via-white to-white dark:from-purple-950/30 dark:via-zinc-900 dark:to-zinc-900 border-purple-200/80 dark:border-purple-900/50",
      iconColor: "text-purple-600",
    },
    {
      label: "Avg Quotes / RFQ",
      value: stats.avgQuotesPerRfq.toFixed(1),
      sub: "Marketplace liquidity",
      icon: CheckCircle2,
      tone: "from-rose-50/90 via-white to-white dark:from-rose-950/30 dark:via-zinc-900 dark:to-zinc-900 border-rose-200/80 dark:border-rose-900/50",
      iconColor: "text-rose-600",
    },
  ];

  const monthlyTrends = analytics?.monthlyTrends ?? [];
  const maxTrendVal = Math.max(
    1,
    ...monthlyTrends.flatMap((m) => [m.rfqs, m.quotes, m.awarded])
  );
  const maxCountryCount = Math.max(
    1,
    ...(analytics?.countryBreakdown ?? []).map((c) => c.count)
  );

  return (
    <div className="space-y-6">
      {/* 12 Real-Time DB KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
        {kpiCards.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className={`rounded-2xl border bg-gradient-to-br ${kpi.tone} p-4 shadow-2xs transition-all hover:shadow-sm`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 truncate">
                  {kpi.label}
                </span>
                <Icon className={`w-4 h-4 shrink-0 ${kpi.iconColor}`} />
              </div>
              <p className="font-display text-xl sm:text-2xl font-extrabold text-[#0B1F3A] dark:text-white tabular-nums mt-2 truncate">
                {kpi.value}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 truncate">
                {kpi.sub}
              </p>
            </div>
          );
        })}
      </div>

      {/* Charts Row: Monthly Trends + Service-Mode Distribution + Country Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Monthly RFQ & Shipment Trends */}
        <div className="lg:col-span-5 rounded-2xl border border-blue-200/70 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#0B1F3A] dark:text-white">
                Monthly RFQ &amp; Shipment Trends
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                RFQs published vs. quotes &amp; awarded shipments
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-semibold">
              <span className="inline-flex items-center gap-1 text-[#0057FF]">
                <span className="w-2 h-2 rounded-full bg-[#0057FF]" /> RFQs
              </span>
              <span className="inline-flex items-center gap-1 text-emerald-600">
                <span className="w-2 h-2 rounded-full bg-emerald-500" /> Awarded
              </span>
              <span className="inline-flex items-center gap-1 text-amber-600">
                <span className="w-2 h-2 rounded-full bg-amber-500" /> Quotes
              </span>
            </div>
          </div>

          {monthlyTrends.length === 0 ? (
            <p className="text-xs text-slate-400 py-10 text-center">
              No monthly activity recorded yet.
            </p>
          ) : (
            <div className="grid grid-cols-6 sm:grid-cols-12 gap-1.5 items-end h-44 pt-4">
              {monthlyTrends.map((m) => (
                <div key={m.month} className="flex flex-col items-center gap-1.5 h-full justify-end min-w-0">
                  <div className="w-full flex items-end justify-center gap-0.5 sm:gap-1 h-32">
                    <div
                      title={`RFQs: ${m.rfqs}`}
                      style={{ height: `${Math.max(8, (m.rfqs / maxTrendVal) * 100)}%` }}
                      className="w-1.5 sm:w-2 rounded-t bg-[#0057FF] transition-all"
                    />
                    <div
                      title={`Awarded: ${m.awarded}`}
                      style={{ height: `${Math.max(6, (m.awarded / maxTrendVal) * 100)}%` }}
                      className="w-1.5 sm:w-2 rounded-t bg-emerald-500 transition-all"
                    />
                    <div
                      title={`Quotes: ${m.quotes}`}
                      style={{ height: `${Math.max(6, (m.quotes / maxTrendVal) * 100)}%` }}
                      className="w-1.5 sm:w-2 rounded-t bg-amber-400 transition-all"
                    />
                  </div>
                  <span className="text-[9px] sm:text-[10px] font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {m.month}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Service-Mode Distribution */}
        <div className="lg:col-span-4 rounded-2xl border border-blue-200/70 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 shadow-2xs space-y-4">
          <div>
            <h3 className="text-sm font-bold text-[#0B1F3A] dark:text-white">
              Service-Mode Distribution
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Live share by freight &amp; logistics mode
            </p>
          </div>
          <div className="space-y-3">
            {(analytics?.modeDistribution ?? []).length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">No mode data yet.</p>
            ) : (
              analytics!.modeDistribution.map((item) => (
                <div key={item.mode} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#0B1F3A] dark:text-slate-200 truncate">
                      {item.label}
                    </span>
                    <span className="font-bold text-[#0057FF] dark:text-sky-400 tabular-nums">
                      {item.count} ({item.pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                    <div
                      style={{ width: `${item.pct}%` }}
                      className="h-full rounded-full bg-gradient-to-r from-[#0057FF] to-sky-400"
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Country-Wise Analytics */}
        <div className="lg:col-span-3 rounded-2xl border border-blue-200/70 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 shadow-2xs space-y-4">
          <div>
            <h3 className="text-sm font-bold text-[#0B1F3A] dark:text-white">
              Country-Wise Analytics
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Top active trade hubs
            </p>
          </div>
          <div className="space-y-2.5">
            {(analytics?.countryBreakdown ?? []).length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">No country data yet.</p>
            ) : (
              analytics!.countryBreakdown.map((c) => (
                <div key={c.country} className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-[#0B1F3A] dark:text-slate-200 truncate">
                    {c.country}
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="w-16 h-1.5 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                      <div
                        style={{ width: `${(c.count / maxCountryCount) * 100}%` }}
                        className="h-full rounded-full bg-violet-500"
                      />
                    </div>
                    <span className="font-bold tabular-nums text-slate-600 dark:text-slate-300 w-6 text-right">
                      {c.count}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Top Providers + 4 Live Activity Feeds */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Top Performing Providers */}
        <div className="rounded-2xl border border-blue-200/70 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 shadow-2xs flex flex-col gap-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Top Performing Providers
          </h3>
          <div className="flex-1 flex flex-col justify-between gap-2">
            {(analytics?.topProviders ?? []).slice(0, 6).map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-2 text-xs py-0.5">
                <div className="min-w-0">
                  <p className="font-bold text-[#0B1F3A] dark:text-white truncate">
                    {p.companyName}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">
                    {p.country} · {p.completedShipments.toLocaleString()} jobs
                  </p>
                </div>
                <span className="inline-flex items-center gap-0.5 font-bold text-amber-600 shrink-0">
                  <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                  {p.rating.toFixed(1)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Recent RFQ Activities */}
        <div className="rounded-2xl border border-blue-200/70 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 shadow-2xs flex flex-col gap-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Recent RFQ Activities
          </h3>
          <div className="flex-1 flex flex-col justify-between gap-1.5">
            {(analytics?.recentActivities ?? []).slice(0, 6).map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => {
                  onSelectInquiry(a.id);
                  onOpenBoard();
                }}
                className="w-full text-left flex items-center justify-between gap-2 rounded-lg p-1.5 hover:bg-blue-50/70 dark:hover:bg-zinc-800/70 transition-colors cursor-pointer text-xs"
              >
                <div className="min-w-0">
                  <p className="font-mono font-bold text-[#0057FF] dark:text-sky-400">
                    {a.referenceCode}
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                    {a.route}
                  </p>
                </div>
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </button>
            ))}
          </div>
        </div>

        {/* Latest Quotations */}
        <div className="rounded-2xl border border-blue-200/70 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 shadow-2xs space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Latest Quotations
          </h3>
          <div className="space-y-2">
            {(analytics?.latestQuotes ?? []).length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">No quotations yet.</p>
            ) : (
              analytics!.latestQuotes.map((q) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => {
                    onSelectInquiry(q.inquiryId);
                    onOpenBoard();
                  }}
                  className="w-full text-left flex items-center justify-between gap-2 rounded-lg p-1.5 hover:bg-blue-50/70 dark:hover:bg-zinc-800/70 transition-colors cursor-pointer text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-[#0B1F3A] dark:text-white truncate">
                      {q.vendorName}
                    </p>
                    <p className="text-[11px] text-slate-500">{q.referenceCode}</p>
                  </div>
                  <span className="font-bold text-[#0057FF] dark:text-sky-400 tabular-nums shrink-0">
                    {q.currency} {q.price.toLocaleString()}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Pending Customer Actions & Recent Awards */}
        <div className="rounded-2xl border border-blue-200/70 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 shadow-2xs flex flex-col gap-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Pending Actions &amp; Awards
          </h3>
          <div className="flex-1 flex flex-col justify-between gap-2">
            {(analytics?.pendingActions ?? []).slice(0, 3).map((p) => (
              <button
                key={`pend-${p.id}`}
                type="button"
                onClick={() => {
                  onSelectInquiry(p.id);
                  onOpenBoard();
                }}
                className="w-full text-left flex items-center justify-between gap-2 rounded-lg p-1.5 bg-amber-50/60 dark:bg-amber-950/20 hover:bg-amber-100/70 transition-colors cursor-pointer text-xs"
              >
                <div className="min-w-0">
                  <p className="font-bold text-amber-900 dark:text-amber-200">
                    {p.referenceCode} · {p.quoteCount} quotes
                  </p>
                  <p className="text-[11px] text-amber-700 dark:text-amber-300 truncate">
                    {p.route}
                  </p>
                </div>
                <span className="text-[10px] font-bold text-amber-800 shrink-0">Review</span>
              </button>
            ))}
            {(analytics?.recentAwards ?? []).slice(0, 3).map((aw) => (
              <button
                key={`aw-${aw.id}`}
                type="button"
                onClick={() => {
                  onSelectInquiry(aw.id);
                  onOpenBoard();
                }}
                className="w-full text-left flex items-center justify-between gap-2 rounded-lg p-1.5 bg-emerald-50/60 dark:bg-emerald-950/20 hover:bg-emerald-100/70 transition-colors cursor-pointer text-xs"
              >
                <div className="min-w-0">
                  <p className="font-bold text-emerald-900 dark:text-emerald-200">
                    {aw.referenceCode}
                  </p>
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-300 truncate">
                    {aw.route}
                  </p>
                </div>
                <span className="text-[10px] font-bold text-emerald-800 shrink-0">
                  {getShipmentStageLabel(aw.shipmentStage)}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* SuperAdmin Automation & Activity Logs */}
      {isSuperAdmin && automation && (
        <div className="rounded-2xl border border-blue-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 shadow-2xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Bot className="w-4 h-4 text-[#0057FF]" />
              <div>
                <h3 className="text-sm font-bold text-[#0B1F3A] dark:text-white">
                  Marketplace Automation &amp; Activity Logs
                </h3>
                <p className="text-xs text-slate-500">
                  {automation.summary.openNoQuotes} unquoted RFQs ·{" "}
                  {automation.summary.expiringSoon} expiring/due ·{" "}
                  {automation.summary.inactiveVendorCount} inactive providers detected
                </p>
              </div>
            </div>
            <Button
              type="button"
              size="sm"
              disabled={runningSweep}
              onClick={() => void handleRunAutomationSweep()}
              className="rounded-lg bg-[#0057FF] hover:bg-[#0044CC] text-white text-xs font-semibold cursor-pointer"
            >
              {runningSweep ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                  Running Sweep...
                </>
              ) : (
                "Run Automation Sweep"
              )}
            </Button>
          </div>

          {automation.logs.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
              {automation.logs.slice(0, 6).map((log) => (
                <div
                  key={log.id}
                  className="rounded-lg border border-blue-100 dark:border-zinc-800 bg-[#F8FBFF]/60 dark:bg-zinc-950 p-2.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="font-mono font-bold text-[#0B1F3A] dark:text-white truncate">
                      {log.action}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {log.actorEmail || "System Automation"}
                    </p>
                  </div>
                  <span className="text-[10px] text-slate-400 whitespace-nowrap">
                    {new Date(log.createdAt).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
