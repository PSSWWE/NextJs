"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Clock,
  Copy,
  Download,
  FileText,
  Info,
  Layers,
  LayoutGrid,
  Mail,
  Package,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Sparkles,
  Table2,
  Trash2,
  TrendingDown,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { CountryCityPostalGroup } from "@/components/ui/location-pickers";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  escapeQuoteCsvCell,
  type PublicRateTier,
} from "@/lib/tools/publicRateCompare";
import {
  calculateShipmentWeights,
  type PackageLineInput,
} from "@/lib/tools/volumetricCalculator";

interface QuoteItem {
  id: string;
  carrier: string;
  service: string;
  serviceLabel: string;
  tier: PublicRateTier;
  originHub: string;
  logo: string | null;
  zone: string;
  weight: number;
  price: number;
  pricePerKg: number;
  transitLabel: string;
  minDays: number;
  maxDays: number;
  deltaVsCheapest: number;
  savingsVsMax: number;
  isCheapest: boolean;
  isFastest: boolean;
  isBestValue: boolean;
  isRemoteArea: boolean;
  isOriginRemote: boolean;
  isDestinationRemote: boolean;
  remoteAreaLabel: string | null;
}

interface CalcResponse {
  success: boolean;
  error?: string;
  currency: string;
  route: {
    origin: string;
    originCity: string;
    originZip: string;
    destination: string;
    destinationCity: string;
    destinationZip: string;
    shippingAs?: "individual" | "business";
    isImportShipment?: boolean;
    isBusinessAddress?: boolean;
    docType: string;
  };
  weight: {
    actualWeight: number;
    volumetricWeight: number;
    billedWeight: number;
    basis: "actual" | "volumetric";
  };
  remoteCheckPerformed: boolean;
  isOriginRemote: boolean;
  isDestinationRemote: boolean;
  isRemoteAreaDetected: boolean;
  originRemoteCarriers: string[];
  destinationRemoteCarriers: string[];
  remoteCarriers: string[];
  carriers: string[];
  tierCounts: Record<"all" | "express" | "standard" | "economy" | "other", number>;
  cheapest: QuoteItem | null;
  fastest: QuoteItem | null;
  bestValue: QuoteItem | null;
  quotes: QuoteItem[];
}

type SortKey = "price_asc" | "price_per_kg" | "fastest" | "savings_desc";
type ViewMode = "cards" | "table";
type CurrencyCode = "PKR" | "USD" | "EUR" | "GBP" | "AED" | "SAR";

const CURRENCIES: CurrencyCode[] = ["PKR", "USD", "EUR", "GBP", "AED", "SAR"];
const DEFAULT_DOC_TYPES = ["Document", "Non Document", "FedEx Pak", "Envelope"];

let pkgSeq = 1;
const nextPkgId = () => `rc-pkg-${Date.now()}-${pkgSeq++}`;
const createEmptyPkg = (label = "Box 1"): PackageLineInput => ({
  id: nextPkgId(),
  label,
  qty: 1,
  length: 0,
  width: 0,
  height: 0,
  actualWeight: 0,
});
const fmtNum = (n: number, maxFrac = 2) =>
  n.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: maxFrac });

function DocIcon({ docType }: { docType: string }) {
  const lower = docType.toLowerCase();
  if (lower.includes("envelope") || lower === "document") return <Mail className="w-4 h-4" />;
  if (lower.includes("pak")) return <FileText className="w-4 h-4" />;
  return <Package className="w-4 h-4" />;
}

function GreenCheckBadge() {
  return (
    <span className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#4B7F2C] text-white shrink-0">
      <Check className="h-2.5 w-2.5 stroke-[3]" />
    </span>
  );
}

const NO_SPINNER =
  "[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none";

