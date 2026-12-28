"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  FileCode2,
  Globe2,
  Info,
  Layers,
  LayoutGrid,
  Printer,
  RotateCcw,
  Search,
  Sparkles,
  Table2,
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
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export interface PublicHsCodeItem {
  code: string;
  digits: string;
  description: string;
  category: string;
  chapter: string;
  chapterTitle: string;
  heading: string;
  headingTitle: string;
  section: string;
  sectionName: string;
  sectionFullName: string;
  level: number;
  source: "custom" | "global";
}

interface ChapterOption {
  code: string;
  title: string;
  section: string;
  category: string;
}

interface FacetItem {
  value: string;
  label: string;
  count: number;
}

interface HsMetaResponse {
  success: boolean;
  version: string;
  totalCatalog: number;
  globalTotal: number;
  sectionsCount: number;
  chaptersCount: number;
  orgActiveCount: number;
  customCount: number;
  chapters: ChapterOption[];
  categories: string[];
}

interface HsSearchResponse {
  success: boolean;
  error?: string;
  version: string;
  totalCatalog: number;
  globalTotal: number;
  query: string;
  category: string;
  chapter: string;
  sort: SortKey;
  results: PublicHsCodeItem[];
  bestMatch: PublicHsCodeItem | null;
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  chaptersCovered: number;
  chapterFacets: FacetItem[];
}

type SortKey = "relevance" | "code_asc" | "code_desc";
type ViewMode = "cards" | "table";

const PAGE_LIMIT = 24;

const EXAMPLE_QUERIES = [
  "Cotton t-shirt",
  "Laptop",
  "Leather shoes",
  "Roasted coffee",
  "Medicaments",
  "Lithium battery",
  "Gold jewellery",
  "Motor vehicle parts",
];

