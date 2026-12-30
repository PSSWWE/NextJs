"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileSpreadsheet,
  Info,
  Landmark,
  Package,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CountryFlagSelect } from "@/components/ui/location-pickers";
import {
  detectTradeBlocNotice,
  DUTY_RULES_LAST_REVIEWED,
  estimateDutyAndTaxes,
  getCountryDutyProfile,
  getIndicativeFxRate,
  parseDutyItemsCsv,
  QUICK_PRODUCT_CATEGORIES,
  resolveIndicativeDutyRate,
  serializeDutyEstimateCsv,
  SUPPORTED_CURRENCIES,
  type DutyTaxEstimatorResult,
  type DutyTaxItemInput,
  type Incoterm,
  type ShipmentPurpose,
  type TransportMode,
} from "@/lib/tools/dutyTaxEstimator";

type ViewMode = "single" | "batch";

interface HsSearchSuggestion {
  code: string;
  description: string;
  category?: string;
}

interface EditableItem {
  id: string;
  description: string;
  hsCode: string;
  category: string;
  quantity: string;
  unitPrice: string;
  weightKg: string;
  dutyRateOverride: string;
  extraTariffRate: string;
}

interface SamplePreset {
  label: string;
  originCountry: string;
  destinationCountry: string;
  invoiceCurrency: string;
  incoterm: Incoterm;
  transportMode: TransportMode;
  purpose: ShipmentPurpose;
  freightCost: string;
  insuranceMode: "flat" | "percent";
  insuranceValue: string;
  globalExtraTariffRate?: string;
  items: EditableItem[];
}

const makeItem = (overrides?: Partial<EditableItem>): EditableItem => ({
  id: `item-${Math.random().toString(36).slice(2, 9)}`,
  description: "",
  hsCode: "",
  category: "general",
  quantity: "1",
  unitPrice: "",
  weightKg: "",
  dutyRateOverride: "",
  extraTariffRate: "",
  ...overrides,
});

const SAMPLE_PRESETS: readonly SamplePreset[] = [
  {
    label: "PK → US Apparel",
    originCountry: "PK",
    destinationCountry: "US",
    invoiceCurrency: "USD",
    incoterm: "DAP",
    transportMode: "air",
    purpose: "commercial",
    freightCost: "145",
    insuranceMode: "percent",
    insuranceValue: "1",
    items: [
      {
        id: "p1",
        description: "Cotton Knit T-Shirts",
        hsCode: "6109.10",
        category: "apparel_knit",
        quantity: "50",
        unitPrice: "22",
        weightKg: "0.25",
        dutyRateOverride: "",
        extraTariffRate: "",
      },
    ],
  },
  {
    label: "CN → US (Tariff)",
    originCountry: "CN",
    destinationCountry: "US",
    invoiceCurrency: "USD",
    incoterm: "DDP",
    transportMode: "sea",
    purpose: "commercial",
    freightCost: "380",
    insuranceMode: "flat",
    insuranceValue: "45",
    globalExtraTariffRate: "10",
    items: [
      {
        id: "p2",
        description: "Woven Casual Jackets",
        hsCode: "6201.93",
        category: "apparel_woven",
        quantity: "80",
        unitPrice: "28",
        weightKg: "0.75",
        dutyRateOverride: "",
        extraTariffRate: "",
      },
    ],
  },
  {
    label: "UK (£120 Low Value)",
    originCountry: "PK",
    destinationCountry: "GB",
    invoiceCurrency: "GBP",
    incoterm: "DAP",
    transportMode: "air",
    purpose: "commercial",
    freightCost: "18",
    insuranceMode: "flat",
    insuranceValue: "2",
    items: [
      {
        id: "p3",
        description: "Sports Hoodies",
        hsCode: "6110.20",
        category: "apparel_knit",
        quantity: "5",
        unitPrice: "20",
        weightKg: "0.5",
        dutyRateOverride: "",
        extraTariffRate: "",
      },
    ],
  },
  {
    label: "EU Footwear",
    originCountry: "US",
    destinationCountry: "DE",
    invoiceCurrency: "EUR",
    incoterm: "CIF",
    transportMode: "air",
    purpose: "commercial",
    freightCost: "65",
    insuranceMode: "percent",
    insuranceValue: "1.5",
    items: [
      {
        id: "p4",
        description: "Leather Running Shoes",
        hsCode: "6403.99",
        category: "footwear",
        quantity: "6",
        unitPrice: "55",
        weightKg: "0.9",
        dutyRateOverride: "",
        extraTariffRate: "",
      },
    ],
  },
  {
    label: "CN → PK Mixed",
    originCountry: "CN",
    destinationCountry: "PK",
    invoiceCurrency: "USD",
    incoterm: "DAP",
    transportMode: "air",
    purpose: "commercial",
    freightCost: "120",
    insuranceMode: "flat",
    insuranceValue: "15",
    items: [
      {
        id: "p5a",
        description: "Laptops",
        hsCode: "8471.30",
        category: "computers",
        quantity: "2",
        unitPrice: "550",
        weightKg: "2.1",
        dutyRateOverride: "",
        extraTariffRate: "",
      },
      {
        id: "p5b",
        description: "Wireless Earbuds",
        hsCode: "8518.30",
        category: "electronics",
        quantity: "20",
        unitPrice: "18",
        weightKg: "0.15",
        dutyRateOverride: "",
        extraTariffRate: "",
      },
    ],
  },
  {
    label: "UAE Retail",
    originCountry: "GB",
    destinationCountry: "AE",
    invoiceCurrency: "USD",
    incoterm: "DDP",
    transportMode: "air",
    purpose: "commercial",
    freightCost: "85",
    insuranceMode: "flat",
    insuranceValue: "10",
    items: [
      {
        id: "p6",
        description: "Skincare Gift Sets",
        hsCode: "3304.99",
        category: "cosmetics",
        quantity: "12",
        unitPrice: "35",
        weightKg: "0.4",
        dutyRateOverride: "",
        extraTariffRate: "",
      },
    ],
  },
];

const SAMPLE_SKU_CSV = [
  "description,hs_code,qty,unit_price,weight_kg,duty_rate,extra_tariff",
  '"Cotton T-Shirts",6109.10,40,18,0.25,,',
  '"Leather Handbags",4202.91,10,65,0.6,9.7,',
  '"Wireless Earbuds",8518.30,25,22,0.18,,',
  '"Running Shoes",6403.99,15,48,0.9,14,',
].join("\n");

