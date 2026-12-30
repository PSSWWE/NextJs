"use client";

import { useEffect, useRef, useState } from "react";
import { Info } from "lucide-react";
import {
  formatTileSurchargeValue,
  isDomesticOnlySurcharge,
  parseServiceTierSurcharge,
  type CarrierRemoteMatchStatus,
} from "@/lib/remoteAreas/remoteAreaUtils";

export interface CarrierInfoTipProps {
  carrierName: string;
  matchStatus: CarrierRemoteMatchStatus;
  matchCount?: number;
  rangeOrCity?: string | null;
  originSurcharge?: string | null;
  destinationSurcharge?: string | null;
  surchargeUnspecified?: boolean;
  isUps?: boolean;
  isFedEx?: boolean;
  align?: "left" | "right";
}

function SummaryTermRow({
  label,
  value,
}: {
  label: string;
  value?: string | null;
}) {
  const formatted = formatTileSurchargeValue(value);
  const display = formatted === "—" ? "None" : formatted;

  return (
    <div className="grid grid-cols-[54px_1fr] items-baseline gap-2 text-[11px] leading-snug">
      <span className="font-semibold text-slate-500 dark:text-slate-400">{label}</span>
      <span className="font-medium text-slate-800 dark:text-slate-100 break-words">{display}</span>
    </div>
  );
}

/**
 * Compact information ("i") popover showing a clean carrier-term summary on hover (desktop)
 * or tap/click (mobile), with deduplicated notes and zero fee amounts.
 */
export function RemoteAreaInfoTip({
  carrierName,
  matchStatus,
  matchCount,
  rangeOrCity,
  originSurcharge,
  destinationSurcharge,
  surchargeUnspecified,
  isUps,
  isFedEx,
  align = "right",
}: CarrierInfoTipProps) {
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
        setPinned(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        setPinned(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const rawCombined = `${originSurcharge ?? ""} ${destinationSurcharge ?? ""}`;
  const hasDomesticOnly =
    isDomesticOnlySurcharge(originSurcharge) || isDomesticOnlySurcharge(destinationSurcharge);
  const hasServiceTiers =
    parseServiceTierSurcharge(originSurcharge).hasServiceTiers ||
    parseServiceTierSurcharge(destinationSurcharge).hasServiceTiers;
  const hasUs48 = /\(US48\)/i.test(rawCombined);
  const hasAk = /\(AK\)/i.test(rawCombined);
  const hasHi = /\(HI\)/i.test(rawCombined);

  const statusPill =
    matchStatus === "remote"
      ? {
          text: hasDomesticOnly ? "Remote · Domestic" : "Remote Area",
          cls: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/50 dark:text-amber-200 dark:border-amber-700/60",
        }
      : matchStatus === "area_surcharge"
        ? {
            text: "Area Surcharge",
            cls: "bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-900/50 dark:text-sky-200 dark:border-sky-700/60",
          }
        : {
            text: "Standard Area",
            cls: "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-900/50 dark:text-emerald-200 dark:border-emerald-700/60",
          };

  const summaryNotes: string[] = [];
  if (matchStatus === "remote" && surchargeUnspecified) {
    summaryNotes.push(
      isFedEx
        ? "Matched a remote rule; Parcel/Freight tiers were not included in the uploaded file."
        : isUps
          ? "Matched a remote rule; Origin/Destination terms were not included in the uploaded file."
          : "Remote area surcharge applies per the carrier list."
    );
  } else if (matchStatus === "area_surcharge") {
    summaryNotes.push("Standard Pickup/Delivery Area Surcharge — no Remote/Extended charge.");
  } else if (matchStatus === "none") {
    summaryNotes.push("Not listed in the uploaded carrier remote or area surcharge file.");
  }

  if (hasDomesticOnly) {
    summaryNotes.push("** Domestic shipments only (not applicable to international shipments).");
  }
  if (hasServiceTiers) {
    summaryNotes.push("P = Parcel Services · F = Freight Services.");
  }
  const zones: string[] = [];
  if (hasUs48) zones.push("US48 = 48 contiguous U.S. states (zone code, not a fee)");
  if (hasAk) zones.push("AK = Alaska");
  if (hasHi) zones.push("HI = Hawaii");
  if (zones.length > 0) {
    summaryNotes.push(zones.join(" · ") + ".");
  }
  if (isUps) {
    summaryNotes.push("Surcharges vary by country; confirm on your local UPS website.");
  }

  return (
    <div
      ref={wrapperRef}
      className="relative inline-flex shrink-0"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => {
        if (!pinned) setOpen(false);
      }}
    >
      <button
        type="button"
        aria-label={`Carrier term summary for ${carrierName}`}
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          setPinned((prev) => {
            const next = !prev;
            setOpen(next);
            return next;
          });
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => {
          if (!pinned) setOpen(false);
        }}
        className="inline-flex h-5 w-5 items-center justify-center rounded-full text-slate-400 hover:text-[#0057FF] hover:bg-blue-50 dark:hover:bg-slate-800 dark:hover:text-sky-400 focus:outline-none focus:ring-2 focus:ring-[#0057FF]/30 transition-colors cursor-pointer"
      >
        <Info className="h-3.5 w-3.5" />
      </button>

      {open && (
        <div
          role="tooltip"
          className={`absolute top-full mt-1.5 z-50 w-72 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-3 text-left shadow-xl space-y-2 ${
            align === "left" ? "left-0" : "right-0"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
              {carrierName} Summary
            </p>
            <span
              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold whitespace-nowrap shrink-0 ${statusPill.cls}`}
            >
              {statusPill.text}
            </span>
          </div>

          {(matchStatus === "remote" || matchStatus === "area_surcharge") &&
            !surchargeUnspecified && (
              <div className="space-y-1 rounded-lg border border-slate-200/80 dark:border-zinc-700/80 bg-slate-50/70 dark:bg-zinc-800/40 px-2.5 py-2">
                <SummaryTermRow label="Origin" value={originSurcharge} />
                <SummaryTermRow label="Dest" value={destinationSurcharge} />
              </div>
            )}

          {summaryNotes.length > 0 && (
            <ul className="space-y-0.5 text-[10.5px] text-slate-600 dark:text-slate-300 leading-snug list-disc pl-3.5">
              {summaryNotes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          )}

          {(rangeOrCity || (matchCount && matchCount > 0)) && (
            <p className="text-[10px] text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-zinc-800 pt-1.5 flex items-center justify-between gap-2">
              <span className="truncate">{rangeOrCity ? `Match: ${rangeOrCity}` : ""}</span>
              {matchCount && matchCount > 0 ? (
                <span className="shrink-0 tabular-nums font-semibold">
                  {matchCount} rule{matchCount === 1 ? "" : "s"}
                </span>
              ) : null}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
