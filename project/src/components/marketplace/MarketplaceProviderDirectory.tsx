"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Anchor,
  Building2,
  ChevronLeft,
  ChevronRight,
  Eye,
  GitCompare,
  Globe2,
  Heart,
  Loader2,
  Mail,
  MapPin,
  MessageSquare,
  Package,
  Phone,
  Plane,
  ShieldCheck,
  Star,
  TrainFront,
  Truck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DELIVERY_TIME_WINDOWS,
  GLOBAL_REGIONS,
  PRICE_RANGE_TIERS,
  PROVIDER_TYPES,
  SERVICE_MODES,
  getProviderTypeLabel,
  getServiceModeLabel,
  type MarketplaceSnapshot,
  type PublicVendor,
} from "@/lib/marketplace/types";

const FAVOURITES_STORAGE_KEY = "pss_mkt_favourite_vendors";

function CapabilityIcon({ mode }: { mode: string }) {
  if (mode === "AIR_FREIGHT") return <Plane className="w-3.5 h-3.5 text-sky-600" />;
  if (mode === "SEA_FCL" || mode === "SEA_LCL") return <Anchor className="w-3.5 h-3.5 text-blue-600" />;
  if (mode === "ROAD_FREIGHT") return <Truck className="w-3.5 h-3.5 text-amber-600" />;
  if (mode === "RAIL_FREIGHT") return <TrainFront className="w-3.5 h-3.5 text-indigo-600" />;
  return <Package className="w-3.5 h-3.5 text-emerald-600" />;
}

