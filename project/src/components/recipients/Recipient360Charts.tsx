"use client";

import React, { useState } from "react";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  BreakdownItem,
  RecipientTimeSeriesPoint,
} from "@/lib/recipients/recipient360";
import {
  CHART_AXIS_TICK,
  CHART_GRID_PROPS,
  CHART_PALETTE,
  CHART_TOOLTIP_STYLE,
  ChartEmptyBox,
  ChartHeading,
  DELIVERY_COLORS,
  EntityBarChart,
  EntityDonutChart,
  HealthScoreGauge,
  INVOICE_COLORS,
} from "@/components/shared/entity360/charts";
import { SegmentedSwitch } from "@/components/shared/entity360/primitives";
import { formatCompact, formatMoney } from "./recipient360Types";

export { HealthScoreGauge };

export function RecipientVolumeTrendChart({
  data,
  currency,
}: {
  data: RecipientTimeSeriesPoint[];
  currency: string;
}) {
  const [mode, setMode] = useState<"volume" | "value">("volume");
  const hasActivity = data.some((d) => d.shipments > 0 || d.value > 0);
  const legend =
    mode === "volume"
      ? [
          { label: "Delivered", cls: "w-2.5 h-2.5 rounded-xs bg-emerald-500" },
          { label: "In Transit / Pending", cls: "w-2.5 h-2.5 rounded-xs bg-sky-500" },
          { label: "Exceptions", cls: "w-2.5 h-2.5 rounded-xs bg-rose-500" },
          { label: "Weight (kg)", cls: "w-2.5 h-0.5 bg-violet-500 rounded-full" },
        ]
      : [
          { label: "Shipping Value", cls: "w-2.5 h-2.5 rounded-xs bg-teal-600" },
          { label: "Carrier Cost", cls: "w-2.5 h-2.5 rounded-xs bg-slate-400" },
          { label: "Gross Profit", cls: "w-2.5 h-0.5 bg-amber-500 rounded-full" },
        ];

  const chartData = data.map((d) => ({
    ...d,
    activePipeline: d.inTransit + d.pending,
  }));

  return (
    <div className="flex flex-col h-full">
      <ChartHeading
        title={mode === "volume" ? "Delivery Volume & Weight Trend" : "Shipping Value & Margin Trend"}
        subtitle="Monthly inbound shipments across selected timeframe"
        right={
          <SegmentedSwitch
            size="sm"
            value={mode}
            onChange={setMode}
            options={[
              { key: "volume", label: "Volume" },
              { key: "value", label: "Value" },
            ]}
          />
        }
      />
      {!hasActivity ? (
        <ChartEmptyBox text="No shipment activity recorded for this timeframe yet." minHeightClass="min-h-[250px]" />
      ) : (
        <div className="w-full flex-1 h-[255px] min-h-[255px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid {...CHART_GRID_PROPS} />
              <XAxis dataKey="label" tick={CHART_AXIS_TICK} axisLine={false} tickLine={false} />
              {mode === "volume" ? (
                <>
                  <YAxis yAxisId="left" tick={CHART_AXIS_TICK} axisLine={false} tickLine={false} width={34} allowDecimals={false} />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    tick={CHART_AXIS_TICK}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `${formatCompact(Number(v))}kg`}
                    width={54}
                  />
                  <Tooltip
                    contentStyle={CHART_TOOLTIP_STYLE}
                    formatter={(value: unknown, name: unknown) => [
                      String(name).includes("Weight")
                        ? `${Number(value || 0).toFixed(1)} kg`
                        : `${Number(value || 0).toLocaleString()} shpmt`,
                      String(name),
                    ]}
                  />
                  <Bar yAxisId="left" stackId="shpmt" dataKey="delivered" name="Delivered" fill="#10b981" maxBarSize={28} />
                  <Bar yAxisId="left" stackId="shpmt" dataKey="activePipeline" name="In Transit / Pending" fill="#0ea5e9" maxBarSize={28} />
                  <Bar yAxisId="left" stackId="shpmt" dataKey="exceptions" name="Exceptions" fill="#ef4444" radius={[5, 5, 0, 0]} maxBarSize={28} />
                  <Line yAxisId="right" type="monotone" dataKey="weight" name="Weight (kg)" stroke="#8b5cf6" strokeWidth={2.5} dot={{ r: 3, fill: "#8b5cf6" }} />
                </>
              ) : (
                <>
                  <YAxis tick={CHART_AXIS_TICK} axisLine={false} tickLine={false} tickFormatter={(v) => formatCompact(Number(v))} width={54} />
                  <Tooltip
                    contentStyle={CHART_TOOLTIP_STYLE}
                    formatter={(value: unknown, name: unknown) => [
                      formatMoney(Number(value || 0), currency),
                      String(name),
                    ]}
                  />
                  <Bar dataKey="value" name="Shipping Value" fill="#0d9488" radius={[5, 5, 0, 0]} maxBarSize={28} />
                  <Bar dataKey="cost" name="Carrier Cost" fill="#94a3b8" radius={[5, 5, 0, 0]} maxBarSize={28} />
                  <Line type="monotone" dataKey="profit" name="Gross Profit" stroke="#f59e0b" strokeWidth={2.5} dot={{ r: 3, fill: "#f59e0b" }} activeDot={{ r: 5 }} />
                </>
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3 mt-1.5 pt-1.5 border-t border-slate-100 dark:border-zinc-800 text-[11px] text-slate-500 dark:text-slate-400">
        {legend.map((l) => (
          <span key={l.label} className="inline-flex items-center gap-1.5">
            <span className={l.cls} /> {l.label}
          </span>
        ))}
      </div>
    </div>
  );
}

export function RecipientStatusDonutChart({
  title,
  items,
  variant = "delivery",
  currency,
}: {
  title: string;
  items: BreakdownItem[];
  variant?: "delivery" | "invoice";
  currency: string;
}) {
  const colorMap = variant === "delivery" ? DELIVERY_COLORS : INVOICE_COLORS;
  const totalCount = items.reduce((sum, item) => sum + item.count, 0);
  const slices = items.slice(0, 6).map((item, idx) => {
    const pct = totalCount > 0 ? Math.round((item.count / totalCount) * 100) : 0;
    return {
      key: item.key,
      label: item.label,
      value: item.count,
      color: colorMap[item.label] || CHART_PALETTE[idx % CHART_PALETTE.length],
      tooltipValue: `${item.count} (${formatMoney(item.value, currency)})`,
      legendRight: (
        <>
          {item.count} <span className="text-[10px] font-medium text-slate-400">({pct}%)</span>
        </>
      ),
    };
  });
  return <EntityDonutChart title={title} slices={slices} centerValue={totalCount} centerLabel="Total" />;
}

export function CarrierVolumeChart({
  items,
  currency,
}: {
  items: BreakdownItem[];
  currency: string;
}) {
  const rows = items.slice(0, 6).map((item, idx) => ({
    key: item.key,
    label: item.label,
    value: item.value,
    fill: CHART_PALETTE[idx % CHART_PALETTE.length],
  }));
  if (rows.length === 0) {
    return (
      <div className="py-10 text-center rounded-xl border border-dashed border-slate-200 dark:border-zinc-700 text-xs text-slate-400">
        No carrier shipments in this period.
      </div>
    );
  }
  return (
    <EntityBarChart
      rows={rows}
      heightClass="h-[195px]"
      layout="vertical"
      maxBarSize={22}
      yWidth={92}
      seriesName="Shipping Value"
      formatValue={(v) => formatMoney(v, currency)}
    />
  );
}

export function BreakdownMixBars({
  title,
  subtitle,
  items,
  currency,
  maxItems = 6,
  emptyText = "No data available for this selection.",
}: {
  title: string;
  subtitle?: string;
  items: BreakdownItem[];
  currency: string;
  maxItems?: number;
  emptyText?: string;
}) {
  const shown = items.slice(0, maxItems);
  const maxVal = Math.max(...shown.map((i) => i.count), 1);
  return (
    <div className="space-y-2">
      <ChartHeading title={title} subtitle={subtitle} className="" />
      {shown.length === 0 ? (
        <div className="py-8 text-center rounded-xl border border-dashed border-slate-200 dark:border-zinc-700 text-xs text-slate-400">
          {emptyText}
        </div>
      ) : (
        <div className="space-y-2.5">
          {shown.map((item, idx) => (
            <div key={item.key} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">{item.label}</span>
                <div className="flex items-center gap-2 shrink-0 tabular-nums">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {item.count} shpmt{item.weight > 0 ? ` · ${item.weight.toFixed(1)}kg` : ""}
                  </span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {currency} {formatCompact(item.value)}
                  </span>
                </div>
              </div>
              <div className="h-2 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${Math.max(4, (item.count / maxVal) * 100)}%`,
                    backgroundColor: CHART_PALETTE[idx % CHART_PALETTE.length],
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
