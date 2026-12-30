"use client";

import { useEffect, useRef, useState } from "react";
import { Info } from "lucide-react";
import {
  classifySurchargeKind,
  formatTileSurchargeLabel,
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

function SurchargeDetailRow({
  label,
  value,
}: {
  label: string;
  value?: string | null;
}) {
  const tiered = parseServiceTierSurcharge(value);
  const kind = classifySurchargeKind(value);
  const domesticOnly = isDomesticOnlySurcharge(value);
  const displayValue = formatTileSurchargeLabel(value) ?? "None";

  const badgeTone =
    kind === "remote"
      ? "bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-900/50 dark:text-amber-200 dark:border-amber-600/60"
      : kind === "area_surcharge"
        ? "bg-sky-100 text-sky-900 border-sky-300 dark:bg-sky-900/50 dark:text-sky-200 dark:border-sky-600/60"
        : "bg-slate-100 text-slate-600 border-slate-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700";

  const statusTag =
    kind === "remote"
      ? "Remote charge applies"
      : kind === "area_surcharge"
        ? "No Remote charge (Std Area)"
        : "None";

  return (
    <div className="space-y-0.5 rounded-lg border border-slate-200/80 dark:border-zinc-700/80 bg-slate-50/70 dark:bg-zinc-800/40 px-2.5 py-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {label}
        </span>
        <span className={`inline-flex items-center rounded border px-1.5 py-0 text-[9px] font-bold ${badgeTone}`}>
          {statusTag}
        </span>
      </div>
      {tiered.hasServiceTiers ? (
        <div className="text-[11px] text-slate-700 dark:text-slate-200 space-y-0.5 leading-snug">
          <p>
            <span className="font-semibold">Parcel (P):</span>{" "}
            {formatTileSurchargeLabel(tiered.parcel) ?? "None"}
          </p>
          <p>
            <span className="font-semibold">Freight (F):</span>{" "}
            {formatTileSurchargeLabel(tiered.freight) ?? "None"}
          </p>
        </div>
      ) : (
        <div className="space-y-1">
          <p className="text-[11px] font-medium text-slate-800 dark:text-slate-100 leading-snug break-words">
            {displayValue}
          </p>
          {domesticOnly && (
            <p className="text-[10px] font-semibold text-indigo-700 dark:text-indigo-300 leading-snug">
              ** Applies to Domestic shipments only (not international).
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Interactive information ("i") icon that opens on hover (desktop) or tap/click (mobile)
 * to explain whether Remote Area charges apply and show the exact uploaded carrier wording.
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

  const heading =
    matchStatus === "remote"
      ? `${carrierName} — Remote Area Charge`
      : matchStatus === "area_surcharge"
        ? `${carrierName} — Standard Area Surcharge`
        : `${carrierName} — Standard Area`;

  const description =
    matchStatus === "remote"
      ? surchargeUnspecified
        ? isFedEx
          ? "Matched a remote rule, but Parcel/Freight tier columns were blank in the uploaded file."
          : isUps
            ? "Matched a remote rule, but Origin/Destination surcharge columns were blank in the uploaded file."
            : "This location matches an active remote area rule."
        : "Remote or Extended Area surcharge applies for at least one direction below."
      : matchStatus === "area_surcharge"
        ? "Listed in the uploaded UPS file as a standard Pickup/Delivery Area Surcharge — not Extended or Remote. Remote Area charges do NOT apply."
        : "Not listed in the uploaded remote or area surcharge file.";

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
        aria-label={`More information about ${carrierName} surcharge status`}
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
          <div className="space-y-0.5">
            <p className="text-xs font-bold text-slate-900 dark:text-white leading-tight">
              {heading}
            </p>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
              {description}
            </p>
          </div>

          {(matchStatus === "remote" || matchStatus === "area_surcharge") &&
            !surchargeUnspecified && (
              <div className="space-y-1.5">
                <SurchargeDetailRow label="Origin (Pickup)" value={originSurcharge} />
                <SurchargeDetailRow label="Destination (Delivery)" value={destinationSurcharge} />
              </div>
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

          {isUps && (
            <p className="text-[10px] text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-zinc-800 pt-1.5 leading-snug">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Note:</span>{" "}
              Surcharges are not applicable in all countries. Confirm via Calculate Time and Cost
              on your local UPS website.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