export default function MarketplaceProviderDirectory({
  vendors,
  externalSearch,
  onExternalSearchChange,
  onDirectInquiry,
  onSnapshotUpdated,
}: {
  vendors: PublicVendor[];
  externalSearch: string;
  onExternalSearchChange: (val: string) => void;
  onDirectInquiry: (vendor: PublicVendor) => void;
  onSnapshotUpdated: (snapshot: MarketplaceSnapshot) => void;
}) {
  const [countryFilter, setCountryFilter] = useState("ALL");
  const [cityFilter, setCityFilter] = useState("");
  const [modeFilter, setModeFilter] = useState("ALL");
  const [regionFilter, setRegionFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [minRating, setMinRating] = useState("0");
  const [priceTierFilter, setPriceTierFilter] = useState("ALL");
  const [deliveryFilter, setDeliveryFilter] = useState("ALL");
  const [favouritesOnly, setFavouritesOnly] = useState(false);

  const [favouriteIds, setFavouriteIds] = useState<number[]>([]);
  const [compareIds, setCompareIds] = useState<number[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [selectedVendorId, setSelectedVendorId] = useState<number | null>(null);
  const selectedVendor = useMemo(
    () => vendors.find((v) => v.id === selectedVendorId) ?? null,
    [vendors, selectedVendorId]
  );

  // Review submission state
  const [revName, setRevName] = useState("");
  const [revCompany, setRevCompany] = useState("");
  const [revRating, setRevRating] = useState("5");
  const [revComment, setRevComment] = useState("");
  const [revSubmitting, setRevSubmitting] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(FAVOURITES_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setFavouriteIds(parsed.filter((n) => typeof n === "number"));
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleFavourite = (id: number) => {
    setFavouriteIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem(FAVOURITES_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const toggleCompare = (id: number) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 4) {
        toast.info("You can compare up to 4 providers side-by-side.");
        return prev;
      }
      return [...prev, id];
    });
  };

  const uniqueCountries = useMemo(
    () => Array.from(new Set(vendors.map((v) => v.country).filter(Boolean))).sort(),
    [vendors]
  );

  const filteredVendors = useMemo(() => {
    const q = externalSearch.trim().toLowerCase();
    const cityQ = cityFilter.trim().toLowerCase();
    const minRatingNum = Number(minRating) || 0;

    return vendors.filter((v) => {
      if (countryFilter !== "ALL" && v.country !== countryFilter) return false;
      if (cityQ && !v.city.toLowerCase().includes(cityQ) && !v.headquarters.toLowerCase().includes(cityQ)) {
        return false;
      }
      if (modeFilter !== "ALL" && !v.serviceModes.includes(modeFilter)) return false;
      if (
        regionFilter !== "ALL" &&
        !v.regionsServed.includes(regionFilter) &&
        !v.regionsServed.includes("Global")
      ) {
        return false;
      }
      if (typeFilter !== "ALL" && v.providerType !== typeFilter) return false;
      if (verifiedOnly && !v.verified) return false;
      if (minRatingNum > 0 && v.rating < minRatingNum) return false;
      if (priceTierFilter !== "ALL" && v.priceRangeTier !== priceTierFilter) return false;
      if (deliveryFilter === "EXPRESS_1_3" && !/1|2|3/.test(v.typicalDeliveryDays)) return false;
      if (deliveryFilter === "STANDARD_3_7" && !/3|4|5|6|7/.test(v.typicalDeliveryDays)) return false;
      if (deliveryFilter === "FREIGHT_7_21" && !/7|10|14|21|30/.test(v.typicalDeliveryDays)) return false;
      if (favouritesOnly && !favouriteIds.includes(v.id)) return false;
      if (!q) return true;
      return (
        v.companyName.toLowerCase().includes(q) ||
        v.city.toLowerCase().includes(q) ||
        v.country.toLowerCase().includes(q) ||
        v.headquarters.toLowerCase().includes(q) ||
        v.operatingCountries.some((c) => c.toLowerCase().includes(q)) ||
        v.description.toLowerCase().includes(q)
      );
    });
  }, [
    vendors,
    externalSearch,
    countryFilter,
    cityFilter,
    modeFilter,
    regionFilter,
    typeFilter,
    verifiedOnly,
    minRating,
    priceTierFilter,
    deliveryFilter,
    favouritesOnly,
    favouriteIds,
  ]);

  useEffect(() => {
    setPage(1);
  }, [
    externalSearch,
    countryFilter,
    cityFilter,
    modeFilter,
    regionFilter,
    typeFilter,
    verifiedOnly,
    minRating,
    priceTierFilter,
    deliveryFilter,
    favouritesOnly,
    pageSize,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredVendors.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedVendors = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredVendors.slice(start, start + pageSize);
  }, [filteredVendors, safePage, pageSize]);

  const comparedVendors = useMemo(
    () => vendors.filter((v) => compareIds.includes(v.id)),
    [vendors, compareIds]
  );

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVendor) return;
    setRevSubmitting(true);
    try {
      const res = await fetch(`/api/marketplace/vendors/${selectedVendor.id}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          authorName: revName,
          company: revCompany,
          rating: Number(revRating),
          comment: revComment,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Failed to post review.");
        return;
      }
      if (data.snapshot) onSnapshotUpdated(data.snapshot);
      setRevName("");
      setRevCompany("");
      setRevRating("5");
      setRevComment("");
      toast.success("Thank you! Your review has been published.");
    } catch {
      toast.error("Unable to submit review.");
    } finally {
      setRevSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Advanced Directory Filter Bar */}
      <div className="rounded-2xl border border-blue-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 sm:p-5 shadow-xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <Input
            value={externalSearch}
            onChange={(e) => onExternalSearchChange(e.target.value)}
            placeholder="Search company, country, service..."
            className="h-9 text-xs"
          />
          <Select value={countryFilter} onValueChange={setCountryFilter}>
            <SelectTrigger className="h-9 text-xs">
              <SelectValue placeholder="All Countries" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Countries</SelectItem>
              {uniqueCountries.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            placeholder="Filter by city / HQ..."
            className="h-9 text-xs"
          />
          <Select value={modeFilter} onValueChange={setModeFilter}>
            <SelectTrigger className="h-9 text-xs">
              <SelectValue placeholder="All Shipping Modes" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Shipping Modes</SelectItem>
              {SERVICE_MODES.map((m) => (
                <SelectItem key={m.value} value={m.value}>
                  {m.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={regionFilter} onValueChange={setRegionFilter}>
            <SelectTrigger className="h-9 text-xs">
              <SelectValue placeholder="Origin / Dest Coverage" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Coverage Regions</SelectItem>
              {GLOBAL_REGIONS.map((r) => (
                <SelectItem key={r} value={r}>
                  {r}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 items-center">
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="h-8 text-xs">
              <SelectValue placeholder="Service Category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Categories</SelectItem>
              {PROVIDER_TYPES.map((p) => (
                <SelectItem key={p.value} value={p.value}>
                  {p.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={minRating} onValueChange={setMinRating}>
            <SelectTrigger className="h-8 text-xs">
              <SelectValue placeholder="Rating" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="0">Any Rating</SelectItem>
              <SelectItem value="4.5">4.5★ &amp; above</SelectItem>
              <SelectItem value="4.8">4.8★ &amp; above</SelectItem>
            </SelectContent>
          </Select>

          <Select value={priceTierFilter} onValueChange={setPriceTierFilter}>
            <SelectTrigger className="h-8 text-xs">
              <SelectValue placeholder="Price Range" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Price Tiers</SelectItem>
              {PRICE_RANGE_TIERS.map((p) => (
                <SelectItem key={p.value} value={p.value}>
                  {p.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={deliveryFilter} onValueChange={setDeliveryFilter}>
            <SelectTrigger className="h-8 text-xs">
              <SelectValue placeholder="Delivery Time" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Any Delivery Time</SelectItem>
              {DELIVERY_TIME_WINDOWS.map((d) => (
                <SelectItem key={d.value} value={d.value}>
                  {d.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <button
            type="button"
            onClick={() => setVerifiedOnly((v) => !v)}
            className={`h-8 rounded-lg border px-2.5 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              verifiedOnly
                ? "bg-[#0057FF] text-white border-[#0057FF]"
                : "bg-[#F8FBFF] dark:bg-zinc-950 border-blue-200 dark:border-zinc-700 text-[#0B1F3A] dark:text-slate-200"
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            Verified Only
          </button>

          <button
            type="button"
            onClick={() => setFavouritesOnly((f) => !f)}
            className={`h-8 rounded-lg border px-2.5 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              favouritesOnly
                ? "bg-rose-600 text-white border-rose-600"
                : "bg-[#F8FBFF] dark:bg-zinc-950 border-blue-200 dark:border-zinc-700 text-[#0B1F3A] dark:text-slate-200"
            }`}
          >
            <Heart className="w-3.5 h-3.5" />
            Favourites ({favouriteIds.length})
          </button>
        </div>
      </div>

      {/* Comparison Selection Bar */}
      {compareIds.length > 0 && (
        <div className="rounded-xl border border-[#0057FF]/30 bg-blue-50/90 dark:bg-blue-950/30 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-semibold text-[#0B1F3A] dark:text-white flex items-center gap-2">
            <GitCompare className="w-4 h-4 text-[#0057FF]" />
            <span>{compareIds.length} provider(s) selected for side-by-side comparison</span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setCompareIds([])}
              className="h-7 text-xs cursor-pointer"
            >
              Clear
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => setCompareOpen(true)}
              className="h-7 rounded-lg bg-[#0057FF] hover:bg-[#0044CC] text-white text-xs font-semibold cursor-pointer"
            >
              Compare Providers ({compareIds.length})
            </Button>
          </div>
        </div>
      )}

      {/* Provider Cards Grid */}
      {pagedVendors.length === 0 ? (
        <div className="rounded-2xl border border-blue-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-10 text-center text-sm text-slate-500">
          No logistics providers match your current filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5">
          {pagedVendors.map((v) => {
            const isFav = favouriteIds.includes(v.id);
            const isCompared = compareIds.includes(v.id);
            return (
              <div
                key={v.id}
                className="rounded-2xl border border-blue-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between gap-3"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {v.logoUrl ? (
                        <>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={v.logoUrl}
                            alt={v.companyName}
                            className="w-8 h-8 rounded-lg object-contain border border-blue-100 bg-white shrink-0"
                          />
                        </>
                      ) : v.countryCode ? (
                        <>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={`https://flagcdn.com/w40/${v.countryCode.toLowerCase()}.png`}
                            alt={v.country}
                            className="w-6 h-4 rounded-[2px] object-cover border border-slate-200 shrink-0"
                          />
                        </>
                      ) : (
                        <Building2 className="w-5 h-5 text-[#0057FF] shrink-0" />
                      )}
                      <div className="min-w-0">
                        <h3 className="text-xs font-bold text-[#0B1F3A] dark:text-white truncate">
                          {v.companyName}
                        </h3>
                        <p className="text-[11px] text-slate-500 truncate">
                          {getProviderTypeLabel(v.providerType)}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleFavourite(v.id)}
                      aria-label="Toggle favourite"
                      className="p-1 rounded-full hover:bg-rose-50 dark:hover:bg-zinc-800 cursor-pointer shrink-0"
                    >
                      <Heart
                        className={`w-4 h-4 ${
                          isFav ? "fill-rose-500 text-rose-500" : "text-slate-400"
                        }`}
                      />
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="inline-flex items-center gap-0.5 font-bold text-amber-600">
                      <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                      {v.rating.toFixed(1)}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span className="font-semibold text-slate-600 dark:text-slate-300">
                      {v.completedShipments.toLocaleString()} jobs
                    </span>
                    {v.isFeatured && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                        Featured
                      </span>
                    )}
                    {v.verified && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-blue-50 dark:bg-blue-950/60 px-1.5 py-0.5 text-[10px] font-bold text-[#0057FF] dark:text-sky-400">
                        <ShieldCheck className="w-2.5 h-2.5" />
                        Verified
                      </span>
                    )}
                  </div>

                  <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 truncate">
                    <MapPin className="w-3 h-3 text-[#0057FF] shrink-0" />
                    HQ: {v.headquarters}
                  </p>

                  <div className="grid grid-cols-2 gap-1.5 text-[10px] bg-[#F8FBFF] dark:bg-zinc-950 rounded-lg p-2 border border-blue-100/70 dark:border-zinc-800">
                    <div>
                      <span className="text-slate-400">Response</span>
                      <p className="font-bold text-[#0B1F3A] dark:text-slate-200">
                        {v.responseRatePct}% (~{v.avgResponseHours}h)
                      </p>
                    </div>
                    <div>
                      <span className="text-slate-400">Experience</span>
                      <p className="font-bold text-[#0B1F3A] dark:text-slate-200">
                        {v.yearsInOperation} yrs · {v.typicalDeliveryDays}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-2 pt-2 border-t border-blue-100/70 dark:border-zinc-800">
                  <div className="flex items-center justify-between gap-1.5">
                    <button
                      type="button"
                      onClick={() => toggleCompare(v.id)}
                      className={`text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                        isCompared ? "text-[#0057FF]" : "text-slate-500 hover:text-[#0B1F3A]"
                      }`}
                    >
                      <GitCompare className="w-3 h-3" />
                      {isCompared ? "Compared ✓" : "Compare"}
                    </button>
                    <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                      {v.serviceAvailability}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setSelectedVendorId(v.id)}
                      className="h-7 rounded-lg text-[11px] font-semibold cursor-pointer"
                    >
                      <Eye className="w-3 h-3 mr-1" />
                      View Profile
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => onDirectInquiry(v)}
                      className="h-7 rounded-lg bg-[#0057FF] hover:bg-[#0044CC] text-white text-[11px] font-semibold cursor-pointer"
                    >
                      <MessageSquare className="w-3 h-3 mr-1" />
                      Inquiry
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 pt-2">
        <span>
          Showing {pagedVendors.length} of {filteredVendors.length} providers
        </span>
        <div className="flex items-center gap-2">
          <select
            value={pageSize}
            onChange={(e) => setPageSize(Number(e.target.value))}
            className="h-8 rounded-lg border border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 text-xs"
          >
            {[10, 20, 50].map((s) => (
              <option key={s} value={s}>
                {s} / page
              </option>
            ))}
          </select>
          <Button
            type="button"
            size="icon"
            variant="outline"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="h-8 w-8 cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </Button>
          <span className="font-semibold text-[#0B1F3A] dark:text-white tabular-nums">
            {safePage} / {totalPages}
          </span>
          <Button
            type="button"
            size="icon"
            variant="outline"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="h-8 w-8 cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>

      {/* Rich Provider Profile Modal */}
      <Dialog open={Boolean(selectedVendor)} onOpenChange={(o) => !o && setSelectedVendorId(null)}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto bg-white dark:bg-zinc-900">
          {selectedVendor && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-3 text-lg">
                  {selectedVendor.logoUrl ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={selectedVendor.logoUrl}
                        alt={selectedVendor.companyName}
                        className="w-10 h-10 rounded-lg object-contain border"
                      />
                    </>
                  ) : null}
                  <div>
                    <div className="flex items-center gap-2">
                      <span>{selectedVendor.companyName}</span>
                      {selectedVendor.verified && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-[#0057FF]">
                          <ShieldCheck className="w-3 h-3" /> Verified
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-normal text-slate-500 mt-0.5">
                      {getProviderTypeLabel(selectedVendor.providerType)} · HQ: {selectedVendor.headquarters}
                    </p>
                  </div>
                </DialogTitle>
                <DialogDescription>{selectedVendor.description}</DialogDescription>
              </DialogHeader>

              <div className="space-y-4 text-xs">
                {/* Key Performance Metrics */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="rounded-xl border p-3 bg-[#F8FBFF] dark:bg-zinc-950">
                    <p className="text-slate-500">Customer Rating</p>
                    <p className="text-base font-extrabold text-amber-600 mt-0.5">
                      ★ {selectedVendor.rating.toFixed(1)} ({selectedVendor.reviews.length} reviews)
                    </p>
                  </div>
                  <div className="rounded-xl border p-3 bg-[#F8FBFF] dark:bg-zinc-950">
                    <p className="text-slate-500">Completed Shipments</p>
                    <p className="text-base font-extrabold text-[#0B1F3A] dark:text-white mt-0.5">
                      {selectedVendor.completedShipments.toLocaleString()}
                    </p>
                  </div>
                  <div className="rounded-xl border p-3 bg-[#F8FBFF] dark:bg-zinc-950">
                    <p className="text-slate-500">Response Rate &amp; Time</p>
                    <p className="text-base font-extrabold text-[#0057FF] mt-0.5">
                      {selectedVendor.responseRatePct}% · ~{selectedVendor.avgResponseHours}h
                    </p>
                  </div>
                  <div className="rounded-xl border p-3 bg-[#F8FBFF] dark:bg-zinc-950">
                    <p className="text-slate-500">Years &amp; Availability</p>
                    <p className="text-base font-extrabold text-emerald-700 mt-0.5">
                      {selectedVendor.yearsInOperation} yrs · {selectedVendor.serviceAvailability}
                    </p>
                  </div>
                </div>

                {/* Capabilities & Coverage */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-xl border p-3 space-y-2">
                    <p className="font-bold text-[#0B1F3A] dark:text-white">
                      Courier, Air, Sea, Road &amp; Rail Capabilities
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedVendor.serviceModes.map((m) => (
                        <span
                          key={m}
                          className="inline-flex items-center gap-1 rounded-full bg-blue-50 dark:bg-zinc-800 px-2.5 py-1 text-[11px] font-semibold"
                        >
                          <CapabilityIcon mode={m} />
                          {getServiceModeLabel(m)}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="rounded-xl border p-3 space-y-2">
                    <p className="font-bold text-[#0B1F3A] dark:text-white">
                      Operating Countries &amp; Regions
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedVendor.operatingCountries.map((c) => (
                        <span
                          key={c}
                          className="rounded-md bg-slate-100 dark:bg-zinc-800 px-2 py-0.5 text-[11px] font-semibold"
                        >
                          {c}
                        </span>
                      ))}
                      {selectedVendor.regionsServed.map((r) => (
                        <span
                          key={r}
                          className="rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 text-[11px] font-semibold"
                        >
                          {r}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Registration & Contact Details */}
                <div className="rounded-xl border p-3 flex flex-wrap items-center justify-between gap-3 bg-[#F8FBFF]/60 dark:bg-zinc-950">
                  <div className="space-y-1">
                    <p className="font-bold text-[#0B1F3A] dark:text-white">
                      Registration &amp; Contact Information
                    </p>
                    <div className="flex flex-wrap items-center gap-4 text-slate-600 dark:text-slate-300">
                      {selectedVendor.registrationNumber && (
                        <span>Reg #: <strong>{selectedVendor.registrationNumber}</strong></span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <Mail className="w-3.5 h-3.5 text-[#0057FF]" />
                        {selectedVendor.contactEmail}
                      </span>
                      {selectedVendor.contactPhone && (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="w-3.5 h-3.5 text-[#0057FF]" />
                          {selectedVendor.contactPhone}
                        </span>
                      )}
                      {selectedVendor.website && (
                        <a
                          href={selectedVendor.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#0057FF] hover:underline"
                        >
                          <Globe2 className="w-3.5 h-3.5" />
                          Website
                        </a>
                      )}
                    </div>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      const v = selectedVendor;
                      setSelectedVendorId(null);
                      onDirectInquiry(v);
                    }}
                    className="rounded-lg bg-[#0057FF] hover:bg-[#0044CC] text-white text-xs font-semibold cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5 mr-1.5" />
                    Send Direct Inquiry
                  </Button>
                </div>

                {/* Customer Ratings & Reviews */}
                <div className="space-y-3 border-t pt-3">
                  <p className="font-bold text-sm text-[#0B1F3A] dark:text-white">
                    Customer Ratings &amp; Reviews ({selectedVendor.reviews.length})
                  </p>
                  {selectedVendor.reviews.length === 0 ? (
                    <p className="text-slate-400">No written reviews yet. Be the first to review this provider.</p>
                  ) : (
                    <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                      {selectedVendor.reviews.map((rev) => (
                        <div key={rev.id} className="rounded-lg border p-2.5 bg-slate-50/70 dark:bg-zinc-950">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-[#0B1F3A] dark:text-white">
                              {rev.authorName}
                              {rev.company ? ` (${rev.company})` : ""}
                            </span>
                            <span className="font-bold text-amber-600">★ {rev.rating.toFixed(1)}</span>
                          </div>
                          <p className="text-slate-600 dark:text-slate-300 mt-1">{rev.comment}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  <form onSubmit={handleReviewSubmit} className="rounded-xl border p-3 space-y-2 bg-[#F8FBFF]/60 dark:bg-zinc-950">
                    <p className="font-bold text-[#0B1F3A] dark:text-white">Leave a Customer Review</p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <Input
                        required
                        value={revName}
                        onChange={(e) => setRevName(e.target.value)}
                        placeholder="Your name *"
                        className="h-8 text-xs"
                      />
                      <Input
                        value={revCompany}
                        onChange={(e) => setRevCompany(e.target.value)}
                        placeholder="Company (optional)"
                        className="h-8 text-xs"
                      />
                      <Select value={revRating} onValueChange={setRevRating}>
                        <SelectTrigger className="h-8 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {["5", "4.5", "4", "3", "2", "1"].map((r) => (
                            <SelectItem key={r} value={r}>
                              {r} Stars
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <Textarea
                      required
                      rows={2}
                      value={revComment}
                      onChange={(e) => setRevComment(e.target.value)}
                      placeholder="Share your shipping experience..."
                      className="text-xs"
                    />
                    <div className="flex justify-end">
                      <Button
                        type="submit"
                        size="sm"
                        disabled={revSubmitting}
                        className="h-8 rounded-lg bg-[#0057FF] hover:bg-[#0044CC] text-white text-xs font-semibold cursor-pointer"
                      >
                        {revSubmitting ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : null}
                        Submit Review
                      </Button>
                    </div>
                  </form>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Side-by-Side Provider Comparison Modal */}
      <Dialog open={compareOpen} onOpenChange={setCompareOpen}>
        <DialogContent className="max-w-4xl max-h-[85vh] overflow-y-auto bg-white dark:bg-zinc-900">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <GitCompare className="w-5 h-5 text-[#0057FF]" />
              Side-by-Side Provider Comparison ({comparedVendors.length})
            </DialogTitle>
            <DialogDescription>
              Compare ratings, capabilities, response times, pricing tiers, and completed shipments.
            </DialogDescription>
          </DialogHeader>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b bg-[#F8FBFF] dark:bg-zinc-950">
                  <th className="p-2.5 font-bold">Attribute</th>
                  {comparedVendors.map((v) => (
                    <th key={v.id} className="p-2.5 font-bold text-[#0057FF]">
                      <div className="flex items-center justify-between gap-1">
                        <span>{v.companyName}</span>
                        <button
                          type="button"
                          onClick={() => toggleCompare(v.id)}
                          className="text-slate-400 hover:text-rose-500 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                <tr>
                  <td className="p-2.5 font-semibold">Category</td>
                  {comparedVendors.map((v) => (
                    <td key={v.id} className="p-2.5">{getProviderTypeLabel(v.providerType)}</td>
                  ))}
                </tr>
                <tr>
                  <td className="p-2.5 font-semibold">Headquarters</td>
                  {comparedVendors.map((v) => (
                    <td key={v.id} className="p-2.5">{v.headquarters}</td>
                  ))}
                </tr>
                <tr>
                  <td className="p-2.5 font-semibold">Verification &amp; Rating</td>
                  {comparedVendors.map((v) => (
                    <td key={v.id} className="p-2.5">
                      ★ {v.rating.toFixed(1)} · {v.verified ? "Verified ✓" : "Standard"}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-2.5 font-semibold">Completed Shipments</td>
                  {comparedVendors.map((v) => (
                    <td key={v.id} className="p-2.5 font-bold">{v.completedShipments.toLocaleString()}</td>
                  ))}
                </tr>
                <tr>
                  <td className="p-2.5 font-semibold">Response Rate &amp; Time</td>
                  {comparedVendors.map((v) => (
                    <td key={v.id} className="p-2.5">{v.responseRatePct}% (~{v.avgResponseHours}h)</td>
                  ))}
                </tr>
                <tr>
                  <td className="p-2.5 font-semibold">Years &amp; Availability</td>
                  {comparedVendors.map((v) => (
                    <td key={v.id} className="p-2.5">{v.yearsInOperation} yrs · {v.serviceAvailability}</td>
                  ))}
                </tr>
                <tr>
                  <td className="p-2.5 font-semibold">Price Tier &amp; Delivery</td>
                  {comparedVendors.map((v) => (
                    <td key={v.id} className="p-2.5">{v.priceRangeTier} · {v.typicalDeliveryDays}</td>
                  ))}
                </tr>
                <tr>
                  <td className="p-2.5 font-semibold">Capabilities</td>
                  {comparedVendors.map((v) => (
                    <td key={v.id} className="p-2.5">
                      {v.serviceModes.map(getServiceModeLabel).join(", ")}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-2.5 font-semibold">Action</td>
                  {comparedVendors.map((v) => (
                    <td key={v.id} className="p-2.5">
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => {
                          setCompareOpen(false);
                          onDirectInquiry(v);
                        }}
                        className="h-7 rounded-md bg-[#0057FF] hover:bg-[#0044CC] text-white text-[11px] cursor-pointer"
                      >
                        Direct Inquiry
                      </Button>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
