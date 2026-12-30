"use client";

import {
  classifySurchargeKind,
  formatSurchargeTooltipText,
  formatTileSurchargeLabel,
  formatTileSurchargeValue,
  resolveDirectionSurchargeTiers,
} from "@/lib/remoteAreas/remoteAreaUtils";

interface RemoteAreaSurchargePillsProps {
  hasOriginSurcharge?: boolean;
  hasDestinationSurcharge?: boolean;
  originSurcharge?: string | null;
  destinationSurcharge?: string | null;
  originParcelSurcharge?: string | null;
  originFreightSurcharge?: string | null;
  destinationParcelSurcharge?: string | null;
  destinationFreightSurcharge?: string | null;
  compact?: boolean;
}

function TierChip({
  serviceCode,
  serviceName,
  directionLabel,
  value,
  activeTone,
}: {
  serviceCode: "P" | "F";
  serviceName: "Parcel Services" | "Freight Services";
  directionLabel: string;
  value: string | null;
  activeTone: "amber" | "rose";
}) {
  const displayValue = formatTileSurchargeLabel(value);
  const active = Boolean(displayValue);
  const activeClass =
    activeTone === "amber"
      ? "border-amber-300/90 bg-white/85 text-amber-900 dark:border-amber-500/50 dark:bg-amber-900/40 dark:text-amber-100"
      : "border-rose-300/90 bg-white/85 text-rose-900 dark:border-rose-500/50 dark:bg-rose-900/40 dark:text-rose-100";
  const inactiveClass =
    "border-slate-200/70 bg-white/40 text-slate-400 dark:border-slate-700/60 dark:bg-slate-800/30 dark:text-slate-500";

  return (
    <span
      title={`${directionLabel} — ${serviceName}: ${displayValue ?? "None"}`}
      className={`inline-flex items-center gap-0.5 rounded border px-1 py-0 text-[10px] leading-4 whitespace-nowrap shrink-0 ${
        active ? activeClass : inactiveClass
      }`}
    >
      <span className="font-semibold opacity-75">{serviceCode}:</span>
      <span className={active ? "font-bold" : "font-medium"}>{displayValue ?? "—"}</span>
    </span>
  );
}

/**
 * Renders Origin (pickup) and Destination (delivery) surcharge markings on remote-area
 * carrier result tiles. Untiered carriers (e.g. UPS) use compact side-by-side pills;
 * tiered carriers (e.g. FedEx Parcel & Freight) use two full-width rows so tier badges
 * never truncate.
 */
