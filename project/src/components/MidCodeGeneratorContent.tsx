"use client";

import { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Factory,
  FileSpreadsheet,
  Info,
  ListPlus,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  XCircle,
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
import { CitySelect, CountryFlagSelect } from "@/components/ui/location-pickers";
import {
  CANADA_CBP_PROVINCES,
  generateMidCode,
  generateMidCodesBatch,
  MID_MAX_LENGTH,
  parseMidBatchCsv,
  serializeMidBatchCsv,
  type MidGeneratorInput,
  type MidGeneratorResult,
} from "@/lib/tools/midCodeGenerator";

type ViewMode = "single" | "batch";

interface SampleEntry extends MidGeneratorInput {
  label: string;
}

const SAMPLE_ENTRIES: readonly SampleEntry[] = [
  {
    label: "Pakistan",
    countryCode: "PK",
    companyName: "GERRY'S INTERNATIONAL.",
    streetAddress: "Plot No. 43 Razi Road",
    city: "Karachi",
  },
  {
    label: "Canada (ON)",
    countryCode: "CA",
    provinceCode: "ON",
    companyName: "Maple Leaf Apparel",
    streetAddress: "210 King Street West",
    city: "Toronto",
  },
  {
    label: "United States",
    countryCode: "US",
    companyName: "The Embassy of Commerce",
    streetAddress: "Suite 5, 5880 Main St",
    city: "Chicago",
  },
  {
    label: "France (St.)",
    countryCode: "FR",
    companyName: "Atelier Lumiere",
    streetAddress: "14 Rue Haute",
    city: "St. Michel",
  },
  {
    label: "Germany",
    countryCode: "DE",
    companyName: "Bergstrom",
    streetAddress: "25 Hauptstrasse",
    city: "Hamburg",
  },
];

const SAMPLE_BATCH_CSV = [
  "country_code,company_name,street_address,city,province_code",
  'PK,"GERRY\'S INTERNATIONAL.","Plot No. 43 Razi Road",Karachi,',
  'CA,"Maple Leaf Apparel","210 King Street West",Toronto,ON',
  'CA,"Northern Loom","250 Main St, Unit 4",Montreal,QC',
  'US,"The Embassy of Commerce","Suite 5, 5880 Main St",Chicago,',
  'DE,"Bergstrom","25 Hauptstrasse",Hamburg,',
].join("\n");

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

export default function MidCodeGeneratorContent() {
  const [mode, setMode] = useState<ViewMode>("single");

  // Single generator state
  const [countryCode, setCountryCode] = useState("PK");
  const [provinceCode, setProvinceCode] = useState("");
  const [city, setCity] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [streetAddress, setStreetAddress] = useState("");
  const [hasGenerated, setHasGenerated] = useState(false);
  const [generatedResult, setGeneratedResult] = useState<MidGeneratorResult | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [showCanadaTable, setShowCanadaTable] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const resultsRef = useRef<HTMLDivElement | null>(null);

  // Batch generator state
  const [batchInputs, setBatchInputs] = useState<MidGeneratorInput[]>([]);
  const [csvPaste, setCsvPaste] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isCanada = countryCode.toUpperCase() === "CA";

  const currentInput: MidGeneratorInput = useMemo(
    () => ({
      countryCode,
      provinceCode: isCanada ? provinceCode : "",
      companyName,
      streetAddress,
      city,
    }),
    [countryCode, isCanada, provinceCode, companyName, streetAddress, city]
  );

  const batchResults = useMemo(() => generateMidCodesBatch(batchInputs), [batchInputs]);

  const batchSummary = useMemo(() => {
    let valid = 0;
    let warnings = 0;
    let errors = 0;
    for (const row of batchResults) {
      if (row.result.isValid) valid += 1;
      else errors += 1;
      if (row.result.warnings.length > 0) warnings += 1;
    }
    return { total: batchResults.length, valid, warnings, errors };
  }, [batchResults]);

  const clearGenerated = () => {
    setHasGenerated(false);
    setGeneratedResult(null);
  };

  const hasPostalWarning = Boolean(
    hasGenerated &&
      generatedResult?.warnings.some((w) => w.includes("first 4 digits") || w.includes("5+ digit"))
  );

  const handleCountryChange = (nextIso: string) => {
    setCountryCode(nextIso);
    setProvinceCode("");
    setCity("");
    clearGenerated();
  };

  const handleProvinceChange = (nextProv: string) => {
    setProvinceCode(nextProv);
    setCity("");
    clearGenerated();
  };

  const handleCityChange = (nextCity: string) => {
    setCity(nextCity);
    clearGenerated();
  };

  const handleCompanyChange = (nextCompany: string) => {
    setCompanyName(nextCompany);
    clearGenerated();
  };

  const handleAddressChange = (nextAddress: string) => {
    setStreetAddress(nextAddress);
    clearGenerated();
  };

  const handleReset = () => {
    setProvinceCode("");
    setCity("");
    setCompanyName("");
    setStreetAddress("");
    clearGenerated();
  };

  const handleApplySample = (sample: SampleEntry) => {
    setCountryCode(sample.countryCode);
    setProvinceCode(sample.provinceCode ?? "");
    setCity(sample.city);
    setCompanyName(sample.companyName);
    setStreetAddress(sample.streetAddress ?? "");
    clearGenerated();
    setMode("single");
    toast.info(`Loaded ${sample.label} sample — click Generate MID Code to view result.`);
  };

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    const computed = generateMidCode(currentInput);
    setGeneratedResult(computed);
    setHasGenerated(true);
    if (!computed.isValid) {
      toast.error(computed.errors[0] || "Please complete all required fields.");
      return;
    }
    toast.success(`Generated MID: ${computed.code}`);
    requestAnimationFrame(() => {
      resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  };

  const handleCopy = async (text: string, label = "MID code") => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCode(text);
      toast.success(`${label} copied to clipboard`);
      setTimeout(() => setCopiedCode((prev) => (prev === text ? null : prev)), 1800);
    } catch {
      toast.error("Could not copy to clipboard");
    }
  };

  const handleAddToBatch = () => {
    const computed = generateMidCode(currentInput);
    setGeneratedResult(computed);
    setHasGenerated(true);
    if (!computed.isValid) {
      toast.error(computed.errors[0] || "Fix validation errors before adding to batch.");
      return;
    }
    setBatchInputs((prev) => [...prev, { ...currentInput }]);
    toast.success(`Added ${computed.code} to batch (${batchInputs.length + 1} total)`);
  };

  const handleImportCsvText = (rawText: string) => {
    const parsed = parseMidBatchCsv(rawText);
    if (parsed.length === 0) {
      toast.error("No valid rows found in CSV input.");
      return;
    }
    setBatchInputs((prev) => [...prev, ...parsed]);
    setCsvPaste("");
    toast.success(`Imported ${parsed.length} row(s) into batch generator.`);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === "string" ? reader.result : "";
      handleImportCsvText(content);
    };
    reader.onerror = () => toast.error("Failed to read CSV file.");
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleExportBatch = () => {
    if (batchResults.length === 0) {
      toast.error("Add or import at least one row to export.");
      return;
    }
    const csv = serializeMidBatchCsv(batchResults);
    downloadTextFile("mid-codes-export.csv", csv, "text/csv;charset=utf-8;");
    toast.success(`Exported ${batchResults.length} row(s) to CSV.`);
  };

  const handleCopyAllValid = () => {
    const validCodes = batchResults.filter((r) => r.result.isValid).map((r) => r.result.code);
    if (validCodes.length === 0) {
      toast.error("No valid MID codes to copy.");
      return;
    }
    void handleCopy(validCodes.join("\n"), `${validCodes.length} valid MID code(s)`);
  };

  return (
    <div className="space-y-6">
      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="MID generator mode"
          className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-xs"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "single"}
            onClick={() => setMode("single")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors cursor-pointer ${
              mode === "single"
                ? "bg-[#0057FF] text-white shadow-xs"
                : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
            }`}
          >
            <Factory className="w-4 h-4" />
            Single Generator
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "batch"}
            onClick={() => setMode("batch")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors cursor-pointer ${
              mode === "batch"
                ? "bg-[#0057FF] text-white shadow-xs"
                : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
            }`}
          >
            <FileSpreadsheet className="w-4 h-4" />
            Batch / CSV Mode
            {batchInputs.length > 0 && (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold leading-none ${
                  mode === "batch" ? "bg-white/20 text-white" : "bg-blue-50 text-[#0057FF]"
                }`}
              >
                {batchInputs.length}
              </span>
            )}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-medium text-slate-500 mr-1">Examples:</span>
          {SAMPLE_ENTRIES.map((sample) => (
            <button
              key={sample.label}
              type="button"
              onClick={() => handleApplySample(sample)}
              className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-[#0057FF] transition-colors cursor-pointer"
            >
              {sample.label}
            </button>
          ))}
        </div>
      </div>

      {mode === "single" ? (
        <div className="space-y-5">
          {/* Input Card */}
          <form
            onSubmit={handleGenerate}
            className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-linear-to-r from-blue-50/70 via-white to-sky-50/50 px-5 sm:px-6 py-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0057FF]/10 text-[#0057FF]">
                  <Building2 className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm sm:text-base font-bold text-slate-900">
                    Enter Manufacturer Details
                  </h2>
                  <p className="text-xs text-slate-500">
                    Dynamic worldwide lookup following U.S. CBP 19 CFR Part 102 Appendix guidelines.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  aria-expanded={showCanadaTable}
                  onClick={() => setShowCanadaTable((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                    showCanadaTable
                      ? "border-violet-300 bg-violet-100 text-violet-800"
                      : "border-violet-200 bg-violet-50 text-violet-700 hover:bg-violet-100"
                  }`}
                >
                  {showCanadaTable ? "Hide Canada Codes" : "13 Canada CBP Codes (XA–XY)"}
                </button>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-[#0057FF]">
                  <Sparkles className="h-3.5 w-3.5" />
                  Max {MID_MAX_LENGTH} characters
                </span>
                <button
                  type="button"
                  onClick={() => setRulesOpen(true)}
                  aria-label="MID construction rules and guidelines"
                  title="MID Construction Rules & Guidelines"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 hover:border-blue-300 hover:bg-blue-50 hover:text-[#0057FF] focus:outline-none focus:ring-2 focus:ring-[#0057FF]/30 transition-colors cursor-pointer"
                >
                  <Info className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="p-5 sm:p-6 space-y-5">
              {/* Row 1: Country, optional Canada Province, City */}
              <div className={`grid grid-cols-1 gap-4 ${isCanada ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                    Country / Territory <span className="text-rose-500">*</span>
                  </Label>
                  <CountryFlagSelect
                    value={countryCode}
                    valueType="isoCode"
                    onValueChange={handleCountryChange}
                    placeholder="Select country"
                    triggerClassName="h-11 rounded-xl border-slate-300 bg-white text-sm font-medium text-slate-900 hover:border-blue-400"
                  />
                  <p className="text-[11px] text-slate-500">
                    {isCanada
                      ? "Canada requires a CBP province/territory code (XA–XY) instead of CA."
                      : "All countries supported via ISO 3166-1 alpha-2 code."}
                  </p>
                </div>

                {isCanada && (
                  <div className="space-y-1.5">
                    <Label
                      htmlFor="mid-canada-province"
                      className="text-xs font-bold uppercase tracking-wider text-slate-600"
                    >
                      Canadian Province <span className="text-rose-500">*</span>
                    </Label>
                    <select
                      id="mid-canada-province"
                      value={provinceCode}
                      onChange={(e) => handleProvinceChange(e.target.value)}
                      className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 focus:border-[#0057FF] focus:outline-none focus:ring-2 focus:ring-[#0057FF]/20"
                    >
                      <option value="">Select province / territory...</option>
                      {CANADA_CBP_PROVINCES.map((prov) => (
                        <option key={prov.isoCode} value={prov.isoCode}>
                          {prov.name} ({prov.isoCode} → {prov.cbpCode})
                        </option>
                      ))}
                    </select>
                    <p className="text-[11px] text-slate-500">
                      Official U.S. CBP code replaces CA automatically.
                    </p>
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                    City <span className="text-rose-500">*</span>
                  </Label>
                  <CitySelect
                    countryCode={countryCode}
                    stateCode={isCanada ? provinceCode : ""}
                    value={city}
                    onValueChange={handleCityChange}
                    allowCustom
                    placeholder={countryCode ? "Search or type city..." : "Select country first"}
                    triggerClassName="h-11 rounded-xl border-slate-300 bg-white text-sm font-medium text-slate-900 hover:border-blue-400"
                  />
                  <p className="text-[11px] text-slate-500">
                    Pick from directory or type a custom city name (first 3 letters used).
                  </p>
                </div>
              </div>

              {/* Row 2: Company Name & Street Address */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label
                    htmlFor="mid-company"
                    className="text-xs font-bold uppercase tracking-wider text-slate-600"
                  >
                    Manufacturer / Company Name <span className="text-rose-500">*</span>
                  </Label>
                  <Input
                    id="mid-company"
                    value={companyName}
                    onChange={(e) => handleCompanyChange(e.target.value)}
                    placeholder="e.g. GERRY'S INTERNATIONAL."
                    className="h-11 rounded-xl border-slate-300 text-sm focus-visible:ring-[#0057FF]/30"
                  />
                  <p className="text-[11px] text-slate-500">
                    Full business name — up to 6 characters extracted from the first 2 qualifying words.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Label
                      htmlFor="mid-address"
                      className="text-xs font-bold uppercase tracking-wider text-slate-600"
                    >
                      Street Address
                    </Label>
                    <span className="inline-flex items-center gap-1 rounded bg-rose-50 border border-rose-200 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-rose-700">
                      <XCircle className="h-3 w-3" />
                      No postal code
                    </span>
                  </div>
                  <Input
                    id="mid-address"
                    value={streetAddress}
                    onChange={(e) => handleAddressChange(e.target.value)}
                    placeholder="e.g. Plot No. 43 Razi Road"
                    className={`h-11 rounded-xl text-sm focus-visible:ring-[#0057FF]/30 ${
                      hasPostalWarning ? "border-amber-400 bg-amber-50/30" : "border-slate-300"
                    }`}
                  />
                  <p className="text-[11px] text-slate-500">
                    Highest numeric value up to 4 digits extracted. Omit postal/ZIP code and spelled-out numbers.
                  </p>
                </div>
              </div>

              {/* Gated validation & warning strip (shown after clicking Generate) */}
              {hasGenerated && generatedResult && generatedResult.errors.length > 0 && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 space-y-1">
                  {generatedResult.errors.map((err) => (
                    <p key={err} className="flex items-start gap-2">
                      <XCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
                      <span>{err}</span>
                    </p>
                  ))}
                </div>
              )}

              {hasGenerated && generatedResult && generatedResult.warnings.length > 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs sm:text-sm text-amber-900 space-y-1">
                  {generatedResult.warnings.map((warn) => (
                    <p key={warn} className="flex items-start gap-2">
                      <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
                      <span>{warn}</span>
                    </p>
                  ))}
                </div>
              )}

              {/* Gated 13 Canada CBP Codes panel (inside upper card, revealed on click) */}
              {showCanadaTable && (
                <div className="rounded-xl border border-violet-200 bg-violet-50/30 overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-violet-50/80 px-3.5 py-2 text-xs border-b border-violet-200/80">
                    <span className="font-bold text-violet-900">
                      Official Canadian Province / Territory CBP Codes (replaces &ldquo;CA&rdquo;)
                    </span>
                    <span className="text-[11px] text-violet-700">
                      Click any province to pre-select it (result remains gated)
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 divide-y sm:divide-x divide-violet-100 text-xs bg-white">
                    {CANADA_CBP_PROVINCES.map((prov) => {
                      const active = isCanada && provinceCode === prov.isoCode;
                      return (
                        <button
                          key={prov.isoCode}
                          type="button"
                          onClick={() => {
                            setCountryCode("CA");
                            setProvinceCode(prov.isoCode);
                            setCity("");
                            clearGenerated();
                            toast.info(
                              `Selected ${prov.name} (${prov.isoCode} → ${prov.cbpCode}) — click Generate MID Code after entering details.`
                            );
                          }}
                          className={`flex items-center justify-between gap-2 px-3 py-2 text-left transition-colors cursor-pointer ${
                            active ? "bg-violet-50 font-semibold" : "hover:bg-violet-50/60"
                          }`}
                        >
                          <span className="text-slate-700 truncate" title={prov.name}>
                            {prov.name}
                          </span>
                          <span className="font-mono font-bold text-violet-700 shrink-0">
                            {prov.isoCode}→{prov.cbpCode}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Actions */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                <p className="text-xs text-slate-500">
                  Enter manufacturer details, then click{" "}
                  <span className="font-semibold text-slate-700">Generate MID Code</span> to reveal the code.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleReset}
                    className="h-10 rounded-xl border-slate-300 text-slate-700 gap-1.5"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Reset
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleAddToBatch}
                    className="h-10 rounded-xl border-blue-200 text-[#0057FF] hover:bg-blue-50 gap-1.5"
                  >
                    <ListPlus className="h-4 w-4" />
                    Add to Batch
                  </Button>
                  <Button
                    type="submit"
                    className="h-10 rounded-xl bg-[#0057FF] hover:bg-[#0046D5] px-5 text-white font-semibold shadow-sm shadow-[#0057FF]/20 gap-1.5"
                  >
                    <Sparkles className="h-4 w-4" />
                    Generate MID Code
                  </Button>
                </div>
              </div>
            </div>
          </form>

          {/* ── GATED RESULT (revealed only after clicking Generate MID Code) ── */}
          {hasGenerated && generatedResult && generatedResult.isValid && (
            <div
              ref={resultsRef}
              className="rounded-2xl border border-blue-200 bg-white shadow-sm overflow-hidden scroll-mt-20"
            >
              <div className="bg-linear-to-r from-slate-900 via-[#0B1F3A] to-[#0057FF] px-5 sm:px-6 py-5 text-white">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-widest text-blue-200 flex items-center gap-1.5">
                      <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                      Generated Manufacturer Identification Code
                    </p>
                    <p
                      data-testid="generated-mid-code"
                      className="mt-1.5 font-mono text-3xl sm:text-4xl font-black tracking-[0.08em] break-all"
                    >
                      {generatedResult.code}
                    </p>
                    <p className="mt-1 text-xs text-blue-100">
                      {generatedResult.length} / {generatedResult.maxLength} characters · Uppercase alphanumeric · Compliant with 19 CFR Part 102
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Button
                      type="button"
                      onClick={() => void handleCopy(generatedResult.code)}
                      className="h-10 rounded-xl bg-white text-slate-900 hover:bg-blue-50 font-semibold gap-1.5"
                    >
                      {copiedCode === generatedResult.code ? (
                        <>
                          <Check className="h-4 w-4 text-emerald-600" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-4 w-4" />
                          Copy MID
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              </div>

              {/* 4-Segment Breakdown */}
              <div className="p-5 sm:p-6 space-y-4">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="rounded-xl border border-violet-200 bg-violet-50/70 p-3.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-violet-700">
                      1. Country
                    </p>
                    <p className="mt-1 font-mono text-2xl font-black text-violet-950">
                      {generatedResult.segments.country}
                    </p>
                    <p className="mt-0.5 text-[11px] text-violet-700/90 truncate" title={generatedResult.trace.countryNote}>
                      {generatedResult.trace.countryNote}
                    </p>
                  </div>

                  <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#0057FF]">
                      2. Manufacturer
                    </p>
                    <p className="mt-1 font-mono text-2xl font-black text-slate-900">
                      {generatedResult.segments.company}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-600 truncate">
                      {generatedResult.trace.companyWordsUsed.length === 1 ? "1 word (max 3 chars)" : "First 2 words (max 6 chars)"}
                    </p>
                  </div>

                  <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                      3. Address #
                    </p>
                    <p className="mt-1 font-mono text-2xl font-black text-amber-950">
                      {generatedResult.segments.addressNumber || "—"}
                    </p>
                    <p className="mt-0.5 text-[11px] text-amber-800/90 truncate">
                      {generatedResult.trace.largestAddressNumber
                        ? `Largest: ${generatedResult.trace.largestAddressNumber}`
                        : "Omitted (no digits)"}
                    </p>
                  </div>

                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                      4. City
                    </p>
                    <p className="mt-1 font-mono text-2xl font-black text-emerald-950">
                      {generatedResult.segments.city}
                    </p>
                    <p className="mt-0.5 text-[11px] text-emerald-800/90 truncate">
                      First 3 letters ({generatedResult.trace.cityNormalized})
                    </p>
                  </div>
                </div>

                {/* Rule Trace */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2 flex items-center gap-1.5">
                    <Info className="h-3.5 w-3.5 text-[#0057FF]" />
                    Step-by-Step Rule Breakdown
                  </h3>
                  <ul className="space-y-1 text-xs text-slate-700 list-disc pl-5">
                    {generatedResult.appliedRules.map((rule) => (
                      <li key={rule}>{rule}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Batch / CSV Mode */
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Bulk / CSV MID Code Generator
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Upload a CSV file or paste rows below. Columns:{" "}
                  <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px]">
                    country_code, company_name, street_address, city, province_code
                  </code>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => downloadTextFile("mid-template.csv", SAMPLE_BATCH_CSV, "text/csv;charset=utf-8;")}
                  className="h-9 rounded-lg border-slate-300 text-xs gap-1.5"
                >
                  <Download className="h-3.5 w-3.5" />
                  Template CSV
                </Button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <Button
                  type="button"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                  className="h-9 rounded-lg bg-[#0057FF] hover:bg-[#0046D5] text-white text-xs gap-1.5"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Upload CSV
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="mid-csv-paste" className="text-xs font-semibold text-slate-600">
                Or paste CSV rows directly
              </Label>
              <textarea
                id="mid-csv-paste"
                rows={4}
                value={csvPaste}
                onChange={(e) => setCsvPaste(e.target.value)}
                placeholder={'PK,"GERRY\'S INTERNATIONAL.","Plot No. 43 Razi Road",Karachi,\nCA,"Maple Leaf Apparel","210 King Street",Toronto,ON'}
                className="w-full rounded-xl border border-slate-300 bg-slate-50/40 p-3 font-mono text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#0057FF] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0057FF]/20"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setCsvPaste(SAMPLE_BATCH_CSV)}
                  className="text-xs font-semibold text-[#0057FF] hover:underline cursor-pointer"
                >
                  Load sample CSV rows
                </button>
                <Button
                  type="button"
                  size="sm"
                  disabled={!csvPaste.trim()}
                  onClick={() => handleImportCsvText(csvPaste)}
                  className="h-8 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs gap-1"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Parse &amp; Generate Rows
                </Button>
              </div>
            </div>
          </div>

          {/* Batch Summary & Table */}
          {batchResults.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5 bg-slate-50/70">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                  <span className="rounded-full bg-slate-200/80 px-2.5 py-1 text-slate-800">
                    Total: {batchSummary.total}
                  </span>
                  <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-emerald-700">
                    Valid: {batchSummary.valid}
                  </span>
                  {batchSummary.warnings > 0 && (
                    <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-1 text-amber-800">
                      Warnings: {batchSummary.warnings}
                    </span>
                  )}
                  {batchSummary.errors > 0 && (
                    <span className="rounded-full bg-rose-50 border border-rose-200 px-2.5 py-1 text-rose-700">
                      Errors: {batchSummary.errors}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleCopyAllValid}
                    className="h-8 rounded-lg text-xs gap-1.5"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy Valid MIDs
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleExportBatch}
                    className="h-8 rounded-lg bg-[#0057FF] hover:bg-[#0046D5] text-white text-xs gap-1.5"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export CSV
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setBatchInputs([])}
                    className="h-8 rounded-lg text-xs text-rose-600 hover:bg-rose-50 gap-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Clear
                  </Button>
                </div>
              </div>

              <div className="overflow-x-auto max-h-[460px]">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-3 py-2.5">#</th>
                      <th className="px-3 py-2.5">MID Code</th>
                      <th className="px-3 py-2.5">Segments</th>
                      <th className="px-3 py-2.5">Manufacturer</th>
                      <th className="px-3 py-2.5">City / Country</th>
                      <th className="px-3 py-2.5">Status</th>
                      <th className="px-3 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {batchResults.map((row) => (
                      <tr key={`${row.rowNumber}-${row.input.companyName}`} className="hover:bg-slate-50/70">
                        <td className="px-3 py-2.5 text-slate-400 tabular-nums">{row.rowNumber}</td>
                        <td className="px-3 py-2.5">
                          <span className="font-mono font-bold text-slate-900">
                            {row.result.code || "—"}
                          </span>
                          <span className="ml-1.5 text-[10px] text-slate-400">
                            {row.result.length}/{row.result.maxLength}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap font-mono text-[10px]">
                          <span className="rounded bg-violet-50 text-violet-700 px-1 py-0.5 mr-1">
                            {row.result.segments.country || "—"}
                          </span>
                          <span className="rounded bg-blue-50 text-[#0057FF] px-1 py-0.5 mr-1">
                            {row.result.segments.company || "—"}
                          </span>
                          <span className="rounded bg-amber-50 text-amber-800 px-1 py-0.5 mr-1">
                            {row.result.segments.addressNumber || "—"}
                          </span>
                          <span className="rounded bg-emerald-50 text-emerald-700 px-1 py-0.5">
                            {row.result.segments.city || "—"}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 max-w-[220px]">
                          <p className="font-medium text-slate-800 truncate">{row.input.companyName}</p>
                          {row.input.streetAddress && (
                            <p className="text-[11px] text-slate-500 truncate">{row.input.streetAddress}</p>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-slate-700">
                          {row.input.city} ({row.input.countryCode}
                          {row.input.provinceCode ? ` / ${row.input.provinceCode}` : ""})
                        </td>
                        <td className="px-3 py-2.5 max-w-[240px]">
                          {row.result.isValid ? (
                            row.result.warnings.length > 0 ? (
                              <span
                                title={row.result.warnings.join(" ")}
                                className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-800"
                              >
                                <AlertTriangle className="h-3 w-3" />
                                Valid (Warning)
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                                <CheckCircle2 className="h-3 w-3" />
                                Valid
                              </span>
                            )
                          ) : (
                            <span
                              title={row.result.errors.join(" ")}
                              className="inline-flex items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-2 py-0.5 text-[10px] font-bold text-rose-700"
                            >
                              <XCircle className="h-3 w-3" />
                              Error
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">
                          {row.result.isValid && (
                            <button
                              type="button"
                              onClick={() => void handleCopy(row.result.code)}
                              title="Copy MID"
                              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:border-blue-300 hover:text-[#0057FF] mr-1 cursor-pointer"
                            >
                              {copiedCode === row.result.code ? (
                                <Check className="h-3.5 w-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setBatchInputs((prev) => prev.filter((_, idx) => idx !== row.rowNumber - 1))}
                            title="Remove row"
                            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 text-slate-500 hover:border-rose-300 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Rules & Guidelines Dialog (opened via the i button in upper card) */}
      <Dialog open={rulesOpen} onOpenChange={setRulesOpen}>
        <DialogContent size="3xl" className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Info className="h-4 w-4 text-[#0057FF]" />
              MID Construction Rules &amp; Guidelines
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Official U.S. CBP guidelines under 19 CFR Part 102 Appendix (maximum 15 characters).
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs sm:text-sm text-slate-700">
            <div className="rounded-xl border border-blue-100 bg-blue-50/40 p-4 space-y-1.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#0057FF]">
                General &amp; Manufacturer Name Rules
              </h3>
              <ul className="list-disc pl-5 space-y-1 text-xs leading-relaxed">
                <li>Ignore punctuation (commas, periods, apostrophes, hyphens, ampersands).</li>
                <li>Ignore accented diacritics (normalized to plain A–Z characters).</li>
                <li>Ignore English stop words: <strong>&ldquo;a&rdquo;</strong>, <strong>&ldquo;an&rdquo;</strong>, <strong>&ldquo;and&rdquo;</strong>, <strong>&ldquo;of&rdquo;</strong>, <strong>&ldquo;the&rdquo;</strong>.</li>
                <li>Ignore isolated single-letter initials (e.g. &ldquo;S.&rdquo; in <em>Mir S. Jaan</em> → <code>MIRJAA</code>).</li>
                <li>Consecutive initials form one word (e.g. <em>A.B.C. Company</em> → <code>ABCCOM</code>).</li>
                <li>One-word name: first 3 characters; multi-word: first 3 chars of first 2 words (max 6).</li>
              </ul>
            </div>

            <div className="rounded-xl border border-violet-100 bg-violet-50/40 p-4 space-y-1.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-violet-700">
                Country, Address &amp; City Rules
              </h3>
              <ul className="list-disc pl-5 space-y-1 text-xs leading-relaxed">
                <li><strong>Country (2 chars):</strong> ISO 2-letter code, except Canada uses province code (<code>XA</code>–<code>XY</code>).</li>
                <li><strong>Address (up to 4 digits):</strong> Strip punctuation attached to numbers (e.g. <code>12-34-56</code> → <code>123456</code>), select the largest numeric value, take its first 4 digits.</li>
                <li><strong>Do NOT add postal/ZIP codes</strong> to the street address line.</li>
                <li>Spelled-out numbers (e.g. &ldquo;One Thousand&rdquo;) and addresses without digits are omitted.</li>
                <li><strong>City (up to 3 chars):</strong> Strip spaces/punctuation and take first 3 letters (e.g. <em>St. Michel</em> → <code>STM</code>).</li>
                <li>Total code length is always <strong>15 characters or fewer</strong>.</li>
              </ul>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
