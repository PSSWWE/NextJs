"use client";

import { useState } from "react";
import { Calendar, Check, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/core/format";
import {
  STANDARD_PERIOD_OPTIONS,
  type PeriodOptionItem,
} from "@/hooks/usePeriodFilter";
import {
  computeInclusiveDaySpan,
  formatCompactDateRange,
  formatPeriodTriggerLabel,
  formatYmdLocal,
  parseYmdLocal,
  resolveQuickShortcut,
} from "@/lib/accounts/periodRangeLabel";

export {
  computeInclusiveDaySpan,
  formatCompactDateRange,
  formatPeriodTriggerLabel,
  formatYmdLocal,
  parseYmdLocal,
  resolveQuickShortcut,
};

export interface PeriodRangePickerProps {
  value: string;
  onChange: (value: string) => void;
  options?: PeriodOptionItem[];
  customStartDate?: string;
  onCustomStartChange?: (value: string) => void;
  customEndDate?: string;
  onCustomEndChange?: (value: string) => void;
  className?: string;
}

const SHORTCUTS: Array<{ key: "today" | "7d" | "30d" | "90d" | "ytd"; label: string }> = [
  { key: "today", label: "Today" },
  { key: "7d", label: "7D" },
  { key: "30d", label: "30D" },
  { key: "90d", label: "90D" },
  { key: "ytd", label: "YTD" },
];

export function PeriodRangePicker({
  value,
  onChange,
  options = STANDARD_PERIOD_OPTIONS,
  customStartDate = "",
  onCustomStartChange,
  customEndDate = "",
  onCustomEndChange,
  className,
}: PeriodRangePickerProps) {
  const supportsCustom = Boolean(onCustomStartChange && onCustomEndChange);
  const [open, setOpen] = useState(false);
  const [draftStart, setDraftStart] = useState(customStartDate);
  const [draftEnd, setDraftEnd] = useState(customEndDate);

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      setDraftStart(customStartDate);
      setDraftEnd(customEndDate);
    }
    setOpen(nextOpen);
  };

  const isCustomActive = value === "custom";
  const hasCompleteCustom = isCustomActive && Boolean(parseYmdLocal(customStartDate) && parseYmdLocal(customEndDate));
  const triggerLabel = formatPeriodTriggerLabel(value, options, customStartDate, customEndDate);
  const daySpan = computeInclusiveDaySpan(draftStart, draftEnd);
  const invalidOrder = Boolean(draftStart && draftEnd && draftStart > draftEnd);
  const canApply = Boolean(parseYmdLocal(draftStart) && parseYmdLocal(draftEnd) && !invalidOrder);

  const handlePresetClick = (presetValue: string) => {
    if (presetValue === "custom" && supportsCustom) {
      onChange("custom");
      if (!draftStart && !draftEnd) {
        const range = resolveQuickShortcut("30d");
        setDraftStart(range.start);
        setDraftEnd(range.end);
      }
      return;
    }
    onChange(presetValue);
    setOpen(false);
  };

  const handleApply = () => {
    if (!canApply) return;
    onChange("custom");
    onCustomStartChange?.(draftStart);
    onCustomEndChange?.(draftEnd);
    setOpen(false);
  };

  const handleClear = () => {
    setDraftStart("");
    setDraftEnd("");
  };

  return (
    <DropdownMenu modal={false} open={open} onOpenChange={handleOpenChange}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Select date range"
          className={cn(
            "h-9 px-3 rounded-md border bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800/80 text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer shadow-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40",
            hasCompleteCustom
              ? "border-blue-300 bg-blue-50/40 text-blue-700 dark:border-blue-800 dark:bg-blue-950/30 dark:text-blue-300"
              : isCustomActive
                ? "border-amber-300 text-amber-800 dark:border-amber-800 dark:text-amber-300"
                : "border-input text-foreground",
            className
          )}
        >
          <Calendar
            className={cn(
              "h-3.5 w-3.5 shrink-0",
              hasCompleteCustom
                ? "text-blue-600 dark:text-blue-400"
                : isCustomActive
                  ? "text-amber-600 dark:text-amber-400"
                  : "text-muted-foreground"
            )}
          />
          <span className="tabular-nums">{triggerLabel}</span>
          <ChevronDown className="h-3.5 w-3.5 ml-0.5 text-muted-foreground shrink-0 opacity-70" />
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="start"
        sideOffset={6}
        className={cn(
          "p-0 overflow-hidden rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-xl",
          supportsCustom ? "w-[calc(100vw-2rem)] max-w-[460px]" : "w-[196px]"
        )}
      >
        {supportsCustom ? (
          <div className="grid grid-cols-1 sm:grid-cols-[172px_1fr]">
            <div className="bg-slate-50/80 dark:bg-zinc-950/60 p-2 border-b sm:border-b-0 sm:border-r border-slate-200/80 dark:border-zinc-800 space-y-0.5">
              <p className="px-2.5 pt-1 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Presets
              </p>
              {options.map((opt) => {
                const active = value === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => handlePresetClick(opt.value)}
                    className={cn(
                      "w-full px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between gap-2 text-left transition-colors cursor-pointer",
                      active
                        ? "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 font-semibold"
                        : "text-slate-700 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-zinc-800"
                    )}
                  >
                    <span className="truncate">{opt.label}</span>
                    {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                  </button>
                );
              })}
            </div>

            <div
              className="p-3 space-y-2.5"
              onKeyDown={(e) => {
                if (e.key !== "Escape") e.stopPropagation();
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-slate-900 dark:text-white">
                  Custom Date Range
                </p>
                {daySpan != null && (
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 tabular-nums">
                    {daySpan} {daySpan === 1 ? "day" : "days"}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1">
                {SHORTCUTS.map((s) => (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => {
                      const range = resolveQuickShortcut(s.key);
                      setDraftStart(range.start);
                      setDraftEnd(range.end);
                    }}
                    className="px-2 py-0.5 rounded-md border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800/80 hover:border-blue-300 hover:text-blue-700 dark:hover:text-blue-300 text-[11px] font-semibold text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              <div className="space-y-2">
                <label className="block space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    From Date
                  </span>
                  <Input
                    type="date"
                    value={draftStart}
                    max={draftEnd || undefined}
                    onChange={(e) => setDraftStart(e.target.value)}
                    className="h-8 text-xs bg-white dark:bg-zinc-950 tabular-nums"
                    aria-label="Start date"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    To Date
                  </span>
                  <Input
                    type="date"
                    value={draftEnd}
                    min={draftStart || undefined}
                    onChange={(e) => setDraftEnd(e.target.value)}
                    className="h-8 text-xs bg-white dark:bg-zinc-950 tabular-nums"
                    aria-label="End date"
                  />
                </label>
              </div>

              {invalidOrder && (
                <p className="text-[11px] text-rose-600 dark:text-rose-400 font-medium">
                  Start date must be on or before end date.
                </p>
              )}

              <div className="pt-2 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleClear}
                  disabled={!draftStart && !draftEnd}
                  className="h-7 px-2 text-xs text-muted-foreground"
                >
                  Clear
                </Button>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setOpen(false)}
                    className="h-7 px-2.5 text-xs"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleApply}
                    disabled={!canApply}
                    className="h-7 px-3 text-xs font-semibold bg-[#0057FF] hover:bg-[#0046CC] text-white"
                  >
                    Apply
                  </Button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="p-1.5 space-y-0.5">
            {options.map((opt) => {
              const active = value === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => handlePresetClick(opt.value)}
                  className={cn(
                    "w-full px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between gap-2 text-left transition-colors cursor-pointer",
                    active
                      ? "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 font-semibold"
                      : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-zinc-800"
                  )}
                >
                  <span className="truncate">{opt.label}</span>
                  {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                </button>
              );
            })}
          </div>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