const INCOTERM_OPTIONS: ReadonlyArray<{ value: Incoterm; label: string }> = [
  { value: "DAP", label: "DAP — Receiver pays" },
  { value: "DDP", label: "DDP — Shipper pays" },
  { value: "DDU", label: "DDU — Receiver pays" },
  { value: "CIF", label: "CIF — Cost, Ins & Freight" },
  { value: "CFR", label: "CFR — Cost & Freight" },
  { value: "FOB", label: "FOB — Free on Board" },
  { value: "EXW", label: "EXW — Ex Works" },
];

function formatMoney(amount: number, currency: string): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `${currency} ${safe.toLocaleString("en-US", {
    minimumFractionDigits: currency === "JPY" || currency === "KRW" ? 0 : 2,
    maximumFractionDigits: currency === "JPY" || currency === "KRW" ? 0 : 2,
  })}`;
}

function downloadTextFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function parseOptionalNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

export default function DutyTaxEstimatorContent() {
  const [mode, setMode] = useState<ViewMode>("single");
  const [infoOpen, setInfoOpen] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showFormulas, setShowFormulas] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);

  // Route & shipment state
  const [originCountry, setOriginCountry] = useState("PK");
  const [destinationCountry, setDestinationCountry] = useState("US");
  const [invoiceCurrency, setInvoiceCurrency] = useState("USD");
  const [incoterm, setIncoterm] = useState<Incoterm>("DAP");
  const [transportMode, setTransportMode] = useState<TransportMode>("air");
  const [purpose, setPurpose] = useState<ShipmentPurpose>("commercial");
  const [freightCost, setFreightCost] = useState("100");
  const [insuranceMode, setInsuranceMode] = useState<"flat" | "percent">("flat");
  const [insuranceValue, setInsuranceValue] = useState("0");

  // Advanced overrides
  const [fxRateOverride, setFxRateOverride] = useState("");
  const [taxRateOverride, setTaxRateOverride] = useState("");
  const [globalDutyRateOverride, setGlobalDutyRateOverride] = useState("");
  const [globalExtraTariffRate, setGlobalExtraTariffRate] = useState("");
  const [brokerageFeeOverride, setBrokerageFeeOverride] = useState("");
  const [customDutyDeMinimisOverride, setCustomDutyDeMinimisOverride] = useState("");
  const [preferentialOrigin, setPreferentialOrigin] = useState(false);

  // Daily live FX table from /api/public/fx-rates (falls back cleanly to static snapshot)
  const [liveFxRates, setLiveFxRates] = useState<Record<string, number> | null>(null);
  const [fxSource, setFxSource] = useState<"loading" | "live" | "static">("loading");
  const [fxUpdatedAt, setFxUpdatedAt] = useState<string | null>(null);

  // Line items
  const [items, setItems] = useState<EditableItem[]>([
    makeItem({
      id: "init-1",
      description: "",
      hsCode: "",
      category: "general",
      quantity: "1",
      unitPrice: "",
    }),
  ]);

  // Live HS lookup popup (reuses /api/public/hs-codes when enabled)
  const [activeHsItemId, setActiveHsItemId] = useState<string | null>(null);
  const [hsSuggestions, setHsSuggestions] = useState<HsSearchSuggestion[]>([]);
  const [hsLoading, setHsLoading] = useState(false);
  const hsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Batch CSV state
  const [csvPaste, setCsvPaste] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Gated calculation result (revealed only after clicking Calculate)
  const [hasCalculated, setHasCalculated] = useState(false);
  const [result, setResult] = useState<DutyTaxEstimatorResult | null>(null);
  const resultsRef = useRef<HTMLDivElement | null>(null);

  const destProfile = useMemo(
    () => getCountryDutyProfile(destinationCountry),
    [destinationCountry]
  );
  const indicativeFx = useMemo(
    () => getIndicativeFxRate(invoiceCurrency, destProfile.currency, liveFxRates),
    [invoiceCurrency, destProfile.currency, liveFxRates]
  );
  const tradeBlocHint = useMemo(
    () => detectTradeBlocNotice(originCountry, destinationCountry),
    [originCountry, destinationCountry]
  );

  const clearResult = () => {
    setHasCalculated(false);
    setResult(null);
  };

  useEffect(() => {
    let active = true;
    fetch("/api/public/fx-rates", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.rates) {
          if (active) setFxSource("static");
          return;
        }
        setLiveFxRates(data.rates as Record<string, number>);
        setFxSource(data.source === "live" || data.source === "live-stale" ? "live" : "static");
        setFxUpdatedAt(typeof data.updatedAt === "string" ? data.updatedAt : null);
      })
      .catch(() => {
        if (active) setFxSource("static");
      });
    return () => {
      active = false;
      if (hsTimerRef.current) clearTimeout(hsTimerRef.current);
    };
  }, []);

  const searchHsForRow = (itemId: string, query: string) => {
    if (hsTimerRef.current) clearTimeout(hsTimerRef.current);
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setHsSuggestions([]);
      setHsLoading(false);
      return;
    }
    setActiveHsItemId(itemId);
    setHsLoading(true);
    hsTimerRef.current = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/public/hs-codes?q=${encodeURIComponent(trimmed)}&limit=6`,
          { cache: "no-store" }
        );
        if (!res.ok) {
          setHsSuggestions([]);
          return;
        }
        const data = await res.json().catch(() => null);
        if (Array.isArray(data?.results)) {
          setHsSuggestions(
            data.results.map((r: { code: string; description: string; category?: string }) => ({
              code: r.code,
              description: r.description,
              category: r.category,
            }))
          );
        } else {
          setHsSuggestions([]);
        }
      } catch {
        setHsSuggestions([]);
      } finally {
        setHsLoading(false);
      }
    }, 250);
  };

  const toEngineItems = (rawItems: EditableItem[]): DutyTaxItemInput[] =>
    rawItems.map((it) => ({
      id: it.id,
      description: it.description.trim(),
      hsCode: it.hsCode.trim(),
      category: it.category,
      quantity: Math.max(0, Number(it.quantity) || 0),
      unitPrice: Math.max(0, Number(it.unitPrice) || 0),
      weightKg: Math.max(0, Number(it.weightKg) || 0),
      dutyRateOverride: parseOptionalNumber(it.dutyRateOverride),
      extraTariffRate: parseOptionalNumber(it.extraTariffRate),
    }));

  const runEstimate = (engineItems: DutyTaxItemInput[], scrollToResult = true) => {
    if (!originCountry || !destinationCountry) {
      toast.error("Please select both origin and destination countries.");
      return;
    }
    const usable = engineItems.filter((it) => it.quantity > 0 && it.unitPrice > 0);
    if (usable.length === 0) {
      toast.error("Enter at least one product with a valid quantity and unit price.");
      return;
    }

    const computed = estimateDutyAndTaxes({
      originCountry,
      destinationCountry,
      invoiceCurrency,
      incoterm,
      transportMode,
      purpose,
      freightCost: Number(freightCost) || 0,
      insuranceMode,
      insuranceValue: Number(insuranceValue) || 0,
      items: usable,
      fxRateOverride: parseOptionalNumber(fxRateOverride),
      taxRateOverride: parseOptionalNumber(taxRateOverride),
      globalDutyRateOverride: parseOptionalNumber(globalDutyRateOverride),
      globalExtraTariffRate: parseOptionalNumber(globalExtraTariffRate),
      brokerageFeeOverride: parseOptionalNumber(brokerageFeeOverride),
      customDutyDeMinimisOverride: parseOptionalNumber(customDutyDeMinimisOverride),
      preferentialOrigin,
      liveFxTable: liveFxRates,
    });

    setResult(computed);
    setHasCalculated(true);
    toast.success(
      `Estimated total landed cost: ${formatMoney(computed.totalLandedCostInvoice, computed.invoiceCurrency)}`
    );
    if (scrollToResult) {
      requestAnimationFrame(() => {
        resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      });
    }
  };

  const handleCalculate = (e: React.FormEvent) => {
    e.preventDefault();
    runEstimate(toEngineItems(items));
  };

  const handleSwapCountries = () => {
    setOriginCountry(destinationCountry);
    setDestinationCountry(originCountry);
    clearResult();
  };

  const handleApplyPreset = (preset: SamplePreset) => {
    setOriginCountry(preset.originCountry);
    setDestinationCountry(preset.destinationCountry);
    setInvoiceCurrency(preset.invoiceCurrency);
    setIncoterm(preset.incoterm);
    setTransportMode(preset.transportMode);
    setPurpose(preset.purpose);
    setFreightCost(preset.freightCost);
    setInsuranceMode(preset.insuranceMode);
    setInsuranceValue(preset.insuranceValue);
    setGlobalExtraTariffRate(preset.globalExtraTariffRate ?? "");
    setFxRateOverride("");
    setTaxRateOverride("");
    setGlobalDutyRateOverride("");
    setBrokerageFeeOverride("");
    setCustomDutyDeMinimisOverride("");
    setPreferentialOrigin(false);
    setItems(preset.items.map((it) => ({ ...it })));
    clearResult();
    setMode("single");
    toast.info(`Loaded ${preset.label} preset — click Calculate Duties & Taxes to view estimate.`);
  };

  const handleReset = () => {
    setFreightCost("0");
    setInsuranceMode("flat");
    setInsuranceValue("0");
    setFxRateOverride("");
    setTaxRateOverride("");
    setGlobalDutyRateOverride("");
    setGlobalExtraTariffRate("");
    setBrokerageFeeOverride("");
    setCustomDutyDeMinimisOverride("");
    setPreferentialOrigin(false);
    setItems([makeItem()]);
    clearResult();
  };

  const updateItem = (id: string, patch: Partial<EditableItem>) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
    clearResult();
  };

  const handleImportCsvText = (rawText: string) => {
    const parsed = parseDutyItemsCsv(rawText);
    if (parsed.length === 0) {
      toast.error("No valid SKU rows found. Check description, qty, and unit_price columns.");
      return;
    }
    runEstimate(parsed);
  };

  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === "string" ? reader.result : "";
      setCsvPaste(content);
      handleImportCsvText(content);
    };
    reader.onerror = () => toast.error("Failed to read CSV file.");
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleCopySummary = async () => {
    if (!result) return;
    const lines = [
      `Duty & Taxes Estimate (${result.originCountry} → ${result.destinationProfile.isoCode}, ${result.incoterm})`,
      `Goods Value: ${formatMoney(result.goodsValueInvoice, result.invoiceCurrency)}`,
      `Freight + Insurance: ${formatMoney(result.freightCostInvoice + result.insuranceCostInvoice, result.invoiceCurrency)}`,
      `Customs Duty + Extra Tariffs: ${formatMoney(result.customsDutyDest + result.additionalTariffDest, result.destCurrency)}`,
      `${result.destinationProfile.taxName} (${result.taxRateUsedPct}%): ${formatMoney(result.vatOrTaxDest, result.destCurrency)}`,
      `Brokerage & Fees: ${formatMoney(result.brokerageFeeDest + result.importFeesDest, result.destCurrency)}`,
      `Total Duties & Taxes: ${formatMoney(result.totalDutiesAndTaxesInvoice, result.invoiceCurrency)} (${formatMoney(result.totalDutiesAndTaxesDest, result.destCurrency)})`,
      `Total Landed Cost: ${formatMoney(result.totalLandedCostInvoice, result.invoiceCurrency)}`,
      `Payer: ${result.payerRole}`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopiedSummary(true);
      toast.success("Estimate summary copied");
      setTimeout(() => setCopiedSummary(false), 1800);
    } catch {
      toast.error("Could not copy summary");
    }
  };

  const handleExportCsv = () => {
    if (!result) return;
    const csv = serializeDutyEstimateCsv(result);
    downloadTextFile(
      `duty-tax-estimate-${result.originCountry}-${result.destinationProfile.isoCode}.csv`,
      csv,
      "text/csv;charset=utf-8;"
    );
    toast.success("Exported landed cost CSV report");
  };

  return (
    <div className="space-y-4">
      {/* Mode Switcher & Quick Presets */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div
          role="tablist"
          aria-label="Duty estimator mode"
          className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-xs"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "single"}
            onClick={() => { setMode("single"); clearResult(); }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-semibold transition-colors cursor-pointer ${
              mode === "single"
                ? "bg-[#0057FF] text-white shadow-xs"
                : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
            }`}
          >
            <Landmark className="w-4 h-4" />
            Single Shipment
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "batch"}
            onClick={() => { setMode("batch"); clearResult(); }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-semibold transition-colors cursor-pointer ${
              mode === "batch"
                ? "bg-[#0057FF] text-white shadow-xs"
                : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
            }`}
          >
            <FileSpreadsheet className="w-4 h-4" />
            Multi-SKU / CSV
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-medium text-slate-500 mr-0.5">Presets:</span>
          {SAMPLE_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => handleApplyPreset(preset)}
              className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-[#0057FF] transition-colors cursor-pointer"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Card 1: Shipment Route, Incoterms & Customs Overrides */}
      <form onSubmit={handleCalculate} className="space-y-4">
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-100 bg-linear-to-r from-teal-50/70 via-white to-blue-50/60 px-4 sm:px-5 py-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-600/10 text-teal-700">
                <Landmark className="h-4.5 w-4.5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-bold text-slate-900">
                  Shipment Route &amp; Customs Profile
                </h2>
                <p className="text-xs text-slate-500">
                  Dynamic FOB/CIF valuation, de minimis rules, VAT/GST, Incoterms &amp; multi-currency totals.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <span
                title={`Indicative baseline estimate — rules reviewed ${DUTY_RULES_LAST_REVIEWED}. Verify final tariff with destination customs or broker.`}
                className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800"
              >
                Indicative Estimate
              </span>
              <span className="rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800">
                {destProfile.isoCode}: {destProfile.valuationBasis} · {destProfile.taxName}{" "}
                {destProfile.standardTaxRate}%
              </span>
              <button
                type="button"
                onClick={() => setInfoOpen(true)}
                aria-label="Methodology and disclaimer"
                title="Methodology & Disclaimer"
                className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 hover:border-blue-300 hover:bg-blue-50 hover:text-[#0057FF] transition-colors cursor-pointer"
              >
                <Info className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="p-4 sm:p-5 space-y-3.5">
            {/* Route & Currency */}
            <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr_160px] gap-2.5 items-end">
              <div className="space-y-1">
                <Label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Origin Country <span className="text-rose-500">*</span>
                </Label>
                <CountryFlagSelect
                  value={originCountry}
                  valueType="isoCode"
                  onValueChange={(v) => { setOriginCountry(v); clearResult(); }}
                  placeholder="Select origin"
                  triggerClassName="h-10 rounded-xl border-slate-300 bg-white text-sm font-medium text-slate-900"
                />
              </div>

              <button
                type="button"
                onClick={handleSwapCountries}
                title="Swap origin and destination"
                aria-label="Swap origin and destination countries"
                className="hidden md:inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-600 hover:border-blue-400 hover:text-[#0057FF] transition-colors cursor-pointer"
              >
                <ArrowLeftRight className="w-4 h-4" />
              </button>

              <div className="space-y-1">
                <Label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Destination Country <span className="text-rose-500">*</span>
                </Label>
                <CountryFlagSelect
                  value={destinationCountry}
                  valueType="isoCode"
                  onValueChange={(v) => { setDestinationCountry(v); setFxRateOverride(""); clearResult(); }}
                  placeholder="Select destination"
                  triggerClassName="h-10 rounded-xl border-slate-300 bg-white text-sm font-medium text-slate-900"
                />
              </div>

              <div className="space-y-1">
                <Label
                  htmlFor="duty-currency"
                  className="text-xs font-bold uppercase tracking-wider text-slate-600"
                >
                  Currency
                </Label>
                <select
                  id="duty-currency"
                  value={invoiceCurrency}
                  onChange={(e) => { setInvoiceCurrency(e.target.value); setFxRateOverride(""); clearResult(); }}
                  className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900 focus:border-[#0057FF] focus:outline-none focus:ring-2 focus:ring-[#0057FF]/20"
                >
                  {SUPPORTED_CURRENCIES.map((cur) => (
                    <option key={cur} value={cur}>
                      {cur}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Live Destination Rules Strip */}
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-[11px] text-slate-700">
              <span className="font-semibold text-slate-900">
                {destProfile.name} Rules:
              </span>
              <span className="rounded bg-white border border-slate-200 px-1.5 py-0.5 font-medium">
                Valuation: <strong>{destProfile.valuationBasis}</strong>
              </span>
              <span className="rounded bg-white border border-slate-200 px-1.5 py-0.5 font-medium">
                Duty De Minimis:{" "}
                <strong>
                  {destProfile.lowValueDutyThreshold
                    ? `None (flat ${formatMoney(destProfile.lowValueFlatDutyPerLine ?? 0, destProfile.currency)}/line ≤ ${destProfile.lowValueDutyThreshold})`
                    : formatMoney(destProfile.deMinimisDuty, destProfile.currency)}
                </strong>
              </span>
              <span className="rounded bg-white border border-slate-200 px-1.5 py-0.5 font-medium">
                {destProfile.taxName} De Minimis:{" "}
                <strong>{formatMoney(destProfile.deMinimisTax, destProfile.currency)}</strong>
              </span>
              {invoiceCurrency !== destProfile.currency && (
                <span
                  title={fxUpdatedAt ? `FX updated: ${fxUpdatedAt}` : "Static indicative snapshot"}
                  className={`rounded border px-1.5 py-0.5 font-medium ${
                    fxSource === "live"
                      ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                      : "bg-blue-50 border-blue-200 text-[#0057FF]"
                  }`}
                >
                  {fxSource === "live" ? "Live FX" : "Indicative FX"}: 1 {invoiceCurrency} ≈{" "}
                  {indicativeFx.toFixed(4)} {destProfile.currency}
                </span>
              )}
              {destProfile.isFallback && (
                <span className="rounded bg-amber-50 border border-amber-200 px-1.5 py-0.5 font-semibold text-amber-800">
                  Generic fallback profile — override below
                </span>
              )}
            </div>

            {tradeBlocHint && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-200/90 bg-amber-50/60 px-3 py-2 text-xs text-amber-900">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
                <span>{tradeBlocHint}</span>
              </div>
            )}

            {/* Incoterms, Mode, Purpose, Freight, Insurance */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div className="space-y-1">
                <Label htmlFor="duty-incoterm" className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Incoterm
                </Label>
                <select
                  id="duty-incoterm"
                  value={incoterm}
                  onChange={(e) => { setIncoterm(e.target.value as Incoterm); clearResult(); }}
                  className="h-10 w-full rounded-xl border border-slate-300 bg-white px-2.5 text-xs sm:text-sm font-medium text-slate-900 focus:border-[#0057FF] focus:outline-none"
                >
                  {INCOTERM_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="duty-mode" className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Transport Mode
                </Label>
                <select
                  id="duty-mode"
                  value={transportMode}
                  onChange={(e) => { setTransportMode(e.target.value as TransportMode); clearResult(); }}
                  className="h-10 w-full rounded-xl border border-slate-300 bg-white px-2.5 text-xs sm:text-sm font-medium text-slate-900 focus:border-[#0057FF] focus:outline-none"
                >
                  <option value="air">Air / Express Courier</option>
                  <option value="sea">Sea Freight (Ocean)</option>
                  <option value="road">Road / Rail Freight</option>
                </select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="duty-purpose" className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Purpose
                </Label>
                <select
                  id="duty-purpose"
                  value={purpose}
                  onChange={(e) => { setPurpose(e.target.value as ShipmentPurpose); clearResult(); }}
                  className="h-10 w-full rounded-xl border border-slate-300 bg-white px-2.5 text-xs sm:text-sm font-medium text-slate-900 focus:border-[#0057FF] focus:outline-none"
                >
                  <option value="commercial">Commercial / Sale</option>
                  <option value="personal_gift">Personal / Gift</option>
                  <option value="sample">Sample (Non-Sale)</option>
                </select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="duty-freight" className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Freight ({invoiceCurrency})
                </Label>
                <Input
                  id="duty-freight"
                  type="number"
                  min="0"
                  step="0.01"
                  value={freightCost}
                  onChange={(e) => { setFreightCost(e.target.value); clearResult(); }}
                  placeholder="0.00"
                  className="h-10 rounded-xl border-slate-300 text-sm"
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="duty-insurance" className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Insurance
                </Label>
                <div className="flex gap-1.5">
                  <Input
                    id="duty-insurance"
                    type="number"
                    min="0"
                    step="0.01"
                    value={insuranceValue}
                    onChange={(e) => { setInsuranceValue(e.target.value); clearResult(); }}
                    placeholder="0"
                    className="h-10 rounded-xl border-slate-300 text-sm min-w-0"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setInsuranceMode((m) => (m === "flat" ? "percent" : "flat"));
                      clearResult();
                    }}
                    title="Toggle flat currency amount or percentage of goods value"
                    className="h-10 shrink-0 rounded-xl border border-slate-300 bg-slate-50 px-2.5 text-xs font-bold text-slate-700 hover:bg-blue-50 hover:text-[#0057FF] cursor-pointer"
                  >
                    {insuranceMode === "flat" ? invoiceCurrency : "%"}
                  </button>
                </div>
              </div>
            </div>

            {/* Collapsible Advanced Overrides */}
            <div className="border-t border-slate-100 pt-2.5">
              <button
                type="button"
                onClick={() => setShowAdvanced((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0057FF] hover:underline cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                {showAdvanced ? "Hide Advanced Overrides" : "Advanced Overrides (FX, Duty %, VAT %, Extra Tariff, Brokerage, FTA)"}
                {showAdvanced ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>

              {showAdvanced && (
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                  <div className="space-y-1">
                    <Label htmlFor="ovr-fx" className="text-[11px] font-semibold text-slate-600">
                      FX (1 {invoiceCurrency} → {destProfile.currency})
                    </Label>
                    <Input
                      id="ovr-fx"
                      type="number"
                      min="0"
                      step="0.0001"
                      value={fxRateOverride}
                      onChange={(e) => { setFxRateOverride(e.target.value); clearResult(); }}
                      placeholder={indicativeFx.toFixed(4)}
                      className="h-9 rounded-lg text-xs bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="ovr-duty" className="text-[11px] font-semibold text-slate-600">
                      Global Duty %
                    </Label>
                    <Input
                      id="ovr-duty"
                      type="number"
                      min="0"
                      max="200"
                      step="0.1"
                      value={globalDutyRateOverride}
                      onChange={(e) => { setGlobalDutyRateOverride(e.target.value); clearResult(); }}
                      placeholder="Auto by HS"
                      className="h-9 rounded-lg text-xs bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="ovr-extra" className="text-[11px] font-semibold text-slate-600">
                      Extra Tariff / 301 %
                    </Label>
                    <Input
                      id="ovr-extra"
                      type="number"
                      min="0"
                      max="200"
                      step="0.1"
                      value={globalExtraTariffRate}
                      onChange={(e) => { setGlobalExtraTariffRate(e.target.value); clearResult(); }}
                      placeholder="0"
                      className="h-9 rounded-lg text-xs bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="ovr-tax" className="text-[11px] font-semibold text-slate-600">
                      {destProfile.taxName} Rate %
                    </Label>
                    <Input
                      id="ovr-tax"
                      type="number"
                      min="0"
                      max="100"
                      step="0.1"
                      value={taxRateOverride}
                      onChange={(e) => { setTaxRateOverride(e.target.value); clearResult(); }}
                      placeholder={String(destProfile.standardTaxRate)}
                      className="h-9 rounded-lg text-xs bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="ovr-brok" className="text-[11px] font-semibold text-slate-600">
                      Brokerage ({destProfile.currency})
                    </Label>
                    <Input
                      id="ovr-brok"
                      type="number"
                      min="0"
                      step="0.01"
                      value={brokerageFeeOverride}
                      onChange={(e) => { setBrokerageFeeOverride(e.target.value); clearResult(); }}
                      placeholder={String(destProfile.brokerageFee)}
                      className="h-9 rounded-lg text-xs bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="ovr-demin" className="text-[11px] font-semibold text-slate-600">
                      Duty De Minimis ({destProfile.currency})
                    </Label>
                    <Input
                      id="ovr-demin"
                      type="number"
                      min="0"
                      step="1"
                      value={customDutyDeMinimisOverride}
                      onChange={(e) => { setCustomDutyDeMinimisOverride(e.target.value); clearResult(); }}
                      placeholder={String(destProfile.deMinimisDuty)}
                      className="h-9 rounded-lg text-xs bg-white"
                    />
                  </div>
                  <div className="flex items-end pb-1">
                    <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={preferentialOrigin}
                        onChange={(e) => { setPreferentialOrigin(e.target.checked); clearResult(); }}
                        className="h-4 w-4 rounded border-slate-300 text-[#0057FF]"
                      />
                      <span>Preferential FTA (0% Duty)</span>
                    </label>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Card 2: Single Shipment Items OR Multi-SKU CSV Import */}
        {mode === "single" ? (
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 sm:px-5 py-3 bg-slate-50/60">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Package className="w-4 h-4 text-[#0057FF]" />
                Shipment Products &amp; HS Codes ({items.length})
              </h2>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => { setItems((prev) => [...prev, makeItem()]); clearResult(); }}
                className="h-8 rounded-lg border-blue-200 text-[#0057FF] hover:bg-blue-50 text-xs gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Product
              </Button>
            </div>

            <div className="p-4 sm:p-5 space-y-3">
              {items.map((item, idx) => {
                const autoHint = resolveIndicativeDutyRate(item.hsCode, item.category);
                return (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/40 p-3 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        Item #{idx + 1} · {autoHint.categoryLabel} (Indicative Duty: {autoHint.rate}%)
                      </span>
                      {items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => { setItems((prev) => prev.filter((x) => x.id !== item.id)); clearResult(); }}
                          aria-label={`Remove item ${idx + 1}`}
                          className="inline-flex h-6 w-6 items-center justify-center rounded text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
                      <div className="lg:col-span-3 space-y-1">
                        <Label className="text-[10px] font-bold uppercase text-slate-500">
                          Description
                        </Label>
                        <Input
                          value={item.description}
                          onChange={(e) => updateItem(item.id, { description: e.target.value })}
                          placeholder="e.g. Cotton T-Shirts"
                          className="h-9 rounded-lg text-xs bg-white"
                        />
                      </div>

                      <div className="lg:col-span-2 space-y-1 relative">
                        <Label className="text-[10px] font-bold uppercase text-slate-500">
                          HS Code (Search / Type)
                        </Label>
                        <div className="relative">
                          <Input
                            value={item.hsCode}
                            onChange={(e) => {
                              updateItem(item.id, { hsCode: e.target.value });
                              searchHsForRow(item.id, e.target.value);
                            }}
                            onFocus={() => {
                              if (item.hsCode.trim().length >= 2) {
                                setActiveHsItemId(item.id);
                              }
                            }}
                            onBlur={() => {
                              setTimeout(() => {
                                setActiveHsItemId((cur) => (cur === item.id ? null : cur));
                              }, 180);
                            }}
                            placeholder="e.g. 6109.10"
                            className="h-9 rounded-lg text-xs font-mono bg-white pr-7"
                          />
                          <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                        </div>

                        {activeHsItemId === item.id && (hsLoading || hsSuggestions.length > 0) && (
                          <div className="absolute left-0 top-full mt-1 z-40 w-72 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white shadow-xl max-h-56 overflow-y-auto divide-y divide-slate-100">
                            {hsLoading ? (
                              <div className="px-3 py-2 text-xs text-slate-400">Searching HS catalog…</div>
                            ) : (
                              hsSuggestions.map((sug) => (
                                <button
                                  key={sug.code}
                                  type="button"
                                  onMouseDown={(e) => {
                                    e.preventDefault();
                                    updateItem(item.id, {
                                      hsCode: sug.code,
                                      description: item.description || sug.description.slice(0, 60),
                                    });
                                    setActiveHsItemId(null);
                                  }}
                                  className="w-full px-3 py-2 text-left hover:bg-blue-50 cursor-pointer"
                                >
                                  <p className="font-mono text-xs font-bold text-[#0057FF]">{sug.code}</p>
                                  <p className="text-[11px] text-slate-600 line-clamp-2">{sug.description}</p>
                                </button>
                              ))
                            )}
                          </div>
                        )}
                      </div>

                      <div className="lg:col-span-2 space-y-1">
                        <Label className="text-[10px] font-bold uppercase text-slate-500">
                          Category
                        </Label>
                        <select
                          value={item.category}
                          onChange={(e) => updateItem(item.id, { category: e.target.value })}
                          className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2 text-xs text-slate-800"
                        >
                          {QUICK_PRODUCT_CATEGORIES.map((cat) => (
                            <option key={cat.key} value={cat.key}>
                              {cat.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="lg:col-span-1 space-y-1">
                        <Label className="text-[10px] font-bold uppercase text-slate-500">
                          Qty *
                        </Label>
                        <Input
                          type="number"
                          min="1"
                          step="1"
                          value={item.quantity}
                          onChange={(e) => updateItem(item.id, { quantity: e.target.value })}
                          className="h-9 rounded-lg text-xs bg-white"
                        />
                      </div>

                      <div className="lg:col-span-2 space-y-1">
                        <Label className="text-[10px] font-bold uppercase text-slate-500">
                          Unit Price ({invoiceCurrency}) *
                        </Label>
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          value={item.unitPrice}
                          onChange={(e) => updateItem(item.id, { unitPrice: e.target.value })}
                          placeholder="0.00"
                          className="h-9 rounded-lg text-xs bg-white"
                        />
                      </div>

                      <div className="lg:col-span-1 space-y-1">
                        <Label className="text-[10px] font-bold uppercase text-slate-500">
                          Wt (kg)
                        </Label>
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          value={item.weightKg}
                          onChange={(e) => updateItem(item.id, { weightKg: e.target.value })}
                          placeholder="0"
                          className="h-9 rounded-lg text-xs bg-white"
                        />
                      </div>

                      <div className="lg:col-span-1 space-y-1">
                        <Label className="text-[10px] font-bold uppercase text-slate-500">
                          Duty %
                        </Label>
                        <Input
                          type="number"
                          min="0"
                          max="200"
                          step="0.1"
                          value={item.dutyRateOverride}
                          onChange={(e) => updateItem(item.id, { dutyRateOverride: e.target.value })}
                          placeholder={String(autoHint.rate)}
                          className="h-9 rounded-lg text-xs bg-white"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Action Footer */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-slate-100">
                <p className="text-xs text-slate-500">
                  Enter route &amp; product values, then click{" "}
                  <span className="font-semibold text-slate-700">Calculate Duties &amp; Taxes</span>.
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleReset}
                    className="h-9 rounded-xl border-slate-300 text-slate-700 gap-1.5"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Reset
                  </Button>
                  <Button
                    type="submit"
                    className="h-9 rounded-xl bg-[#0057FF] hover:bg-[#0046D5] px-5 text-white font-semibold shadow-sm shadow-[#0057FF]/20 gap-1.5"
                  >
                    <Sparkles className="w-4 h-4" />
                    Calculate Duties &amp; Taxes
                  </Button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900">
                  Multi-SKU / CSV Landed Cost Import
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Uses the route, Incoterm, freight, and overrides configured above. Columns:{" "}
                  <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px]">
                    description, hs_code, qty, unit_price, weight_kg, duty_rate, extra_tariff
                  </code>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => downloadTextFile("duty-sku-template.csv", SAMPLE_SKU_CSV, "text/csv;charset=utf-8;")}
                  className="h-8 rounded-lg border-slate-300 text-xs gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  Template CSV
                </Button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleCsvUpload}
                  className="hidden"
                />
                <Button
                  type="button"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                  className="h-8 rounded-lg bg-[#0057FF] hover:bg-[#0046D5] text-white text-xs gap-1.5"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Upload CSV
                </Button>
              </div>
            </div>

            <textarea
              rows={4}
              value={csvPaste}
              onChange={(e) => { setCsvPaste(e.target.value); clearResult(); }}
              placeholder={SAMPLE_SKU_CSV}
              className="w-full rounded-xl border border-slate-300 bg-slate-50/40 p-3 font-mono text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#0057FF] focus:bg-white focus:outline-none"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => { setCsvPaste(SAMPLE_SKU_CSV); clearResult(); }}
                className="text-xs font-semibold text-[#0057FF] hover:underline cursor-pointer"
              >
                Load sample SKU CSV
              </button>
              <Button
                type="button"
                disabled={!csvPaste.trim()}
                onClick={() => handleImportCsvText(csvPaste)}
                className="h-9 rounded-xl bg-[#0057FF] hover:bg-[#0046D5] text-white text-xs font-semibold gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Parse &amp; Calculate Landed Cost
              </Button>
            </div>
          </div>
        )}
      </form>

      {/* ── GATED ESTIMATE RESULTS (revealed only after clicking Calculate) ── */}
      {hasCalculated && result && (
        <div ref={resultsRef} className="space-y-4 scroll-mt-20">
          {/* 4-Card Executive KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-2xl border border-blue-200 bg-linear-to-br from-[#0057FF] to-sky-600 p-4 text-white shadow-sm">
              <p className="text-[10px] font-bold uppercase tracking-widest text-blue-100">
                Total Landed Cost
              </p>
              <p className="mt-1 text-2xl font-black tabular-nums">
                {formatMoney(result.totalLandedCostInvoice, result.invoiceCurrency)}
              </p>
              <p className="mt-0.5 text-xs text-blue-100">
                {result.invoiceCurrency !== result.destCurrency
                  ? `≈ ${formatMoney(result.totalLandedCostDest, result.destCurrency)} · `
                  : ""}
                {result.landedCostMultiplier.toFixed(2)}× goods value
              </p>
            </div>

            <div className="rounded-2xl border border-amber-200 bg-white p-4 shadow-sm">
              <p className="text-[10px] font-bold uppercase tracking-widest text-amber-700">
                Total Duties, Taxes &amp; Fees
              </p>
              <p className="mt-1 text-2xl font-black text-slate-900 tabular-nums">
                {formatMoney(result.totalDutiesAndTaxesInvoice, result.invoiceCurrency)}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                {result.effectiveTaxAndDutyRatePct.toFixed(1)}% of goods ·{" "}
                {formatMoney(result.totalDutiesAndTaxesDest, result.destCurrency)}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
                Responsible Payer ({result.incoterm})
              </p>
              <p className="mt-1 text-lg font-black text-slate-900">
                {result.payerRole}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500 line-clamp-2">
                {result.incoterm === "DDP" ? "Seller settles import charges" : "Buyer settles on import"}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
                Customs Value ({result.valuationBasis})
              </p>
              <p className="mt-1 text-xl font-black text-slate-900 tabular-nums">
                {formatMoney(result.customsValueDest, result.destCurrency)}
              </p>
              <p className="mt-0.5 flex flex-wrap items-center gap-1 text-[10px] font-bold">
                <span
                  className={`rounded-full px-1.5 py-0.5 ${
                    result.dutyExemptByDeMinimis
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-amber-50 text-amber-800"
                  }`}
                >
                  Duty:{" "}
                  {result.dutyExemptByDeMinimis
                    ? "Exempt"
                    : result.lowValueFlatDutyApplied
                      ? "Flat EU Rate"
                      : "Taxable"}
                </span>
                <span
                  className={`rounded-full px-1.5 py-0.5 ${
                    result.taxExemptByDeMinimis
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-rose-50 text-rose-700"
                  }`}
                >
                  {result.destinationProfile.taxName}:{" "}
                  {result.taxExemptByDeMinimis ? "Exempt" : `${result.taxRateUsedPct}%`}
                </span>
              </p>
            </div>
          </div>

          {/* Visual Stacked Cost Breakdown Bar */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">
                Landed Cost Composition ({result.invoiceCurrency})
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void handleCopySummary()}
                  className="h-8 rounded-lg text-xs gap-1.5"
                >
                  {copiedSummary ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copiedSummary ? "Copied" : "Copy Summary"}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleExportCsv}
                  className="h-8 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export CSV
                </Button>
              </div>
            </div>

            <div className="flex h-4 w-full overflow-hidden rounded-full bg-slate-100">
              {result.breakdown.map((seg) => (
                <div
                  key={seg.key}
                  style={{ width: `${Math.max(seg.shareOfLandedPct, 1)}%` }}
                  title={`${seg.label}: ${formatMoney(seg.amountInvoice, result.invoiceCurrency)} (${seg.shareOfLandedPct}%)`}
                  className={`${seg.colorClass} transition-all`}
                />
              ))}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 text-xs">
              {result.breakdown.map((seg) => (
                <div
                  key={seg.key}
                  className="rounded-lg border border-slate-100 bg-slate-50/70 px-2.5 py-2 space-y-0.5"
                >
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                    <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${seg.colorClass}`} />
                    <span className="truncate">{seg.label}</span>
                  </div>
                  <p className="font-bold text-slate-900 tabular-nums">
                    {formatMoney(seg.amountInvoice, result.invoiceCurrency)}
                  </p>
                  <p className="text-[10px] text-slate-500 tabular-nums">
                    {seg.shareOfLandedPct.toFixed(1)}% of landed
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Per-SKU Landed Cost Table + Step-by-Step Math */}
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/60 px-4 sm:px-5 py-3">
              <h3 className="text-sm font-bold text-slate-900">
                Per-Item Breakdown &amp; Landed Unit Cost ({result.lineResults.length} item
                {result.lineResults.length === 1 ? "" : "s"})
              </h3>
              <button
                type="button"
                onClick={() => setShowFormulas((v) => !v)}
                className="text-xs font-semibold text-[#0057FF] hover:underline cursor-pointer"
              >
                {showFormulas ? "Hide Calculation Steps" : "Show Calculation Steps"}
              </button>
            </div>

            {showFormulas && (
              <div className="border-b border-slate-100 bg-blue-50/40 px-4 sm:px-5 py-3">
                <ul className="list-disc pl-5 space-y-0.5 text-xs text-slate-700 font-mono">
                  {result.formulaSteps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-3.5 py-2.5">Product</th>
                    <th className="px-3 py-2.5">HS Code</th>
                    <th className="px-3 py-2.5 text-right">Qty</th>
                    <th className="px-3 py-2.5 text-right">Goods ({result.invoiceCurrency})</th>
                    <th className="px-3 py-2.5 text-right">Duty %</th>
                    <th className="px-3 py-2.5 text-right">Duty ({result.destCurrency})</th>
                    <th className="px-3 py-2.5 text-right">{result.destinationProfile.taxName} ({result.destCurrency})</th>
                    <th className="px-3 py-2.5 text-right">Landed Total</th>
                    <th className="px-3.5 py-2.5 text-right">Landed / Unit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {result.lineResults.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/70">
                      <td className="px-3.5 py-2.5 font-medium text-slate-900 max-w-[200px]">
                        <p className="truncate">{row.description}</p>
                        <p className="text-[10px] text-slate-500 truncate">{row.categoryLabel}</p>
                      </td>
                      <td className="px-3 py-2.5 font-mono text-slate-600">
                        {row.hsCode || "—"}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{row.quantity}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">
                        {row.goodsValueInvoice.toFixed(2)}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums">
                        {row.dutyRatePct.toFixed(1)}%
                        {row.extraTariffRatePct > 0 ? ` +${row.extraTariffRatePct.toFixed(1)}%` : ""}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums">
                        {(row.dutyAmountDest + row.extraTariffAmountDest).toFixed(2)}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums">
                        {row.taxAmountDest.toFixed(2)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-slate-900">
                        {formatMoney(row.totalLineLandedInvoice, result.invoiceCurrency)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-bold tabular-nums text-[#0057FF]">
                        {formatMoney(row.unitLandedCostInvoice, result.invoiceCurrency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Regulatory Notices */}
            <div className="border-t border-slate-100 bg-slate-50/70 px-4 sm:px-5 py-3 space-y-1.5 text-xs text-slate-600">
              {result.notices.map((note) => (
                <p key={note} className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-teal-600 shrink-0 mt-0.5" />
                  <span>{note}</span>
                </p>
              ))}
              <p className="text-[11px] text-slate-500 pt-1">
                <strong>Disclaimer:</strong> Indicative planning estimate only (rules reviewed{" "}
                {DUTY_RULES_LAST_REVIEWED}). Final duties, excise, anti-dumping tariffs, and carrier
                disbursement fees are determined by destination customs upon entry.{" "}
                {fxSource === "live" && (
                  <span>
                    Rates By{" "}
                    <a
                      href="https://www.exchangerate-api.com"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline hover:text-[#0057FF]"
                    >
                      Exchange Rate API
                    </a>
                    .
                  </span>
                )}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Methodology & Disclaimer Dialog */}
      <Dialog open={infoOpen} onOpenChange={setInfoOpen}>
        <DialogContent size="3xl" className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Info className="h-4 w-4 text-[#0057FF]" />
              Duty &amp; Taxes Estimator Methodology
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              How customs valuation, de minimis thresholds, VAT/GST, and landed costs are calculated.
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-slate-700">
            <div className="rounded-xl border border-blue-100 bg-blue-50/40 p-3.5 space-y-1.5">
              <h3 className="font-bold uppercase tracking-wider text-[#0057FF]">
                Valuation Basis (FOB vs CIF)
              </h3>
              <ul className="list-disc pl-4 space-y-1 leading-relaxed">
                <li><strong>FOB countries (US, CA, AU, ZA):</strong> Duty is calculated on goods value only.</li>
                <li><strong>CIF countries (UK, EU, PK, IN, AE, SA, JP, SG, etc.):</strong> Duty is calculated on goods + freight + insurance.</li>
                <li><strong>De minimis:</strong> Applied separately for customs duty and import VAT/GST (e.g., UK £135 / EU €150 duty thresholds vs. VAT from 0).</li>
              </ul>
            </div>
            <div className="rounded-xl border border-teal-100 bg-teal-50/40 p-3.5 space-y-1.5">
              <h3 className="font-bold uppercase tracking-wider text-teal-700">
                Taxes, Fees &amp; Overrides
              </h3>
              <ul className="list-disc pl-4 space-y-1 leading-relaxed">
                <li><strong>VAT/GST base:</strong> Usually assessed on customs value + customs duty + extra tariffs.</li>
                <li><strong>U.S. MPF &amp; HMF:</strong> Formal entries above $800 add Merchandise Processing Fee (0.3464%, min/max clamped) and sea Harbor Maintenance Fee (0.125%).</li>
                <li><strong>Indicative data:</strong> Built-in FX, chapter duty bands, and brokerage fees are editable under <strong>Advanced Overrides</strong>.</li>
              </ul>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
