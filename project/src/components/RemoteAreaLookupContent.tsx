"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { CountryCityPostalGroup } from "@/components/ui/location-pickers";
import { Search, AlertTriangle, CheckCircle2, MapPin, RotateCcw, ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import { useTopLoader } from "@/hooks/useTopLoader";
import {
  formatCompactSurchargeSummary,
  formatCompactSurchargeValue,
  formatSurchargeSummaryText,
  resolveDirectionSurchargeTiers,
  type CarrierRemoteMatchStatus,
} from "@/lib/remoteAreas/remoteAreaUtils";
import { RemoteAreaSurchargePills } from "@/components/remote-areas/RemoteAreaSurchargePills";
import { RemoteAreaInfoTip } from "@/components/remote-areas/RemoteAreaInfoTip";

const TARGET_CARRIERS = [
  { key: "DHL", name: "DHL Express", logo: "/logo/DHL.png", headerImgClass: "h-6 sm:h-7 w-auto", cardImgClass: "h-8 sm:h-9 w-auto" },
  { key: "FEDEX", name: "FedEx", logo: "/logo/FedEx.png", headerImgClass: "h-7 sm:h-8 w-auto", cardImgClass: "h-9 sm:h-10 w-auto" },
  { key: "UPS", name: "UPS", logo: "/logo/UPS.png", headerImgClass: "h-7 sm:h-8 w-auto", cardImgClass: "h-10 sm:h-11 w-auto" },
] as const;

const CARRIER_IMG_CLASSES = new Map<string, { headerImgClass: string; cardImgClass: string }>(
  TARGET_CARRIERS.map((c) => [c.key, { headerImgClass: c.headerImgClass, cardImgClass: c.cardImgClass }])
);

type RemoteAreaRow = {
  id?: number | string;
  company: string;
  country?: string;
  iataCode?: string;
  low?: string | number;
  high?: string | number;
  city?: string | null;
  originSurcharge?: string | null;
  destinationSurcharge?: string | null;
};
type CarrierSurchargeFields = {
  hasOriginSurcharge?: boolean;
  hasDestinationSurcharge?: boolean;
  hasOriginRemoteSurcharge?: boolean;
  hasDestinationRemoteSurcharge?: boolean;
  isOriginDomesticOnly?: boolean;
  isDestinationDomesticOnly?: boolean;
  isDomesticOnly?: boolean;
  isRemoteChargeApplicable?: boolean;
  matchStatus?: CarrierRemoteMatchStatus;
  originSurcharge?: string | null;
  destinationSurcharge?: string | null;
  originParcelSurcharge?: string | null;
  originFreightSurcharge?: string | null;
  destinationParcelSurcharge?: string | null;
  destinationFreightSurcharge?: string | null;
  surchargeUnspecified?: boolean;
};
type CarrierResult = {
  key: string;
  name: string;
  logo: string;
  isRemote: boolean;
  matchCount?: number;
  area?: RemoteAreaRow | null;
} & CarrierSurchargeFields;
type ExtraCarrierMatch = {
  company: string;
  area: RemoteAreaRow;
} & CarrierSurchargeFields;

function hasPostalRange(area?: RemoteAreaRow | null): boolean {
  const low = String(area?.low ?? "").trim();
  const high = String(area?.high ?? "").trim();
  return Boolean((low && low !== "0") || (high && high !== "0"));
}

function formatCompactMatchMeta(area?: RemoteAreaRow | null): string | null {
  const parts: string[] = [];
  if (hasPostalRange(area)) parts.push(`${area?.low}–${area?.high}`);
  if (area?.city) parts.push(area.city);
  return parts.length > 0 ? parts.join(" · ") : null;
}

export default function RemoteAreaLookupContent({ publicView = false, onBack }: { publicView?: boolean; onBack?: () => void }) {
  const [country, setCountry] = useState("");
  const [city, setCity] = useState("");
  const [zipCode, setZipCode] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [result, setResult] = useState<{ isRemote: boolean; carriers: CarrierResult[]; extraMatches: ExtraCarrierMatch[] } | null>(null);

  const searchAbortRef = useRef<AbortController | null>(null);
  const searchSeqRef = useRef(0);

  useEffect(() => {
    return () => {
      searchAbortRef.current?.abort();
    };
  }, []);

  useTopLoader(!publicView && isSearching);

  const handleSearch = async () => {
    if (!country) { toast.error("Please select a country or territory"); return; }
    if (!zipCode.trim() && !city.trim()) { toast.error("Please enter a city or postal code"); return; }

    searchAbortRef.current?.abort();
    const controller = new AbortController();
    searchAbortRef.current = controller;
    const seq = ++searchSeqRef.current;

    setIsSearching(true);
    setResult(null);
    try {
      if (publicView) {
        const pubParams = new URLSearchParams({
          country,
          ...(city.trim() ? { city: city.trim() } : {}),
          ...(zipCode.trim() ? { postalCode: zipCode.trim() } : {}),
        });
        const response = await fetch(`/api/public/remote-area-check?${pubParams.toString()}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const data = await response.json().catch(() => ({}));
        if (seq !== searchSeqRef.current) return;
        if (!response.ok || !data.success) {
          toast.error(data.error || "Failed to check remote area status");
          return;
        }
        setResult({
          isRemote: Boolean(data.isRemote),
          carriers: Array.isArray(data.carriers) ? data.carriers : [],
          extraMatches: Array.isArray(data.extraMatches) ? data.extraMatches : [],
        });
        return;
      }

      const params = new URLSearchParams({ country, includeCount: "0" });
      if (city.trim()) params.set("city", city.trim());
      if (zipCode.trim()) params.set("postalCode", zipCode.trim());

      const response = await fetch(`/api/remote-areas/check?${params.toString()}`, {
        cache: "no-store",
        signal: controller.signal,
      });
      const data = await response.json();
      if (seq !== searchSeqRef.current) return;
      if (!response.ok || !data.success) {
        toast.error(data.message || data.error || "Failed to fetch remote areas");
        return;
      }

      const apiCarriers = Array.isArray(data.carriers) ? data.carriers : [];
      const carriers: CarrierResult[] = TARGET_CARRIERS.map((c) => {
        const match = apiCarriers.find(
          (item: { key?: string; isRemote?: boolean; matchCount?: number; sampleMatch?: RemoteAreaRow | null } & CarrierSurchargeFields) =>
            item.key === c.key
        );
        return {
          ...c,
          isRemote: Boolean(match?.isRemote),
          matchCount: match?.matchCount ?? 0,
          area: match?.sampleMatch ?? undefined,
          hasOriginSurcharge: Boolean(match?.hasOriginSurcharge),
          hasDestinationSurcharge: Boolean(match?.hasDestinationSurcharge),
          hasOriginRemoteSurcharge: Boolean(match?.hasOriginRemoteSurcharge),
          hasDestinationRemoteSurcharge: Boolean(match?.hasDestinationRemoteSurcharge),
          isOriginDomesticOnly: Boolean(match?.isOriginDomesticOnly),
          isDestinationDomesticOnly: Boolean(match?.isDestinationDomesticOnly),
          isDomesticOnly: Boolean(match?.isDomesticOnly),
          isRemoteChargeApplicable: match?.isRemoteChargeApplicable ?? Boolean(match?.isRemote),
          matchStatus: match?.matchStatus ?? (match?.isRemote ? "remote" : "none"),
          originSurcharge: match?.originSurcharge ?? null,
          destinationSurcharge: match?.destinationSurcharge ?? null,
          originParcelSurcharge: match?.originParcelSurcharge ?? null,
          originFreightSurcharge: match?.originFreightSurcharge ?? null,
          destinationParcelSurcharge: match?.destinationParcelSurcharge ?? null,
          destinationFreightSurcharge: match?.destinationFreightSurcharge ?? null,
          surchargeUnspecified: Boolean(match?.surchargeUnspecified),
        };
      });
      const extraMatches: ExtraCarrierMatch[] = Array.isArray(data.extraCarriers)
        ? data.extraCarriers.map(
            (m: { company: string; sampleMatch: RemoteAreaRow } & CarrierSurchargeFields) => ({
              company: m.company,
              area: m.sampleMatch,
              hasOriginSurcharge: Boolean(m.hasOriginSurcharge),
              hasDestinationSurcharge: Boolean(m.hasDestinationSurcharge),
              hasOriginRemoteSurcharge: Boolean(m.hasOriginRemoteSurcharge),
              hasDestinationRemoteSurcharge: Boolean(m.hasDestinationRemoteSurcharge),
              isOriginDomesticOnly: Boolean(m.isOriginDomesticOnly),
              isDestinationDomesticOnly: Boolean(m.isDestinationDomesticOnly),
              isDomesticOnly: Boolean(m.isDomesticOnly),
              isRemoteChargeApplicable: m.isRemoteChargeApplicable,
              matchStatus: m.matchStatus,
              originSurcharge: m.originSurcharge ?? null,
              destinationSurcharge: m.destinationSurcharge ?? null,
              originParcelSurcharge: m.originParcelSurcharge ?? null,
              originFreightSurcharge: m.originFreightSurcharge ?? null,
              destinationParcelSurcharge: m.destinationParcelSurcharge ?? null,
              destinationFreightSurcharge: m.destinationFreightSurcharge ?? null,
              surchargeUnspecified: Boolean(m.surchargeUnspecified),
            })
          )
        : [];
      setResult({ isRemote: Boolean(data.isRemote), carriers, extraMatches });
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      if (seq !== searchSeqRef.current) return;
      console.error("Error searching remote areas:", error);
      toast.error("An error occurred while searching");
    } finally {
      if (seq === searchSeqRef.current) {
        setIsSearching(false);
      }
    }
  };

  const handleReset = () => {
    searchAbortRef.current?.abort();
    searchSeqRef.current++;
    setIsSearching(false);
    setCountry("");
    setZipCode("");
    setCity("");
    setResult(null);
  };
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => { if (e.key === "Enter") { e.preventDefault(); void handleSearch(); } };
  const hasInputs = Boolean(country || city || zipCode || result !== null);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700/80 shadow-sm">
        {/* Card Header */}
        <div className="rounded-t-2xl px-4 sm:px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-slate-50/40 dark:bg-slate-800/20">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#0057FF]/10 flex items-center justify-center text-[#0057FF] shrink-0">
              <MapPin className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
                Destination Verification
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Verify origin (pickup) and destination (delivery) remote area surcharges across active express carriers.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {TARGET_CARRIERS.map((c) => (
              <div
                key={c.key}
                title={c.name}
                className="h-11 sm:h-12 min-w-[84px] sm:min-w-[96px] px-3.5 rounded-xl border border-slate-200/90 bg-white shadow-xs flex items-center justify-center"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={c.logo}
                  alt={c.name}
                  className={`${c.headerImgClass} object-contain select-none`}
                />
              </div>
            ))}
          </div>
        </div>

        {/* Card Body */}
        <div className="p-4 sm:p-5 space-y-2.5">
          <h3 className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Destination Location
          </h3>
          <CountryCityPostalGroup
            valueType="isoCode"
            layout="inline"
            disableWhenNoCountry
            country={country}
            city={city}
            postalCode={zipCode}
            onCountryChange={(v) => { setCountry(v); setCity(""); setZipCode(""); setResult(null); }}
            onCityChange={(v) => { setCity(v); setResult(null); }}
            onPostalChange={(v) => { setZipCode(v); setResult(null); }}
            onSelectSuggestion={(e) => { setCity(e.city); if (e.postalCode) setZipCode(e.postalCode); setResult(null); }}
            onKeyDown={handleKeyDown}
          />
        </div>

        {/* Card Footer */}
        <div className="rounded-b-2xl px-4 sm:px-5 py-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0">
            {onBack ? (
              <Button
                type="button"
                variant="outline"
                onClick={onBack}
                className="h-9 px-3.5 rounded-lg text-xs font-semibold cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5 mr-1.5" />Back
              </Button>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Select a country and enter a city or postal code, then click{" "}
                <span className="font-semibold text-slate-700 dark:text-slate-200">Check Remote Area</span>.
              </p>
            )}
          </div>
          <div className="flex items-center justify-end gap-2 shrink-0">
            {hasInputs && (
              <Button
                type="button"
                variant="outline"
                onClick={handleReset}
                className="h-9 px-3.5 rounded-lg text-xs font-semibold cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 mr-1.5" />Reset
              </Button>
            )}
            <Button
              type="button"
              onClick={handleSearch}
              disabled={isSearching || !country || (!zipCode.trim() && !city.trim())}
              className="h-9 px-5 rounded-lg bg-[#0057FF] hover:bg-[#0046D5] disabled:opacity-50 text-white text-xs font-semibold shadow-xs cursor-pointer transition-colors"
            >
              {isSearching ? (
                "Checking..."
              ) : (
                <>
                  <Search className="w-3.5 h-3.5 mr-1.5" />Check Remote Area
                </>
              )}
            </Button>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {result !== null && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
              {result.carriers.map((carrier, idx) => {
                const imgClass =
                  CARRIER_IMG_CLASSES.get(carrier.key.toUpperCase())?.cardImgClass ?? "h-9 w-auto";
                const keyUpper = carrier.key.toUpperCase();
                const isUps = keyUpper.includes("UPS");
                const isFedEx = keyUpper.includes("FEDEX");
                const matchStatus: CarrierRemoteMatchStatus =
                  carrier.matchStatus ?? (carrier.isRemote ? "remote" : "none");
                const isAreaSurchargeOnly = matchStatus === "area_surcharge";
                const hasMatch = matchStatus === "remote" || isAreaSurchargeOnly;
                const hasDirectionData = Boolean(
                  carrier.hasOriginSurcharge ||
                    carrier.hasDestinationSurcharge ||
                    carrier.originParcelSurcharge ||
                    carrier.originFreightSurcharge ||
                    carrier.destinationParcelSurcharge ||
                    carrier.destinationFreightSurcharge
                );
                const matchMeta = formatCompactMatchMeta(carrier.area);
                const fullSummary = formatSurchargeSummaryText({
                  isUps,
                  isFedEx,
                  hasOriginSurcharge: carrier.hasOriginSurcharge,
                  hasDestinationSurcharge: carrier.hasDestinationSurcharge,
                  hasOriginRemoteSurcharge: carrier.hasOriginRemoteSurcharge,
                  hasDestinationRemoteSurcharge: carrier.hasDestinationRemoteSurcharge,
                  isDomesticOnly: carrier.isDomesticOnly,
                  surchargeUnspecified: carrier.surchargeUnspecified,
                  matchStatus,
                });
                const compactSummary = formatCompactSurchargeSummary({
                  isUps,
                  isFedEx,
                  hasOriginSurcharge: carrier.hasOriginSurcharge,
                  hasDestinationSurcharge: carrier.hasDestinationSurcharge,
                  hasOriginRemoteSurcharge: carrier.hasOriginRemoteSurcharge,
                  hasDestinationRemoteSurcharge: carrier.hasDestinationRemoteSurcharge,
                  isDomesticOnly: carrier.isDomesticOnly,
                  surchargeUnspecified: carrier.surchargeUnspecified,
                  matchStatus,
                });
                return (
                  <div
                    key={carrier.key}
                    className={`rounded-2xl border py-3.5 px-4 bg-white dark:bg-slate-900 shadow-sm flex flex-col justify-between gap-2.5 h-full min-w-0 ${
                      carrier.isRemote
                        ? "border-amber-400 dark:border-amber-500 animate-remote-area-blink"
                        : isAreaSurchargeOnly
                          ? "border-sky-300 dark:border-sky-600/70"
                          : "border-emerald-300 dark:border-emerald-700/70"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="h-12 sm:h-14 min-w-[100px] sm:min-w-[112px] px-3.5 rounded-xl border border-slate-200/90 bg-white shadow-xs flex items-center justify-center shrink-0">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={carrier.logo}
                          alt={carrier.name}
                          className={`${imgClass} object-contain select-none`}
                        />
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {carrier.isRemote ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 dark:bg-amber-900/50 px-2.5 py-1 text-[11px] font-bold text-amber-800 dark:text-amber-300 animate-pulse shrink-0">
                            <AlertTriangle className="w-3.5 h-3.5" />Remote Area
                          </span>
                        ) : isAreaSurchargeOnly ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 dark:bg-sky-900/50 px-2.5 py-1 text-[11px] font-bold text-sky-800 dark:text-sky-300 shrink-0">
                            <CheckCircle2 className="w-3.5 h-3.5" />Area Surcharge
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-900/50 px-2.5 py-1 text-[11px] font-bold text-emerald-800 dark:text-emerald-300 shrink-0">
                            <CheckCircle2 className="w-3.5 h-3.5" />Standard Area
                          </span>
                        )}
                        <RemoteAreaInfoTip
                          carrierName={carrier.name}
                          matchStatus={matchStatus}
                          matchCount={carrier.matchCount}
                          rangeOrCity={matchMeta}
                          originSurcharge={carrier.originSurcharge}
                          destinationSurcharge={carrier.destinationSurcharge}
                          surchargeUnspecified={carrier.surchargeUnspecified}
                          isUps={isUps}
                          isFedEx={isFedEx}
                          align={idx === 0 ? "left" : "right"}
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5 min-w-0">
                      <div className="flex items-baseline justify-between gap-2 min-w-0">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white shrink-0">
                          {carrier.name}
                        </h3>
                        {hasMatch && matchMeta && (
                          <span
                            className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate tabular-nums"
                            title={matchMeta}
                          >
                            {matchMeta}
                          </span>
                        )}
                      </div>

                      {carrier.isRemote ? (
                        <p
                          className="text-xs text-amber-700 dark:text-amber-400 font-medium truncate"
                          title={fullSummary}
                        >
                          {compactSummary}
                        </p>
                      ) : isAreaSurchargeOnly ? (
                        <p
                          className="text-xs text-sky-700 dark:text-sky-400 font-medium truncate"
                          title={fullSummary}
                        >
                          {compactSummary}
                        </p>
                      ) : (
                        <p className="text-xs text-emerald-700 dark:text-emerald-400 truncate">
                          No surcharge. Standard delivery applies.
                        </p>
                      )}

                      {hasMatch && hasDirectionData && (
                        <RemoteAreaSurchargePills
                          hasOriginSurcharge={carrier.hasOriginSurcharge}
                          hasDestinationSurcharge={carrier.hasDestinationSurcharge}
                          originSurcharge={carrier.originSurcharge}
                          destinationSurcharge={carrier.destinationSurcharge}
                          originParcelSurcharge={carrier.originParcelSurcharge}
                          originFreightSurcharge={carrier.originFreightSurcharge}
                          destinationParcelSurcharge={carrier.destinationParcelSurcharge}
                          destinationFreightSurcharge={carrier.destinationFreightSurcharge}
                        />
                      )}

                      {carrier.isRemote && (isUps || isFedEx) && carrier.surchargeUnspecified && (
                        <p
                          className="rounded-md border border-amber-200/80 bg-amber-50/60 dark:border-amber-700/50 dark:bg-amber-950/25 px-2 py-1 text-[10px] text-amber-800 dark:text-amber-300 truncate leading-tight"
                          title={
                            isFedEx
                              ? "Re-upload the FedEx workbook with Carrier Override 'FedEx' and Import Mode 'Replace' to populate Parcel/Freight tier markings."
                              : "Re-upload the UPS file with Origin Surcharge and Destination Surcharge columns to mark pickup vs. delivery."
                          }
                        >
                          {isFedEx
                            ? "Re-upload FedEx file (Replace) for tier marking"
                            : "Re-upload UPS file with surcharge columns"}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            {(() => {
              const hasDirectionMatch = result.carriers.some(
                (c) =>
                  (c.isRemote || c.matchStatus === "area_surcharge") &&
                  (c.hasOriginSurcharge ||
                    c.hasDestinationSurcharge ||
                    c.originParcelSurcharge ||
                    c.originFreightSurcharge ||
                    c.destinationParcelSurcharge ||
                    c.destinationFreightSurcharge)
              );
              const hasStdAreaOnly = result.carriers.some(
                (c) =>
                  c.matchStatus === "area_surcharge" ||
                  (c.hasOriginSurcharge && c.hasOriginRemoteSurcharge === false) ||
                  (c.hasDestinationSurcharge && c.hasDestinationRemoteSurcharge === false)
              );
              const hasDomesticOnly = result.carriers.some(
                (c) => c.isDomesticOnly || c.isOriginDomesticOnly || c.isDestinationDomesticOnly
              );
              const hasTieredRemote = result.carriers.some(
                (c) =>
                  c.isRemote &&
                  (resolveDirectionSurchargeTiers({
                    combined: c.originSurcharge,
                    parcel: c.originParcelSurcharge,
                    freight: c.originFreightSurcharge,
                  }).hasServiceTiers ||
                    resolveDirectionSurchargeTiers({
                      combined: c.destinationSurcharge,
                      parcel: c.destinationParcelSurcharge,
                      freight: c.destinationFreightSurcharge,
                    }).hasServiceTiers)
              );
              if (!hasDirectionMatch) return null;
              return (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 px-1 truncate">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Legend:</span>{" "}
                  Origin = pickup · Dest = delivery
                  {hasStdAreaOnly ? " · Std = Area Surcharge (no Remote charge)" : ""}
                  {hasDomesticOnly ? " · ** = Domestic only (not international)" : ""}
                  {hasTieredRemote ? " · P = Parcel Services · F = Freight Services" : ""}
                  {" · Tap/hover "}
                  <span className="font-semibold text-slate-700 dark:text-slate-300">i</span>
                  {" for full carrier terms."}
                </p>
              );
            })()}
            {result.extraMatches.length > 0 && (
              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700 px-3.5 py-2.5 text-xs text-slate-600 dark:text-slate-300 shadow-sm">
                <span className="font-bold text-slate-800 dark:text-white mr-2">
                  Other matching carriers:
                </span>
                {result.extraMatches
                  .map((m) => {
                    const tags: string[] = [];
                    if (m.hasOriginSurcharge) {
                      tags.push(`Origin: ${formatCompactSurchargeValue(m.originSurcharge)}`);
                    }
                    if (m.hasDestinationSurcharge) {
                      tags.push(`Dest: ${formatCompactSurchargeValue(m.destinationSurcharge)}`);
                    }
                    return tags.length > 0 ? `${m.company} (${tags.join(", ")})` : m.company;
                  })
                  .join(", ")}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