export default function PublicRateCompareContent() {
  const [docTypes, setDocTypes] = useState<string[]>(DEFAULT_DOC_TYPES);

  const [origin, setOrigin] = useState("Pakistan");
  const [originCity, setOriginCity] = useState("");
  const [originZip, setOriginZip] = useState("");
  const [destination, setDestination] = useState("");
  const [destinationCity, setDestinationCity] = useState("");
  const [destinationZip, setDestinationZip] = useState("");
  const [docType, setDocType] = useState("Non Document");
  const [packages, setPackages] = useState<PackageLineInput[]>([
    { id: "rc-init-1", label: "Box 1", qty: 1, length: 0, width: 0, height: 0, actualWeight: 0 },
  ]);

  const [shippingAs, setShippingAs] = useState<"individual" | "business">("individual");
  const [isImportShipment, setIsImportShipment] = useState(false);
  const [isBusinessAddress, setIsBusinessAddress] = useState(false);
  const [step2Open, setStep2Open] = useState(false);

  const step2Ref = useRef<HTMLDivElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CalcResponse | null>(null);
  const [searchTick, setSearchTick] = useState(0);

  // Dynamic filters, sort, currency & compare tray
  const [tierFilter, setTierFilter] = useState<"all" | "express" | "standard" | "economy">("all");
  const [selectedCarrier, setSelectedCarrier] = useState<string>("all");
  const [filterQuery, setFilterQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortKey>("price_asc");
  const [viewMode, setViewMode] = useState<ViewMode>("cards");
  const [currency, setCurrency] = useState<CurrencyCode>("PKR");
  const [fxRates, setFxRates] = useState<Record<string, number>>({ PKR: 1 });
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  // Fetch dynamic catalog metadata (docTypes)
  useEffect(() => {
    let active = true;
    fetch("/api/public/rate-calc", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.success) return;
        if (Array.isArray(data.docTypes) && data.docTypes.length > 0) {
          setDocTypes(data.docTypes);
          if (!data.docTypes.includes(docType)) setDocType(data.docTypes[0]);
        }
      })
      .catch(() => { /* fallback to defaults */ });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fetch live exchange rates relative to PKR for dynamic currency switcher
  useEffect(() => {
    let active = true;
    fetch("/api/currency/rates?base=PKR")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.rates) return;
        setFxRates(data.rates as Record<string, number>);
      })
      .catch(() => { /* keep PKR */ });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!result || searchTick === 0) return;
    const raf = requestAnimationFrame(() => {
      resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
    return () => cancelAnimationFrame(raf);
  }, [result, searchTick]);

  const convert = (pkrAmount: number): number => {
    const factor = currency === "PKR" ? 1 : fxRates[currency] || 0;
    return factor > 0 ? pkrAmount * factor : pkrAmount;
  };

  const formatPrice = (pkrAmount: number): string => {
    const val = convert(pkrAmount);
    const activeCode = currency !== "PKR" && fxRates[currency] ? currency : "PKR";
    const prefix = activeCode === "PKR" ? "Rs. " : `${activeCode} `;
    return `${prefix}${val.toLocaleString("en-US", {
      minimumFractionDigits: activeCode === "PKR" ? 0 : 2,
      maximumFractionDigits: activeCode === "PKR" ? 0 : 2,
    })}`;
  };

  const manifest = useMemo(
    () =>
      calculateShipmentWeights({
        packages,
        dimUnit: "cm",
        weightUnit: "kg",
        divisorCm3PerKg: 5000,
        rounding: "half_kg",
        ratePerKg: null,
      }),
    [packages]
  );

  const updatePackage = (
    id: string,
    field: keyof Omit<PackageLineInput, "id">,
    value: string
  ) => {
    setPackages((prev) =>
      prev.map((p) =>
        p.id === id
          ? {
              ...p,
              [field]: field === "label" ? value : value === "" ? 0 : Math.max(0, Number(value)),
            }
          : p
      )
    );
  };

  const addPackage = () => {
    setPackages((prev) => [...prev, createEmptyPkg(`Box ${prev.length + 1}`)]);
  };

  const duplicatePackage = (row: PackageLineInput) => {
    setPackages((prev) => [...prev, { ...row, id: nextPkgId(), label: `${row.label} (Copy)` }]);
  };

  const removePackage = (id: string) => {
    setPackages((prev) => (prev.length > 1 ? prev.filter((p) => p.id !== id) : prev));
  };

  const handleDescribeShipment = () => {
    if (!origin || !destination) {
      toast.error("Please select both origin and destination countries.");
      return;
    }

    setStep2Open(true);
    setError(null);
    requestAnimationFrame(() => {
      step2Ref.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  };

  const handleCalculate = async () => {
    if (!origin || !destination || !docType) {
      toast.error("Select origin, destination country, and package type.");
      return;
    }
    const chargeableKg = manifest.billedChargeableKg;
    if (!Number.isFinite(chargeableKg) || chargeableKg <= 0) {
      toast.error("Enter valid package weight or dimensions before searching.");
      return;
    }

    setLoading(true);
    setError(null);
    setCompareIds([]);
    try {
      const res = await fetch("/api/public/rate-calc", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "calculate",
          origin,
          originCity: originCity.trim(),
          originZip: originZip.trim(),
          destination,
          destinationCity: destinationCity.trim(),
          destinationZip: destinationZip.trim(),
          shippingAs,
          isImportShipment,
          isBusinessAddress,
          docType,
          weight: chargeableKg,
          length: 0,
          width: 0,
          height: 0,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as CalcResponse;
      if (!res.ok || !json.success) {
        setResult(null);
        setError(json.error || "No matching rates found for this route.");
        return;
      }
      setResult({
        ...json,
        weight: {
          actualWeight: manifest.totalActualKg,
          volumetricWeight: manifest.totalVolKg,
          billedWeight: chargeableKg,
          basis: manifest.billedBasis === "volumetric" ? "volumetric" : "actual",
        },
      });
      setTierFilter("all");
      setSelectedCarrier("all");
      setFilterQuery("");
      setSearchTick((t) => t + 1);
    } catch {
      setResult(null);
      setError("Unable to calculate rates right now. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleToggleImport = (checked: boolean) => {
    setIsImportShipment(checked);
    const prevOrigin = origin;
    const prevOriginCity = originCity;
    const prevOriginZip = originZip;
    setOrigin(destination);
    setOriginCity(destinationCity);
    setOriginZip(destinationZip);
    setDestination(prevOrigin);
    setDestinationCity(prevOriginCity);
    setDestinationZip(prevOriginZip);
    setResult(null);
    setError(null);
    setCompareIds([]);
  };

  const handleReset = () => {
    setShippingAs("individual");
    setIsImportShipment(false);
    setIsBusinessAddress(false);
    setOrigin("Pakistan");
    setOriginCity("");
    setOriginZip("");
    setDestination("");
    setDestinationCity("");
    setDestinationZip("");
    setPackages([createEmptyPkg("Box 1")]);
    setStep2Open(false);
    setError(null);
    setResult(null);
    setCompareIds([]);
    setTierFilter("all");
    setSelectedCarrier("all");
    setFilterQuery("");
  };

  const visibleQuotes = useMemo(() => {
    if (!result?.quotes) return [];
    const q = filterQuery.trim().toLowerCase();
    const list = result.quotes.filter((item) => {
      if (tierFilter !== "all" && item.tier !== tierFilter) return false;
      if (selectedCarrier !== "all" && item.carrier !== selectedCarrier) return false;
      if (
        q &&
        !item.carrier.toLowerCase().includes(q) &&
        !item.service.toLowerCase().includes(q) &&
        !item.serviceLabel.toLowerCase().includes(q) &&
        !item.originHub.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
    return [...list].sort((a, b) => {
      if (sortBy === "price_per_kg") return a.pricePerKg - b.pricePerKg || a.price - b.price;
      if (sortBy === "fastest") return a.minDays - b.minDays || a.price - b.price;
      if (sortBy === "savings_desc") return b.savingsVsMax - a.savingsVsMax || a.price - b.price;
      return a.price - b.price || a.minDays - b.minDays;
    });
  }, [result, tierFilter, selectedCarrier, filterQuery, sortBy]);

  const compareQuotes = useMemo(
    () => (result?.quotes ?? []).filter((q) => compareIds.includes(q.id)),
    [result, compareIds]
  );

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= 4) {
        toast.info("Select up to 4 options for side-by-side comparison.");
        return prev;
      }
      return [...prev, id];
    });
  };

  const handleCopySummary = async () => {
    if (!result || visibleQuotes.length === 0) return;
    const lines = visibleQuotes.slice(0, 10).map(
      (q, i) =>
        `${i + 1}. ${q.carrier} (${q.service}) — ${formatPrice(q.price)} | ${formatPrice(q.pricePerKg)}/kg | ${q.transitLabel} | Origin: ${q.originHub}`
    );
    const text = [
      `Shipping Rate Comparison: ${result.route.origin} → ${result.route.destination}`,
      `Type: ${result.route.docType} | Chargeable Weight: ${result.weight.billedWeight} kg (${result.weight.basis})`,
      result.isRemoteAreaDetected ? "Notice: Remote area surcharge may apply for selected carriers." : "",
      "",
      ...lines,
    ]
      .filter((line, idx) => idx === 2 ? Boolean(line) : true)
      .join("\n");

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success("Rate comparison copied to clipboard");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Failed to copy comparison");
    }
  };

  const handleExportCsv = () => {
    if (!result || visibleQuotes.length === 0) return;
    const header = [
      "Carrier",
      "Service",
      "Tier",
      "Origin Hub",
      "Zone",
      "Weight (kg)",
      `Price (${currency})`,
      `Price/kg (${currency})`,
      "Transit Estimate",
      "Remote Area",
    ]
      .map(escapeQuoteCsvCell)
      .join(",");

    const rows = visibleQuotes.map((q) =>
      [
        q.carrier,
        q.service,
        q.tier,
        q.originHub,
        q.zone,
        q.weight,
        Number(convert(q.price).toFixed(2)),
        Number(convert(q.pricePerKg).toFixed(2)),
        q.transitLabel,
        q.isRemoteArea ? `Yes (${q.remoteAreaLabel || "Remote"})` : "No",
      ]
        .map(escapeQuoteCsvCell)
        .join(",")
    );

    const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `pss-rates-${result.route.destination.toLowerCase().replace(/\s+/g, "-")}-${result.weight.billedWeight}kg.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Comparison exported as CSV");
  };

  const onEnterCalc = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      void handleCalculate();
    }
  };

  return (
    <div className="space-y-4">
      {/* ── CARD 1: Shipping Profile & Route (matched style & font with Card 2) ── */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700/80 shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-50/40 dark:bg-slate-800/20">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">I&apos;m shipping as</h2>
          <div className="flex items-center gap-1.5">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isImportShipment}
                onChange={(e) => handleToggleImport(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 accent-[#0057FF] cursor-pointer"
              />
              <span>Create an import shipment</span>
            </label>
            <span
              title="Check this if you are importing a shipment into your country from an overseas sender."
              className="inline-flex text-slate-500 dark:text-slate-400"
            >
              <Info className="w-3.5 h-3.5" />
            </span>
          </div>
        </div>

        <div className="p-4 space-y-3.5">
          {/* Individual / Business cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {([
              {
                id: "individual" as const,
                title: "Individual",
                subtitle: "Shipping for personal use, gifts, or household items",
              },
              {
                id: "business" as const,
                title: "Business",
                subtitle: "Shipping for commercial purposes with VAT/Tax ID",
              },
            ]).map((opt) => {
              const active = shippingAs === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setShippingAs(opt.id)}
                  className={`w-full text-left rounded-lg border px-3.5 py-2.5 flex items-start justify-between gap-2.5 transition-all cursor-pointer ${
                    active
                      ? "border-[#4B7F2C] bg-emerald-50/25 dark:bg-emerald-950/20 ring-1 ring-[#4B7F2C]/25"
                      : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 hover:border-slate-300"
                  }`}
                >
                  <div className="space-y-0.5 min-w-0">
                    <p className={`text-xs ${active ? "font-bold text-slate-900 dark:text-white" : "font-semibold text-slate-700 dark:text-slate-200"}`}>
                      {opt.title}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                      {opt.subtitle}
                    </p>
                  </div>
                  {active && (
                    <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#4B7F2C] text-white shrink-0 mt-0.5">
                      <Check className="h-2.5 w-2.5 stroke-[3]" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* From → To */}
          <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-3.5 items-start pt-1">
            <div className="space-y-2">
              <h3 className="text-[10px] font-bold uppercase tracking-wider text-slate-500">From</h3>
              <CountryCityPostalGroup
                country={origin}
                city={originCity}
                postalCode={originZip}
                disableWhenNoCountry
                onCountryChange={(v) => {
                  setOrigin(v);
                  setOriginCity("");
                  setOriginZip("");
                }}
                onCityChange={setOriginCity}
                onPostalChange={setOriginZip}
                onSelectSuggestion={(e) => {
                  setOriginCity(e.city);
                  if (e.postalCode) setOriginZip(e.postalCode);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleDescribeShipment();
                  }
                }}
              />
            </div>

            <div className="flex items-center justify-center md:self-center md:mt-5">
              <ArrowRight className="w-5 h-5 text-slate-700 dark:text-white stroke-[2.5] rotate-90 md:rotate-0" />
            </div>

            <div className="space-y-2">
              <h3 className="text-[10px] font-bold uppercase tracking-wider text-slate-500">To</h3>
              <CountryCityPostalGroup
                country={destination}
                city={destinationCity}
                postalCode={destinationZip}
                disableWhenNoCountry
                onCountryChange={(v) => {
                  setDestination(v);
                  setDestinationCity("");
                  setDestinationZip("");
                }}
                onCityChange={setDestinationCity}
                onPostalChange={setDestinationZip}
                onSelectSuggestion={(e) => {
                  setDestinationCity(e.city);
                  if (e.postalCode) setDestinationZip(e.postalCode);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleDescribeShipment();
                  }
                }}
              />
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer select-none pt-0.5">
                <input
                  type="checkbox"
                  checked={isBusinessAddress}
                  onChange={(e) => setIsBusinessAddress(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 accent-[#0057FF] cursor-pointer"
                />
                <span>I&apos;m shipping to a business address</span>
              </label>
            </div>
          </div>
        </div>

        {/* Step 1 Footer Bar matching Card 2 */}
        <div className="px-4 py-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Select your origin and destination route, then click{" "}
            <span className="font-semibold text-slate-700 dark:text-slate-200">Describe your Shipment</span>{" "}
            to add packages.
          </p>
          <div className="flex items-center justify-end shrink-0">
            <Button
              type="button"
              onClick={handleDescribeShipment}
              className="h-9 px-5 text-xs font-semibold rounded-lg bg-[#0057FF] hover:bg-[#0046D5] text-white cursor-pointer"
            >
              Describe your Shipment
              <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
            </Button>
          </div>
        </div>
      </div>

      {/* ── CARD 2: Describe your Shipment (Package Manifest format, no remote marks) ── */}
      {step2Open && (
        <div
          ref={step2Ref}
          className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700/80 shadow-sm overflow-hidden scroll-mt-20"
        >
          {/* Manifest Header */}
          <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-50/40 dark:bg-slate-800/20">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#0057FF]" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Describe your Shipment ({manifest.totalPieces} {manifest.totalPieces === 1 ? "piece" : "pieces"})
              </h2>
            </div>
            <Button
              type="button"
              size="sm"
              onClick={addPackage}
              className="h-8 px-3 text-xs font-semibold rounded-lg bg-[#0057FF] hover:bg-[#0046D5] text-white gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Package
            </Button>
          </div>

          {/* Shipment Type Pills */}
          <div className="px-4 py-2.5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-1">
              Type:
            </span>
            {docTypes.map((dt) => {
              const active = docType === dt;
              return (
                <button
                  key={dt}
                  type="button"
                  onClick={() => setDocType(dt)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold border transition-colors cursor-pointer ${
                    active
                      ? "bg-blue-50 border-[#0057FF] text-[#0057FF] dark:bg-blue-950/30"
                      : "bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800"
                  }`}
                >
                  <DocIcon docType={dt} />
                  <span>{dt}</span>
                </button>
              );
            })}
          </div>

          {/* Package Manifest Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200/80 dark:border-slate-700 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-3 py-2 min-w-[160px]">Description</th>
                  <th className="px-1.5 py-2 w-[76px]">Qty</th>
                  <th className="px-1.5 py-2 w-[88px]">L (CM)</th>
                  <th className="px-1.5 py-2 w-[88px]">W (CM)</th>
                  <th className="px-1.5 py-2 w-[88px]">H (CM)</th>
                  <th className="px-1.5 py-2 w-[98px]">Wt (KG)</th>
                  <th className="px-2 py-2 text-right whitespace-nowrap">Vol Wt (KG)</th>
                  <th className="px-2 py-2 text-right whitespace-nowrap">Chargeable</th>
                  <th className="px-3 py-2 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {packages.map((pkg) => {
                  const computed = manifest.lines.find((l) => l.id === pkg.id);
                  const hasLabel = pkg.label.trim().length > 0;
                  const hasQty = pkg.qty > 0;
                  const hasL = pkg.length > 0;
                  const hasW = pkg.width > 0;
                  const hasH = pkg.height > 0;
                  const hasWt = pkg.actualWeight > 0;
                  return (
                    <tr key={pkg.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/20">
                      <td className="px-3 py-2">
                        <div className="relative">
                          <Input
                            value={pkg.label}
                            onChange={(e) => updatePackage(pkg.id, "label", e.target.value)}
                            onKeyDown={onEnterCalc}
                            className={`h-8 text-xs rounded-lg ${hasLabel ? "pr-6" : ""}`}
                          />
                          {hasLabel && <GreenCheckBadge />}
                        </div>
                      </td>
                      <td className="px-1.5 py-2">
                        <div className="relative">
                          <Input
                            type="number"
                            min="1"
                            step="1"
                            value={pkg.qty || ""}
                            onChange={(e) => updatePackage(pkg.id, "qty", e.target.value)}
                            onKeyDown={onEnterCalc}
                            className={`h-8 text-xs text-center rounded-lg tabular-nums ${NO_SPINNER} ${hasQty ? "pr-5" : ""}`}
                          />
                          {hasQty && <GreenCheckBadge />}
                        </div>
                      </td>
                      <td className="px-1.5 py-2">
                        <div className="relative">
                          <Input
                            type="number"
                            min="0"
                            step="0.1"
                            value={pkg.length || ""}
                            onChange={(e) => updatePackage(pkg.id, "length", e.target.value)}
                            onKeyDown={onEnterCalc}
                            className={`h-8 text-xs text-center rounded-lg tabular-nums ${NO_SPINNER} ${hasL ? "pr-5" : ""}`}
                          />
                          {hasL && <GreenCheckBadge />}
                        </div>
                      </td>
                      <td className="px-1.5 py-2">
                        <div className="relative">
                          <Input
                            type="number"
                            min="0"
                            step="0.1"
                            value={pkg.width || ""}
                            onChange={(e) => updatePackage(pkg.id, "width", e.target.value)}
                            onKeyDown={onEnterCalc}
                            className={`h-8 text-xs text-center rounded-lg tabular-nums ${NO_SPINNER} ${hasW ? "pr-5" : ""}`}
                          />
                          {hasW && <GreenCheckBadge />}
                        </div>
                      </td>
                      <td className="px-1.5 py-2">
                        <div className="relative">
                          <Input
                            type="number"
                            min="0"
                            step="0.1"
                            value={pkg.height || ""}
                            onChange={(e) => updatePackage(pkg.id, "height", e.target.value)}
                            onKeyDown={onEnterCalc}
                            className={`h-8 text-xs text-center rounded-lg tabular-nums ${NO_SPINNER} ${hasH ? "pr-5" : ""}`}
                          />
                          {hasH && <GreenCheckBadge />}
                        </div>
                      </td>
                      <td className="px-1.5 py-2">
                        <div className="relative">
                          <Input
                            type="number"
                            min="0"
                            step="0.1"
                            value={pkg.actualWeight || ""}
                            onChange={(e) => updatePackage(pkg.id, "actualWeight", e.target.value)}
                            onKeyDown={onEnterCalc}
                            className={`h-8 text-xs text-center rounded-lg tabular-nums ${NO_SPINNER} ${hasWt ? "pr-5" : ""}`}
                          />
                          {hasWt && <GreenCheckBadge />}
                        </div>
                      </td>
                      <td className="px-2 py-2 text-right tabular-nums font-semibold text-sky-700 dark:text-sky-400 whitespace-nowrap">
                        {computed ? `${fmtNum(computed.totalVolKg)} kg` : "—"}
                      </td>
                      <td className="px-2 py-2 text-right whitespace-nowrap">
                        {computed ? (
                          <div className="inline-flex items-center gap-1">
                            <span className="font-bold tabular-nums text-slate-900 dark:text-white">
                              {fmtNum(computed.billedChargeableKg)} kg
                            </span>
                            <Badge
                              variant="outline"
                              className={`text-[9px] px-1 py-0 ${
                                computed.billedBasis === "volumetric"
                                  ? "bg-amber-50 text-amber-700 border-amber-200"
                                  : "bg-emerald-50 text-emerald-700 border-emerald-200"
                              }`}
                            >
                              {computed.billedBasis === "volumetric" ? "VOL" : "ACT"}
                            </Badge>
                          </div>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-3 py-2 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => duplicatePackage(pkg)}
                            title="Duplicate row"
                            className="p-1.5 rounded-md text-slate-400 hover:text-[#0057FF] hover:bg-blue-50 cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removePackage(pkg.id)}
                            disabled={packages.length <= 1}
                            title="Remove row"
                            className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-30 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Action Bar: Reset & Search */}
          <div className="px-4 py-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {manifest.billedChargeableKg > 0 ? (
                <>
                  Total: <strong className="text-slate-700 dark:text-slate-200">{manifest.totalPieces} {manifest.totalPieces === 1 ? "piece" : "pieces"}</strong>
                  {" · "}Chargeable: <strong className="text-slate-700 dark:text-slate-200">{fmtNum(manifest.billedChargeableKg)} kg</strong>
                  {" — "}click <span className="font-semibold text-slate-700 dark:text-slate-200">Search</span> to view quotes and compare carriers.
                </>
              ) : (
                <>
                  Configure package dimensions and weight, then click <span className="font-semibold text-slate-700 dark:text-slate-200">Search</span> to view quotes and compare carriers.
                </>
              )}
            </p>
            <div className="flex items-center justify-end gap-2 shrink-0">
              <Button
                type="button"
                variant="outline"
                onClick={handleReset}
                className="h-9 px-3.5 text-xs font-semibold rounded-lg cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
                Reset
              </Button>
              <Button
                type="button"
                disabled={loading}
                onClick={() => void handleCalculate()}
                className="h-9 px-5 text-xs font-semibold rounded-lg bg-[#0057FF] hover:bg-[#0046D5] text-white cursor-pointer"
              >
                <Search className="w-3.5 h-3.5 mr-1.5" />
                {loading ? "Searching..." : "Search"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/30 dark:border-rose-900 px-4 py-3 text-sm text-rose-700 dark:text-rose-300 font-medium text-center">
          {error}
        </div>
      )}

      {/* Results Section */}
      {result && (
        <div ref={resultsRef} className="space-y-4 scroll-mt-20">
          {result.isRemoteAreaDetected && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 px-4 py-2.5 flex items-start gap-2 text-xs sm:text-sm text-amber-800 dark:text-amber-300">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                <strong>Remote / Extended Area Detected:</strong>{" "}
                {result.isOriginRemote && result.isDestinationRemote
                  ? `Both origin (${result.route.originCity || result.route.originZip}) and destination (${result.route.destinationCity || result.route.destinationZip}) are remote areas`
                  : result.isOriginRemote
                    ? `Origin (${result.route.originCity || result.route.originZip}) is a remote area`
                    : `Destination (${result.route.destinationCity || result.route.destinationZip}) is a remote area`}{" "}
                for <strong>{result.remoteCarriers.join(", ")}</strong>. Additional carrier surcharges may apply on flagged options.
              </span>
            </div>
          )}

          {/* KPI Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                <TrendingDown className="w-3.5 h-3.5" /> Lowest Rate
              </p>
              <p className="text-2xl font-black text-slate-900 dark:text-white tabular-nums mt-1">
                {result.cheapest ? formatPrice(result.cheapest.price) : "—"}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 truncate mt-0.5">
                {result.cheapest ? `${result.cheapest.carrier} · ${result.cheapest.service}` : ""}
              </p>
            </div>

            <div className="rounded-xl bg-blue-50/80 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#0057FF] dark:text-sky-400 flex items-center gap-1">
                <Zap className="w-3.5 h-3.5" /> Fastest Option
              </p>
              <p className="text-2xl font-black text-slate-900 dark:text-white tabular-nums mt-1">
                {result.fastest ? result.fastest.transitLabel.replace(" business days", " BD") : "—"}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 truncate mt-0.5">
                {result.fastest ? `${result.fastest.carrier} · ${formatPrice(result.fastest.price)}` : ""}
              </p>
            </div>

            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-indigo-500" /> Best Value
              </p>
              <p className="text-2xl font-black text-slate-900 dark:text-white tabular-nums mt-1">
                {result.bestValue ? formatPrice(result.bestValue.price) : "—"}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 truncate mt-0.5">
                {result.bestValue ? `${result.bestValue.carrier} · ${result.bestValue.transitLabel}` : ""}
              </p>
            </div>

            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Chargeable Weight
              </p>
              <p className="text-2xl font-black text-slate-900 dark:text-white tabular-nums mt-1">
                {result.weight.billedWeight} <span className="text-sm font-semibold">kg</span>
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 capitalize">
                Basis: {result.weight.basis} · {result.quotes.length} quotes
              </p>
            </div>
          </div>

          {/* Interactive Filter, Sort, Currency & Export Toolbar */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700/80 shadow-sm p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {(["all", "express", "standard", "economy"] as const).map((tier) => {
                  const count = result.tierCounts[tier] ?? 0;
                  const active = tierFilter === tier;
                  return (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => setTierFilter(tier)}
                      className={`rounded-full px-3 py-1 text-xs font-semibold border transition-colors cursor-pointer ${
                        active
                          ? "bg-[#0057FF] text-white border-[#0057FF]"
                          : "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-blue-50"
                      }`}
                    >
                      {tier.charAt(0).toUpperCase() + tier.slice(1)} ({count})
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Select value={currency} onValueChange={(v) => setCurrency(v as CurrencyCode)}>
                  <SelectTrigger className="h-8 w-[82px] text-xs rounded-lg">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CURRENCIES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select value={sortBy} onValueChange={(v) => setSortBy(v as SortKey)}>
                  <SelectTrigger className="h-8 w-[150px] text-xs rounded-lg">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="price_asc">Lowest Price</SelectItem>
                    <SelectItem value="price_per_kg">Lowest Price / kg</SelectItem>
                    <SelectItem value="fastest">Fastest Delivery</SelectItem>
                    <SelectItem value="savings_desc">Highest Savings</SelectItem>
                  </SelectContent>
                </Select>

                <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setViewMode("cards")}
                    title="Card view"
                    className={`h-8 px-2.5 flex items-center cursor-pointer ${viewMode === "cards" ? "bg-[#0057FF] text-white" : "bg-white dark:bg-slate-900 text-slate-500"}`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("table")}
                    title="Table view"
                    className={`h-8 px-2.5 flex items-center cursor-pointer ${viewMode === "table" ? "bg-[#0057FF] text-white" : "bg-white dark:bg-slate-900 text-slate-500"}`}
                  >
                    <Table2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedCarrier("all")}
                  className={`rounded-md px-2 py-1 text-[11px] font-semibold border cursor-pointer ${
                    selectedCarrier === "all"
                      ? "bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900"
                      : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                  }`}
                >
                  All Carriers
                </button>
                {result.carriers.map((carrier) => (
                  <button
                    key={carrier}
                    type="button"
                    onClick={() => setSelectedCarrier(selectedCarrier === carrier ? "all" : carrier)}
                    className={`rounded-md px-2 py-1 text-[11px] font-semibold border cursor-pointer ${
                      selectedCarrier === carrier
                        ? "bg-blue-50 text-[#0057FF] border-[#0057FF]"
                        : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                    }`}
                  >
                    {carrier}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 print:hidden">
                <Input
                  value={filterQuery}
                  onChange={(e) => setFilterQuery(e.target.value)}
                  placeholder="Filter service..."
                  className="h-8 w-36 text-xs rounded-lg"
                />
                <Button type="button" variant="outline" size="sm" onClick={() => void handleCopySummary()} className="h-8 px-2.5 text-xs rounded-lg cursor-pointer">
                  {copied ? <Check className="w-3.5 h-3.5 mr-1 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 mr-1" />}
                  {copied ? "Copied" : "Copy"}
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={handleExportCsv} className="h-8 px-2.5 text-xs rounded-lg cursor-pointer">
                  <Download className="w-3.5 h-3.5 mr-1" />
                  CSV
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => window.print()} className="h-8 px-2.5 text-xs rounded-lg cursor-pointer">
                  <Printer className="w-3.5 h-3.5 mr-1" />
                  Print
                </Button>
              </div>
            </div>
          </div>

          {/* Quotes Cards or Comparison Table */}
          {visibleQuotes.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-500">
              No quotes match your current filters. Clear filters to view all {result.quotes.length} options.
            </div>
          ) : viewMode === "cards" ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {visibleQuotes.map((quote) => {
                const selected = compareIds.includes(quote.id);
                return (
                  <div
                    key={quote.id}
                    className={`rounded-2xl border bg-white dark:bg-slate-900 p-4 shadow-xs flex flex-col gap-3 transition-all ${
                      selected
                        ? "border-[#0057FF] ring-2 ring-[#0057FF]/20"
                        : quote.isRemoteArea
                          ? "border-amber-300 dark:border-amber-700"
                          : quote.isCheapest
                            ? "border-emerald-300 dark:border-emerald-800"
                            : "border-slate-200 dark:border-slate-800"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="h-10 w-20 rounded-lg border border-slate-200 bg-white flex items-center justify-center p-1.5 shrink-0">
                          {quote.logo ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={quote.logo} alt={quote.carrier} className="max-h-full max-w-full object-contain" />
                          ) : (
                            <span className="text-xs font-bold text-slate-800 truncate">{quote.carrier}</span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                            {quote.serviceLabel}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {quote.service} · Origin: {quote.originHub}
                          </p>
                        </div>
                      </div>
                      <Badge variant="outline" className="text-[10px] capitalize shrink-0">
                        {quote.tier}
                      </Badge>
                    </div>

                    <div className="flex flex-wrap gap-1">
                      {quote.isCheapest && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Lowest Price
                        </span>
                      )}
                      {quote.isFastest && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-[#0057FF] border border-blue-200">
                          Fastest
                        </span>
                      )}
                      {quote.isBestValue && !quote.isCheapest && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                          Best Value
                        </span>
                      )}
                      {quote.isRemoteArea && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                          <AlertTriangle className="w-2.5 h-2.5" />
                          Remote Area{quote.remoteAreaLabel ? ` (${quote.remoteAreaLabel})` : ""}
                        </span>
                      )}
                    </div>

                    <div className="flex items-end justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                      <div>
                        <p className="text-2xl font-black text-slate-900 dark:text-white tabular-nums leading-tight">
                          {formatPrice(quote.price)}
                        </p>
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          {formatPrice(quote.pricePerKg)} / kg · {quote.weight} kg · Zone {quote.zone}
                        </p>
                      </div>
                      <div className="text-right text-[11px] text-slate-500 shrink-0">
                        <span className="inline-flex items-center gap-1 font-medium text-slate-700 dark:text-slate-300">
                          <Clock className="w-3 h-3" /> {quote.transitLabel}
                        </span>
                        {quote.savingsVsMax > 0 && (
                          <p className="text-emerald-600 font-semibold">
                            Save {formatPrice(quote.savingsVsMax)}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 mt-auto pt-1">
                      <button
                        type="button"
                        onClick={() => toggleCompare(quote.id)}
                        className={`h-8 px-3 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                          selected
                            ? "bg-blue-50 border-[#0057FF] text-[#0057FF]"
                            : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-200"
                        }`}
                      >
                        {selected ? "Selected ✓" : "+ Compare"}
                      </button>
                      <Link
                        href="/auth/signup"
                        className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#0057FF] hover:bg-[#0046D5] px-3.5 text-xs font-semibold text-white transition-colors"
                      >
                        Book Now <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-700 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-3 py-2.5">Compare</th>
                      <th className="px-3 py-2.5">Carrier / Service</th>
                      <th className="px-3 py-2.5">Tier</th>
                      <th className="px-3 py-2.5">Origin</th>
                      <th className="px-3 py-2.5">Zone</th>
                      <th className="px-3 py-2.5">Transit</th>
                      <th className="px-3 py-2.5 text-right">Total</th>
                      <th className="px-3 py-2.5 text-right">Per kg</th>
                      <th className="px-3 py-2.5 text-right">Vs Lowest</th>
                      <th className="px-3 py-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {visibleQuotes.map((q) => {
                      const selected = compareIds.includes(q.id);
                      return (
                        <tr key={q.id} className={q.isCheapest ? "bg-emerald-50/40 dark:bg-emerald-950/20" : "hover:bg-slate-50/60 dark:hover:bg-slate-800/30"}>
                          <td className="px-3 py-2.5">
                            <input
                              type="checkbox"
                              checked={selected}
                              onChange={() => toggleCompare(q.id)}
                              className="h-4 w-4 accent-[#0057FF] cursor-pointer"
                            />
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-2">
                              {q.logo && (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={q.logo} alt={q.carrier} className="h-4 w-auto object-contain" />
                              )}
                              <div>
                                <p className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5 flex-wrap">
                                  <span>{q.carrier} — {q.serviceLabel}</span>
                                  {q.isRemoteArea && (
                                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                      <AlertTriangle className="w-2.5 h-2.5" />
                                      Remote{q.remoteAreaLabel ? ` (${q.remoteAreaLabel})` : ""}
                                    </span>
                                  )}
                                </p>
                                <p className="text-[11px] text-slate-500">{q.service}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-2.5 capitalize">{q.tier}</td>
                          <td className="px-3 py-2.5">{q.originHub}</td>
                          <td className="px-3 py-2.5">{q.zone}</td>
                          <td className="px-3 py-2.5 whitespace-nowrap">{q.transitLabel}</td>
                          <td className="px-3 py-2.5 text-right font-bold tabular-nums whitespace-nowrap">{formatPrice(q.price)}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">{formatPrice(q.pricePerKg)}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">
                            {q.isCheapest ? (
                              <span className="text-emerald-600 font-bold">Lowest</span>
                            ) : (
                              <span className="text-slate-500">+{formatPrice(q.deltaVsCheapest)}</span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <Link href="/auth/signup" className="text-[#0057FF] font-semibold hover:underline whitespace-nowrap">
                              Book →
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Side-by-side compare tray */}
          {compareQuotes.length > 0 && (
            <div className="sticky bottom-4 z-40 rounded-2xl bg-slate-900 text-white border border-slate-700 shadow-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 print:hidden">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-bold">Comparing {compareQuotes.length}/4:</span>
                {compareQuotes.map((q) => (
                  <span key={q.id} className="inline-flex items-center gap-1 rounded-full bg-slate-800 px-2.5 py-1">
                    {q.carrier} ({formatPrice(q.price)})
                  </span>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => setCompareIds([])} className="h-8 text-xs text-slate-300 hover:text-white cursor-pointer">
                  Clear
                </Button>
                <Button type="button" size="sm" onClick={() => setCompareOpen(true)} className="h-8 px-4 text-xs font-semibold bg-[#0057FF] hover:bg-blue-600 text-white cursor-pointer">
                  Compare Side-by-Side
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Side-by-Side Comparison Modal */}
      <Dialog open={compareOpen} onOpenChange={setCompareOpen}>
        <DialogContent className="sm:max-w-4xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Side-by-Side Rate Comparison</DialogTitle>
            <DialogDescription>
              {result ? `${result.route.origin} → ${result.route.destination} · ${result.route.docType} · ${result.weight.billedWeight} kg` : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b">
                  <th className="py-2 pr-3 text-slate-500 font-semibold">Metric</th>
                  {compareQuotes.map((q) => (
                    <th key={q.id} className="py-2 px-3 font-bold text-slate-900 dark:text-white">
                      {q.carrier}
                      <p className="text-[10px] font-normal text-slate-500">{q.service}</p>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                <tr><td className="py-2 pr-3 text-slate-500">Total Price</td>{compareQuotes.map((q) => <td key={q.id} className="py-2 px-3 font-black text-base tabular-nums">{formatPrice(q.price)}</td>)}</tr>
                <tr><td className="py-2 pr-3 text-slate-500">Price / kg</td>{compareQuotes.map((q) => <td key={q.id} className="py-2 px-3 tabular-nums">{formatPrice(q.pricePerKg)}</td>)}</tr>
                <tr><td className="py-2 pr-3 text-slate-500">Difference vs Lowest</td>{compareQuotes.map((q) => <td key={q.id} className="py-2 px-3 tabular-nums">{q.isCheapest ? <span className="text-emerald-600 font-bold">Lowest</span> : `+${formatPrice(q.deltaVsCheapest)}`}</td>)}</tr>
                <tr><td className="py-2 pr-3 text-slate-500">Service Tier</td>{compareQuotes.map((q) => <td key={q.id} className="py-2 px-3 capitalize">{q.tier}</td>)}</tr>
                <tr><td className="py-2 pr-3 text-slate-500">Transit Estimate</td>{compareQuotes.map((q) => <td key={q.id} className="py-2 px-3">{q.transitLabel}</td>)}</tr>
                <tr><td className="py-2 pr-3 text-slate-500">Origin Hub</td>{compareQuotes.map((q) => <td key={q.id} className="py-2 px-3">{q.originHub}</td>)}</tr>
                <tr><td className="py-2 pr-3 text-slate-500">Zone</td>{compareQuotes.map((q) => <td key={q.id} className="py-2 px-3">{q.zone}</td>)}</tr>
                <tr><td className="py-2 pr-3 text-slate-500">Remote Area Risk</td>{compareQuotes.map((q) => <td key={q.id} className="py-2 px-3">{q.isRemoteArea ? <span className="inline-flex items-center gap-1 text-amber-700 font-semibold"><AlertTriangle className="w-3 h-3" />Yes ({q.remoteAreaLabel || "Remote"})</span> : <span className="text-emerald-600">Standard</span>}</td>)}</tr>
              </tbody>
            </table>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
