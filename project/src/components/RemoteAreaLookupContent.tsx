"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { CountryCityPostalGroup } from "@/components/ui/location-pickers";
import { Search, AlertTriangle, CheckCircle2, MapPin, RotateCcw, ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import { useTopLoader } from "@/hooks/useTopLoader";

const TARGET_CARRIERS = [
  { key: "DHL", name: "DHL Express", logo: "/logo/DHL.png", headerImgClass: "h-6 sm:h-7 w-auto", cardImgClass: "h-8 sm:h-9 w-auto" },
  { key: "FEDEX", name: "FedEx", logo: "/logo/FedEx.png", headerImgClass: "h-7 sm:h-8 w-auto", cardImgClass: "h-9 sm:h-10 w-auto" },
  { key: "UPS", name: "UPS", logo: "/logo/UPS.png", headerImgClass: "h-7 sm:h-8 w-auto", cardImgClass: "h-10 sm:h-11 w-auto" },
] as const;

const CARRIER_IMG_CLASSES = new Map<string, { headerImgClass: string; cardImgClass: string }>(
  TARGET_CARRIERS.map((c) => [c.key, { headerImgClass: c.headerImgClass, cardImgClass: c.cardImgClass }])
);

type RemoteAreaRow = { id?: number | string; company: string; country?: string; iataCode?: string; low?: string | number; high?: string | number; city?: string };
type CarrierResult = { key: string; name: string; logo: string; isRemote: boolean; area?: RemoteAreaRow | null };

export default function RemoteAreaLookupContent({ publicView = false, onBack }: { publicView?: boolean; onBack?: () => void }) {
  const [country, setCountry] = useState("");
  const [city, setCity] = useState("");
  const [zipCode, setZipCode] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [result, setResult] = useState<{ isRemote: boolean; carriers: CarrierResult[]; extraMatches: Array<{ company: string; area: RemoteAreaRow }> } | null>(null);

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
        const match = apiCarriers.find((item: { key?: string; isRemote?: boolean; sampleMatch?: RemoteAreaRow | null }) => item.key === c.key);
        return { ...c, isRemote: Boolean(match?.isRemote), area: match?.sampleMatch ?? undefined };
      });
      const extraMatches: Array<{ company: string; area: RemoteAreaRow }> = Array.isArray(data.extraCarriers)
        ? data.extraCarriers.map((m: { company: string; sampleMatch: RemoteAreaRow }) => ({
            company: m.company,
            area: m.sampleMatch,
          }))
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
    <div className="space-y-3">
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700/80 shadow-sm">
        {/* Card Header */}
        <div className="rounded-t-2xl px-3.5 sm:px-4 py-2.5 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 bg-slate-50/40 dark:bg-slate-800/20">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#0057FF]/10 flex items-center justify-center text-[#0057FF] shrink-0">
              <MapPin className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
                Destination Verification
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Verify remote area surcharge status across active express carriers.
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
        <div className="p-3.5 sm:p-4 space-y-1.5">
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
        <div className="rounded-b-2xl px-3.5 sm:px-4 py-2.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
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
            className="space-y-3"
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {result.carriers.map((carrier) => {
                const imgClass =
                  CARRIER_IMG_CLASSES.get(carrier.key.toUpperCase())?.cardImgClass ?? "h-9 w-auto";
                return (
                  <div
                    key={carrier.key}
                    className={`rounded-2xl border p-3.5 sm:p-4 bg-white dark:bg-slate-900 shadow-sm flex flex-col justify-between gap-2.5 ${
                      carrier.isRemote
                        ? "border-amber-400 dark:border-amber-500 animate-remote-area-blink"
                        : "border-emerald-300 dark:border-emerald-700/70"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="h-14 sm:h-16 min-w-[112px] px-4 rounded-xl border border-slate-200/90 bg-white shadow-xs flex items-center justify-center">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={carrier.logo}
                          alt={carrier.name}
                          className={`${imgClass} object-contain select-none`}
                        />
                      </div>
                      {carrier.isRemote ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 dark:bg-amber-900/50 px-2.5 py-1 text-[11px] font-bold text-amber-800 dark:text-amber-300 animate-pulse shrink-0">
                          <AlertTriangle className="w-3.5 h-3.5" />Remote Area
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-900/50 px-2.5 py-1 text-[11px] font-bold text-emerald-800 dark:text-emerald-300 shrink-0">
                          <CheckCircle2 className="w-3.5 h-3.5" />Standard Area
                        </span>
                      )}
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">{carrier.name}</h3>
                      {carrier.isRemote ? (
                        <div className="mt-1.5 text-xs text-slate-600 dark:text-slate-300 space-y-0.5">
                          <p className="text-amber-700 dark:text-amber-400 font-medium">
                            Remote area surcharge applies
                          </p>
                          {carrier.area?.low != null && carrier.area?.high != null && (
                            <p>
                              Zip range:{" "}
                              <span className="font-semibold">
                                {carrier.area.low} – {carrier.area.high}
                              </span>
                            </p>
                          )}
                          {carrier.area?.city && (
                            <p>
                              Matched city: <span className="font-semibold">{carrier.area.city}</span>
                            </p>
                          )}
                        </div>
                      ) : (
                        <p className="mt-1.5 text-xs text-emerald-700 dark:text-emerald-400">
                          No remote area surcharge. Standard delivery applies.
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            {result.extraMatches.length > 0 && (
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700 p-3 text-xs text-slate-600 dark:text-slate-300 shadow-sm">
                <span className="font-bold text-slate-800 dark:text-white mr-2">
                  Other matching carriers:
                </span>
                {result.extraMatches.map((m) => m.company).join(", ")}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