function escapeCsvCell(value: unknown): string {
  const s = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export default function HsCodeCheckerContent({
  publicView = true,
}: {
  publicView?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [chapter, setChapter] = useState("all");
  const [sortBy, setSortBy] = useState<SortKey>("relevance");
  const [viewMode, setViewMode] = useState<ViewMode>("cards");

  const [meta, setMeta] = useState<HsMetaResponse | null>(null);
  const [searchResult, setSearchResult] = useState<HsSearchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchTick, setSearchTick] = useState(0);

  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [selectedItem, setSelectedItem] = useState<PublicHsCodeItem | null>(null);

  const resultsRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const seqRef = useRef(0);

  useEffect(() => {
    let active = true;
    const endpoint = publicView ? "/api/public/hs-codes?meta=1" : "/api/public/hs-codes?meta=1";
    fetch(endpoint, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: HsMetaResponse | null) => {
        if (!active || !data?.success) return;
        setMeta(data);
      })
      .catch(() => { /* keep defaults */ });
    return () => {
      active = false;
      abortRef.current?.abort();
    };
  }, [publicView]);

  useEffect(() => {
    if (!hasSearched || !searchResult || searchTick === 0) return;
    const raf = requestAnimationFrame(() => {
      resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
    return () => cancelAnimationFrame(raf);
  }, [hasSearched, searchResult, searchTick]);

  const runSearch = useCallback(
    async (opts: {
      q?: string;
      category?: string;
      chapter?: string;
      sort?: SortKey;
      page?: number;
      scroll?: boolean;
    }) => {
      const qVal = (opts.q ?? query).trim();
      const catVal = opts.category ?? category;
      const chVal = opts.chapter ?? chapter;
      const sortVal = opts.sort ?? sortBy;
      const pageVal = opts.page ?? 1;

      if (!qVal && catVal === "all" && chVal === "all") {
        toast.error("Enter a product keyword, HS code, or pick a category/chapter to search.");
        return;
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      const seq = ++seqRef.current;

      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          sort: sortVal,
          page: String(pageVal),
          limit: String(PAGE_LIMIT),
        });
        if (qVal) params.set("q", qVal);
        if (catVal !== "all") params.set("category", catVal);
        if (chVal !== "all") params.set("chapter", chVal);

        const endpoint = publicView ? "/api/public/hs-codes" : "/api/public/hs-codes";
        const res = await fetch(`${endpoint}?${params.toString()}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const json = (await res.json().catch(() => ({}))) as HsSearchResponse;
        if (seq !== seqRef.current) return;
        if (!res.ok || !json.success) {
          setError(json.error || "Unable to search HS codes right now.");
          return;
        }
        setSearchResult(json);
        setHasSearched(true);
        if (opts.scroll !== false) setSearchTick((t) => t + 1);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        if (seq !== seqRef.current) return;
        setError("Network error while searching HS codes. Please try again.");
      } finally {
        if (seq === seqRef.current) setLoading(false);
      }
    },
    [query, category, chapter, sortBy, publicView]
  );

  const handleCopy = async (text: string, label?: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCode(text);
      toast.success(label || `Copied HS code ${text}`);
      setTimeout(() => setCopiedCode((prev) => (prev === text ? null : prev)), 1800);
    } catch {
      toast.error("Failed to copy");
    }
  };

  const handleCopySummary = async () => {
    if (!searchResult || searchResult.results.length === 0) return;
    const lines = searchResult.results.slice(0, 15).map(
      (item, i) => `${i + 1}. ${item.code} — ${item.description} (${item.category})`
    );
    const header = `HS Code Lookup (${searchResult.version}) — Query: "${searchResult.query || searchResult.category}" | ${searchResult.total} matches`;
    try {
      await navigator.clipboard.writeText([header, "", ...lines].join("\n"));
      setCopiedSummary(true);
      toast.success("Copied matching HS codes summary");
      setTimeout(() => setCopiedSummary(false), 1800);
    } catch {
      toast.error("Failed to copy summary");
    }
  };

  const handleExportCsv = () => {
    if (!searchResult || searchResult.results.length === 0) return;
    const header = ["HS Code", "Digits", "Description", "Category", "Section", "Chapter", "Heading", "Source"]
      .map(escapeCsvCell)
      .join(",");
    const rows = searchResult.results.map((item) =>
      [
        item.code,
        item.digits,
        item.description,
        item.category,
        item.section,
        `Ch ${item.chapter}`,
        item.heading,
        item.source,
      ]
        .map(escapeCsvCell)
        .join(",")
    );
    const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `pss-hs-codes-page-${searchResult.page}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Exported HS code results as CSV");
  };

  const handleReset = () => {
    abortRef.current?.abort();
    seqRef.current++;
    setQuery("");
    setCategory("all");
    setChapter("all");
    setSortBy("relevance");
    setSearchResult(null);
    setError(null);
    setHasSearched(false);
    setLoading(false);
  };

  const chapterOptions = (meta?.chapters ?? []).filter((ch) =>
    category === "all" ? true : ch.category.toLowerCase() === category.toLowerCase()
  );

  return (
    <div className="space-y-4">
      {/* ── MAIN SEARCH CARD (no overflow-hidden so dropdowns never clip) ── */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700/80 shadow-sm">
        {/* Header Bar */}
        <div className="rounded-t-2xl px-4 sm:px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 bg-slate-50/40 dark:bg-slate-800/20">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#0057FF]/10 text-[#0057FF] flex items-center justify-center shrink-0">
              <FileCode2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
                Customs Tariff Lookup
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Search global 8-digit HS codes by product description, chapter, category, or exact code.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200/90 dark:border-slate-700 shadow-xs tabular-nums">
              <Globe2 className="w-3.5 h-3.5 text-[#0057FF]" />
              {meta
                ? `${meta.totalCatalog.toLocaleString("en-US")} Codes · ${meta.chaptersCount} Chapters`
                : "Global HS 2022 Catalog"}
            </span>
          </div>
        </div>

        {/* Body */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runSearch({ page: 1 });
          }}
        >
          <div className="p-4 sm:p-5 space-y-3.5">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
              <div className="lg:col-span-6">
                <Label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1 block">
                  Product Description or HS Code
                </Label>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <Input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="e.g. Cotton t-shirt, 6109.10.00, laptop, medicine..."
                    className="h-9 pl-9 text-xs rounded-lg"
                  />
                </div>
              </div>

              <div className="lg:col-span-3">
                <Label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1 block">
                  Category / Section
                </Label>
                <Select
                  value={category}
                  onValueChange={(val) => {
                    setCategory(val);
                    setChapter("all");
                  }}
                >
                  <SelectTrigger className="h-9 text-xs rounded-lg">
                    <SelectValue placeholder="All Categories" />
                  </SelectTrigger>
                  <SelectContent className="max-h-72">
                    <SelectItem value="all">All Categories</SelectItem>
                    {(meta?.categories ?? []).map((cat) => (
                      <SelectItem key={cat} value={cat}>
                        {cat}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="lg:col-span-3">
                <Label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1 block">
                  Chapter (01–97)
                </Label>
                <Select value={chapter} onValueChange={setChapter}>
                  <SelectTrigger className="h-9 text-xs rounded-lg">
                    <SelectValue placeholder="All Chapters" />
                  </SelectTrigger>
                  <SelectContent className="max-h-72">
                    <SelectItem value="all">All Chapters</SelectItem>
                    {chapterOptions.map((ch) => (
                      <SelectItem key={ch.code} value={ch.code}>
                        Ch {ch.code} — {ch.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Quick Example Pills */}
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-1">
                Popular Searches:
              </span>
              {EXAMPLE_QUERIES.map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => {
                    setQuery(sample);
                    setChapter("all");
                    void runSearch({ q: sample, chapter: "all", page: 1 });
                  }}
                  className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-100 hover:bg-blue-50 hover:text-[#0057FF] text-slate-600 dark:bg-slate-800 dark:text-slate-300 transition-colors cursor-pointer"
                >
                  {sample}
                </button>
              ))}
            </div>
          </div>

          {/* Footer Bar */}
          <div className="rounded-b-2xl px-4 sm:px-5 py-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Enter a product name, 8-digit code, or choose a category, then click{" "}
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                Search HS Codes
              </span>{" "}
              to reveal tariff details.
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
                type="submit"
                disabled={loading}
                className="h-9 px-5 text-xs font-semibold rounded-lg bg-[#0057FF] hover:bg-[#0046D5] text-white shadow-xs cursor-pointer"
              >
                <Search className="w-3.5 h-3.5 mr-1.5" />
                {loading ? "Searching..." : "Search HS Codes"}
              </Button>
            </div>
          </div>
        </form>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/30 dark:border-rose-900 px-4 py-3 text-xs sm:text-sm text-rose-700 dark:text-rose-300 font-medium text-center">
          {error}
        </div>
      )}

      {/* ── GATED DETAILS (revealed only after clicking Search) ── */}
      {hasSearched && searchResult && (
        <div ref={resultsRef} className="space-y-4 scroll-mt-20">
          {/* 4-Card KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700 p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Matching Codes
              </p>
              <p className="text-2xl font-black text-slate-900 dark:text-white tabular-nums mt-1">
                {searchResult.total.toLocaleString("en-US")}
              </p>
              <p className="text-xs text-slate-500 mt-0.5 truncate">
                {searchResult.query ? `For "${searchResult.query}"` : searchResult.category}
              </p>
            </div>

            <div className="rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" /> Best Match
              </p>
              <p className="text-2xl font-black font-mono text-slate-900 dark:text-white tabular-nums mt-1">
                {searchResult.bestMatch?.code || searchResult.results[0]?.code || "—"}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 truncate mt-0.5">
                {searchResult.bestMatch?.category || searchResult.results[0]?.category || "No match"}
              </p>
            </div>

            <div className="rounded-xl bg-blue-50/80 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#0057FF] dark:text-sky-400 flex items-center gap-1">
                <BookOpen className="w-3.5 h-3.5" /> Chapters Covered
              </p>
              <p className="text-2xl font-black text-slate-900 dark:text-white tabular-nums mt-1">
                {searchResult.chaptersCovered}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 truncate mt-0.5">
                Page {searchResult.page} of {searchResult.totalPages}
              </p>
            </div>

            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700 p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                <Layers className="w-3.5 h-3.5 text-indigo-500" /> Active Catalog
              </p>
              <p className="text-2xl font-black text-slate-900 dark:text-white tabular-nums mt-1">
                {searchResult.totalCatalog.toLocaleString("en-US")}
              </p>
              <p className="text-xs text-slate-500 truncate mt-0.5">
                {searchResult.version}
              </p>
            </div>
          </div>

          {/* Best Match Spotlight */}
          {searchResult.bestMatch && (
            <div className="rounded-2xl border border-emerald-300 dark:border-emerald-700/70 bg-emerald-50/60 dark:bg-emerald-950/25 p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                    <Sparkles className="w-3.5 h-3.5" /> Recommended Match
                  </span>
                  <Badge variant="outline" className="bg-white/90 dark:bg-slate-900 text-[10px] font-semibold">
                    Section {searchResult.bestMatch.section} · {searchResult.bestMatch.category}
                  </Badge>
                  {searchResult.bestMatch.source === "custom" && (
                    <Badge className="bg-[#0057FF] text-white text-[10px]">Custom</Badge>
                  )}
                </div>
                <div className="flex flex-wrap items-baseline gap-2.5">
                  <span className="font-mono text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                    {searchResult.bestMatch.code}
                  </span>
                  <span className="text-xs font-mono text-slate-500">
                    ({searchResult.bestMatch.digits})
                  </span>
                </div>
                <p className="text-sm font-medium text-slate-800 dark:text-slate-100 leading-snug">
                  {searchResult.bestMatch.description}
                </p>
                {searchResult.bestMatch.headingTitle && (
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    <span className="font-semibold">Heading {searchResult.bestMatch.heading}:</span>{" "}
                    {searchResult.bestMatch.headingTitle}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setSelectedItem(searchResult.bestMatch)}
                  className="h-9 px-3.5 text-xs font-semibold rounded-lg bg-white dark:bg-slate-900 cursor-pointer"
                >
                  <Info className="w-3.5 h-3.5 mr-1.5" />
                  Full Breakdown
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => void handleCopy(searchResult.bestMatch!.code)}
                  className="h-9 px-4 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                >
                  {copiedCode === searchResult.bestMatch.code ? (
                    <>
                      <Check className="w-3.5 h-3.5 mr-1.5" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 mr-1.5" /> Copy Code
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}

          {/* Filter / Sort / Actions Toolbar */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700/80 p-3.5 space-y-3 shadow-xs">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    setChapter("all");
                    void runSearch({ chapter: "all", page: 1, scroll: false });
                  }}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border cursor-pointer transition-colors ${
                    chapter === "all"
                      ? "bg-[#0057FF] text-white border-[#0057FF]"
                      : "bg-slate-50 text-slate-600 border-slate-200 hover:border-blue-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700"
                  }`}
                >
                  All Chapters ({searchResult.total})
                </button>
                {searchResult.chapterFacets.slice(0, 6).map((f) => (
                  <button
                    key={f.value}
                    type="button"
                    title={f.label}
                    onClick={() => {
                      setChapter(f.value);
                      void runSearch({ chapter: f.value, page: 1, scroll: false });
                    }}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border cursor-pointer transition-colors ${
                      chapter === f.value
                        ? "bg-[#0057FF] text-white border-[#0057FF]"
                        : "bg-white text-slate-600 border-slate-200 hover:border-blue-300 dark:bg-slate-900 dark:text-slate-300 dark:border-slate-700"
                    }`}
                  >
                    Ch {f.value} ({f.count})
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Select
                  value={sortBy}
                  onValueChange={(v) => {
                    const next = v as SortKey;
                    setSortBy(next);
                    void runSearch({ sort: next, page: 1, scroll: false });
                  }}
                >
                  <SelectTrigger className="h-8 w-36 text-xs rounded-lg">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="relevance">Best Match</SelectItem>
                    <SelectItem value="code_asc">HS Code ↑</SelectItem>
                    <SelectItem value="code_desc">HS Code ↓</SelectItem>
                  </SelectContent>
                </Select>

                <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setViewMode("cards")}
                    className={`h-8 w-8 flex items-center justify-center cursor-pointer ${
                      viewMode === "cards"
                        ? "bg-[#0057FF] text-white"
                        : "bg-white dark:bg-slate-900 text-slate-500"
                    }`}
                    title="Cards view"
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("table")}
                    className={`h-8 w-8 flex items-center justify-center cursor-pointer ${
                      viewMode === "table"
                        ? "bg-[#0057FF] text-white"
                        : "bg-white dark:bg-slate-900 text-slate-500"
                    }`}
                    title="Table view"
                  >
                    <Table2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void handleCopySummary()}
                  disabled={searchResult.results.length === 0}
                  className="h-8 px-2.5 text-xs font-semibold rounded-lg gap-1 cursor-pointer"
                >
                  {copiedSummary ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  Copy
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleExportCsv}
                  disabled={searchResult.results.length === 0}
                  className="h-8 px-2.5 text-xs font-semibold rounded-lg gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  CSV
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => window.print()}
                  className="h-8 px-2.5 text-xs font-semibold rounded-lg gap-1 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print
                </Button>
              </div>
            </div>
          </div>

          {/* Results Body */}
          {searchResult.results.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700 py-14 px-4 text-center space-y-2">
              <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                No matching HS codes found
              </p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Try a simpler product keyword (e.g. &ldquo;cotton&rdquo;, &ldquo;shoe&rdquo;, &ldquo;coffee&rdquo;), a 4-digit heading (e.g. &ldquo;6109&rdquo;), or clear the category/chapter filter.
              </p>
            </div>
          ) : viewMode === "cards" ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {searchResult.results.map((item) => (
                <div
                  key={`${item.code}-${item.source}`}
                  className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700/80 p-4 flex flex-col justify-between gap-3 shadow-xs hover:border-[#0057FF]/50 transition-colors"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-lg font-mono text-sm font-black bg-blue-50 text-[#0057FF] border border-blue-200 dark:bg-blue-950/40 dark:text-sky-300 dark:border-blue-900">
                        {item.code}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        {item.source === "custom" && (
                          <Badge className="bg-[#0057FF] text-white text-[9px] px-1.5 py-0">
                            Custom
                          </Badge>
                        )}
                        <Badge variant="outline" className="text-[10px] font-mono">
                          Ch {item.chapter}
                        </Badge>
                      </div>
                    </div>

                    <p className="text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 leading-snug line-clamp-3">
                      {item.description}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {item.section ? `Sec ${item.section} · ` : ""}
                      {item.category}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => setSelectedItem(item)}
                      className="text-xs font-semibold text-[#0057FF] hover:underline cursor-pointer inline-flex items-center gap-1"
                    >
                      Details <ArrowRight className="w-3 h-3" />
                    </button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void handleCopy(item.code)}
                      className="h-7 px-2.5 text-[11px] font-semibold rounded-md gap-1 cursor-pointer"
                    >
                      {copiedCode === item.code ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-600" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" /> Copy
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200/80 dark:border-slate-700 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5 whitespace-nowrap">HS Code</th>
                      <th className="px-3 py-2.5 whitespace-nowrap">Ch / Heading</th>
                      <th className="px-3 py-2.5">Description</th>
                      <th className="px-3 py-2.5 whitespace-nowrap">Category</th>
                      <th className="px-4 py-2.5 text-right whitespace-nowrap">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {searchResult.results.map((item) => (
                      <tr
                        key={`${item.code}-${item.source}`}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                      >
                        <td className="px-4 py-2.5 whitespace-nowrap">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md font-mono text-xs font-bold bg-blue-50 text-[#0057FF] border border-blue-200 dark:bg-blue-950/40 dark:text-sky-300 dark:border-blue-900">
                            {item.code}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap font-mono text-xs text-slate-500">
                          Ch {item.chapter} · {item.heading}
                        </td>
                        <td className="px-3 py-2.5 text-slate-800 dark:text-slate-100">
                          {item.description}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap text-xs text-slate-600 dark:text-slate-300">
                          {item.category}
                        </td>
                        <td className="px-4 py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => setSelectedItem(item)}
                              className="h-7 px-2 text-xs font-semibold text-[#0057FF] cursor-pointer"
                            >
                              Details
                            </Button>
                            <button
                              type="button"
                              onClick={() => void handleCopy(item.code)}
                              title={`Copy ${item.code}`}
                              className="inline-flex items-center justify-center h-7 w-7 rounded-md border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-[#0057FF] hover:border-blue-300 cursor-pointer"
                            >
                              {copiedCode === item.code ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Pagination */}
          {searchResult.totalPages > 1 && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
              <p className="text-xs text-slate-500">
                Showing{" "}
                <span className="font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                  {((searchResult.page - 1) * searchResult.limit + 1).toLocaleString("en-US")}–
                  {Math.min(searchResult.page * searchResult.limit, searchResult.total).toLocaleString("en-US")}
                </span>{" "}
                of{" "}
                <span className="font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                  {searchResult.total.toLocaleString("en-US")}
                </span>{" "}
                matching HS codes
              </p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={loading || searchResult.page <= 1}
                  onClick={() => void runSearch({ page: searchResult.page - 1, scroll: false })}
                  className="h-8 px-3 text-xs font-semibold rounded-lg gap-1 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" /> Previous
                </Button>
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums px-1">
                  Page {searchResult.page} / {searchResult.totalPages}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={loading || searchResult.page >= searchResult.totalPages}
                  onClick={() => void runSearch({ page: searchResult.page + 1, scroll: false })}
                  className="h-8 px-3 text-xs font-semibold rounded-lg gap-1 cursor-pointer"
                >
                  Next <ChevronRight className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── TARIFF HIERARCHY DETAIL DIALOG ── */}
      <Dialog open={selectedItem !== null} onOpenChange={(o) => !o && setSelectedItem(null)}>
        <DialogContent className="sm:max-w-lg">
          {selectedItem && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2.5 flex-wrap">
                  <span className="font-mono text-2xl font-black text-[#0057FF]">
                    {selectedItem.code}
                  </span>
                  <Badge variant="outline" className="text-[11px]">
                    {selectedItem.source === "custom" ? "Organization Custom" : "WCO HS 2022"}
                  </Badge>
                </DialogTitle>
                <DialogDescription className="text-slate-700 dark:text-slate-200 text-sm font-medium pt-1">
                  {selectedItem.description}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-2.5 pt-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Classification Hierarchy
                </p>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {selectedItem.section && (
                    <div className="p-3 flex items-start gap-2.5">
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono font-bold text-[10px] shrink-0">
                        SEC {selectedItem.section}
                      </span>
                      <span className="text-slate-700 dark:text-slate-300 leading-snug">
                        {selectedItem.sectionFullName || selectedItem.sectionName}
                      </span>
                    </div>
                  )}
                  {selectedItem.chapter && (
                    <div className="p-3 flex items-start gap-2.5">
                      <span className="px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/40 text-[#0057FF] font-mono font-bold text-[10px] shrink-0">
                        CH {selectedItem.chapter}
                      </span>
                      <span className="text-slate-700 dark:text-slate-300 leading-snug">
                        {selectedItem.chapterTitle || selectedItem.category}
                      </span>
                    </div>
                  )}
                  {selectedItem.heading && (
                    <div className="p-3 flex items-start gap-2.5">
                      <span className="px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 font-mono font-bold text-[10px] shrink-0">
                        {selectedItem.heading}
                      </span>
                      <span className="text-slate-700 dark:text-slate-300 leading-snug">
                        {selectedItem.headingTitle || "4-digit Harmonized Heading"}
                      </span>
                    </div>
                  )}
                  <div className="p-3 flex items-start gap-2.5 bg-emerald-50/50 dark:bg-emerald-950/20">
                    <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white font-mono font-bold text-[10px] shrink-0">
                      {selectedItem.code}
                    </span>
                    <span className="font-semibold text-slate-900 dark:text-white leading-snug">
                      {selectedItem.description}
                    </span>
                  </div>
                </div>

                <p className="text-[11px] text-slate-500 leading-relaxed pt-1">
                  The first 6 digits are standardized worldwide by WCO HS 2022. Digits 7–8 default
                  to <span className="font-mono font-semibold">.00</span> — confirm country-specific
                  8-digit extensions (Pakistan PCT, EU CN8, US HTS) with your customs broker before
                  final declaration.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => void handleCopy(selectedItem.code)}
                    className="h-8 px-3 text-xs font-semibold rounded-lg bg-[#0057FF] hover:bg-[#0046D5] text-white cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5 mr-1.5" /> Copy {selectedItem.code}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      void handleCopy(selectedItem.digits, `Copied digits ${selectedItem.digits}`)
                    }
                    className="h-8 px-3 text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    Copy {selectedItem.digits}
                  </Button>
                </div>
                <Link
                  href="/tools/rate-calculator"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#0057FF] hover:underline"
                >
                  Compare Shipping Rates <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