export function RemoteAreaSurchargePills({
  hasOriginSurcharge,
  hasDestinationSurcharge,
  originSurcharge,
  destinationSurcharge,
  originParcelSurcharge,
  originFreightSurcharge,
  destinationParcelSurcharge,
  destinationFreightSurcharge,
  compact = false,
}: RemoteAreaSurchargePillsProps) {
  const originTiers = resolveDirectionSurchargeTiers({
    combined: originSurcharge,
    parcel: originParcelSurcharge,
    freight: originFreightSurcharge,
  });
  const destTiers = resolveDirectionSurchargeTiers({
    combined: destinationSurcharge,
    parcel: destinationParcelSurcharge,
    freight: destinationFreightSurcharge,
  });

  const originHasActiveTier = Boolean(originTiers.parcel || originTiers.freight);
  const destHasActiveTier = Boolean(destTiers.parcel || destTiers.freight);
  const isTiered = originHasActiveTier || destHasActiveTier;
  const fullOriginTooltip = formatSurchargeTooltipText("Origin Surcharge (Pickup)", originSurcharge);
  const fullDestTooltip = formatSurchargeTooltipText(
    "Destination Surcharge (Delivery)",
    destinationSurcharge
  );

  const originActive = Boolean(hasOriginSurcharge || originHasActiveTier);
  const destActive = Boolean(hasDestinationSurcharge || destHasActiveTier);
  const originKind = originHasActiveTier ? "remote" : classifySurchargeKind(originSurcharge);
  const destKind = destHasActiveTier ? "remote" : classifySurchargeKind(destinationSurcharge);

  const originRowClass =
    originKind === "remote" || (originActive && originKind !== "area_surcharge")
      ? "border-amber-300 bg-amber-50/90 text-amber-900 dark:border-amber-600/60 dark:bg-amber-950/40 dark:text-amber-200"
      : originKind === "area_surcharge"
        ? "border-sky-300/90 bg-sky-50/90 text-sky-900 dark:border-sky-600/60 dark:bg-sky-950/40 dark:text-sky-200"
        : "border-slate-200/80 bg-slate-50/70 text-slate-400 dark:border-slate-700/70 dark:bg-slate-800/40 dark:text-slate-500";
  const destRowClass =
    destKind === "remote" || (destActive && destKind !== "area_surcharge")
      ? "border-rose-300 bg-rose-50/90 text-rose-900 dark:border-rose-600/60 dark:bg-rose-950/40 dark:text-rose-200"
      : destKind === "area_surcharge"
        ? "border-sky-300/90 bg-sky-50/90 text-sky-900 dark:border-sky-600/60 dark:bg-sky-950/40 dark:text-sky-200"
        : "border-slate-200/80 bg-slate-50/70 text-slate-400 dark:border-slate-700/70 dark:bg-slate-800/40 dark:text-slate-500";

  const rowPad = compact ? "px-1.5 py-0.5" : "px-2 py-0.5";
  const textSize = compact ? "text-[10px]" : "text-[10px]";

  if (isTiered) {
    return (
      <div className="flex flex-col gap-1 pt-0.5 text-[10px]">
        <div
          title={fullOriginTooltip}
          className={`flex items-center justify-between gap-1.5 rounded-md border ${rowPad} min-w-0 leading-4 ${originRowClass}`}
        >
          <span className="font-semibold uppercase tracking-wide opacity-80 shrink-0">Origin</span>
          <div className="flex items-center gap-1 flex-wrap justify-end min-w-0">
            {originTiers.hasServiceTiers ? (
              <>
                <TierChip
                  serviceCode="P"
                  serviceName="Parcel Services"
                  directionLabel="Origin Surcharge (Pickup)"
                  value={originTiers.parcel}
                  activeTone="amber"
                />
                <TierChip
                  serviceCode="F"
                  serviceName="Freight Services"
                  directionLabel="Origin Surcharge (Pickup)"
                  value={originTiers.freight}
                  activeTone="amber"
                />
              </>
            ) : (
              <span className="font-bold truncate">
                {formatTileSurchargeValue(originSurcharge)}
              </span>
            )}
          </div>
        </div>

        <div
          title={fullDestTooltip}
          className={`flex items-center justify-between gap-1.5 rounded-md border ${rowPad} min-w-0 leading-4 ${destRowClass}`}
        >
          <span className="font-semibold uppercase tracking-wide opacity-80 shrink-0">Dest</span>
          <div className="flex items-center gap-1 flex-wrap justify-end min-w-0">
            {destTiers.hasServiceTiers ? (
              <>
                <TierChip
                  serviceCode="P"
                  serviceName="Parcel Services"
                  directionLabel="Destination Surcharge (Delivery)"
                  value={destTiers.parcel}
                  activeTone="rose"
                />
                <TierChip
                  serviceCode="F"
                  serviceName="Freight Services"
                  directionLabel="Destination Surcharge (Delivery)"
                  value={destTiers.freight}
                  activeTone="rose"
                />
              </>
            ) : (
              <span className="font-bold truncate">
                {formatTileSurchargeValue(destinationSurcharge)}
              </span>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex flex-col gap-1 pt-0.5 ${textSize}`}>
      <div
        title={fullOriginTooltip}
        className={`flex items-center justify-between gap-2 rounded-md border ${rowPad} min-w-0 leading-4 ${originRowClass}`}
      >
        <span className="font-semibold uppercase tracking-wide opacity-80 shrink-0">
          Origin
        </span>
        <span className="font-bold text-right truncate">
          {formatTileSurchargeValue(originSurcharge)}
        </span>
      </div>
      <div
        title={fullDestTooltip}
        className={`flex items-center justify-between gap-2 rounded-md border ${rowPad} min-w-0 leading-4 ${destRowClass}`}
      >
        <span className="font-semibold uppercase tracking-wide opacity-80 shrink-0">
          Dest
        </span>
        <span className="font-bold text-right truncate">
          {formatTileSurchargeValue(destinationSurcharge)}
        </span>
      </div>
    </div>
  );
}
