"use client";

import { useMemo, useState } from "react";
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Columns3,
  Copy,
  Eye,
  Send,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  getCustomerSegmentLabel,
  getListingDayInfo,
  getServiceModeLabel,
  type PublicInquiry,
} from "@/lib/marketplace/types";

type ColumnKey =
  | "reference"
  | "customer"
  | "route"
  | "mode"
  | "cargo"
  | "quotes"
  | "visibility"
  | "status";

const ALL_COLUMNS: { key: ColumnKey; label: string }[] = [
  { key: "reference", label: "RFQ ID & Date" },
  { key: "customer", label: "Customer & Segment" },
  { key: "route", label: "Origin → Destination" },
  { key: "mode", label: "Mode & Incoterm" },
  { key: "cargo", label: "Weight / Chargeable / CBM" },
  { key: "quotes", label: "Quotes" },
  { key: "visibility", label: "Visibility & Expiry" },
  { key: "status", label: "Status" },
];

export default function MarketplaceRfqTable({
  inquiries,
  onSelectInquiry,
  onDuplicateInquiry,
  onUpdateStatus,
}: {
  inquiries: PublicInquiry[];
  onSelectInquiry: (inquiry: PublicInquiry) => void;
  onDuplicateInquiry: (inquiry: PublicInquiry) => void;
  onUpdateStatus: (inquiryId: number, status: "OPEN" | "CANCELLED") => void;
}) {
  const [sortBy, setSortBy] = useState<"createdAt" | "weightKg" | "quotes">("createdAt");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [colMenuOpen, setColMenuOpen] = useState(false);
  const [visibleCols, setVisibleCols] = useState<Record<ColumnKey, boolean>>({
    reference: true,
    customer: true,
    route: true,
    mode: true,
    cargo: true,
    quotes: true,
    visibility: true,
    status: true,
  });

  const sorted = useMemo(() => {
    const list = [...inquiries];
    list.sort((a, b) => {
      let diff = 0;
      if (sortBy === "createdAt") {
        diff = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      } else if (sortBy === "weightKg") {
        diff = (a.chargeableWeightKg ?? a.weightKg) - (b.chargeableWeightKg ?? b.weightKg);
      } else {
        diff = a.quotes.length - b.quotes.length;
      }
      return sortDir === "asc" ? diff : -diff;
    });
    return list;
  }, [inquiries, sortBy, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return sorted.slice(start, start + pageSize);
  }, [sorted, safePage, pageSize]);

  const toggleSort = (field: "createdAt" | "weightKg" | "quotes") => {
    if (sortBy === field) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(field);
      setSortDir("desc");
    }
  };

  return (
    <div className="rounded-2xl border border-blue-200/70 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-2xs overflow-hidden">
      <div className="px-4 py-3 border-b border-blue-100 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2 bg-[#F8FBFF] dark:bg-zinc-950/60">
        <div className="text-xs font-bold text-[#0B1F3A] dark:text-white">
          Enterprise RFQ Ledger ({sorted.length} records)
        </div>
        <div className="relative">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setColMenuOpen((o) => !o)}
            className="h-8 rounded-lg text-xs font-semibold cursor-pointer"
          >
            <Columns3 className="w-3.5 h-3.5 mr-1.5" />
            Columns
          </Button>
          {colMenuOpen && (
            <div className="absolute right-0 mt-1.5 w-52 rounded-xl border border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-lg p-2.5 z-30 space-y-1.5">
              {ALL_COLUMNS.map((col) => (
                <label
                  key={col.key}
                  className="flex items-center gap-2 text-xs font-medium text-[#0B1F3A] dark:text-slate-200 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={visibleCols[col.key]}
                    onChange={() =>
                      setVisibleCols((prev) => ({ ...prev, [col.key]: !prev[col.key] }))
                    }
                    className="rounded border-blue-300 text-[#0057FF]"
                  />
                  {col.label}
                </label>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 dark:bg-zinc-950 border-b border-blue-100 dark:border-zinc-800 text-slate-600 dark:text-slate-300">
            <tr>
              {visibleCols.reference && (
                <th className="py-2.5 px-3 font-bold whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort("createdAt")}
                    className="inline-flex items-center gap-1 cursor-pointer hover:text-[#0057FF]"
                  >
                    RFQ ID <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
              )}
              {visibleCols.customer && <th className="py-2.5 px-3 font-bold">Customer</th>}
              {visibleCols.route && <th className="py-2.5 px-3 font-bold">Route</th>}
              {visibleCols.mode && <th className="py-2.5 px-3 font-bold">Mode &amp; Term</th>}
              {visibleCols.cargo && (
                <th className="py-2.5 px-3 font-bold whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort("weightKg")}
                    className="inline-flex items-center gap-1 cursor-pointer hover:text-[#0057FF]"
                  >
                    Weight / CBM <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
              )}
              {visibleCols.quotes && (
                <th className="py-2.5 px-3 font-bold whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort("quotes")}
                    className="inline-flex items-center gap-1 cursor-pointer hover:text-[#0057FF]"
                  >
                    Quotes <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
              )}
              {visibleCols.visibility && <th className="py-2.5 px-3 font-bold">Visibility</th>}
              {visibleCols.status && <th className="py-2.5 px-3 font-bold">Status</th>}
              <th className="py-2.5 px-3 font-bold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-blue-100/70 dark:divide-zinc-800">
            {paged.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-10 text-center text-slate-400">
                  No RFQs match the selected filters.
                </td>
              </tr>
            ) : (
              paged.map((inq) => (
                <tr
                  key={inq.id}
                  className="hover:bg-[#F5F9FF]/70 dark:hover:bg-zinc-800/40 transition-colors"
                >
                  {visibleCols.reference && (
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onSelectInquiry(inq)}
                          className="font-mono font-bold text-[#0057FF] dark:text-sky-400 hover:underline cursor-pointer"
                        >
                          {inq.referenceCode}
                        </button>
                        {Math.max(inq.viewCount ?? 0, inq.quotes.length) === 0 ? (
                          <span className="rounded bg-emerald-500 text-white px-1.5 py-0.5 text-[9px] font-extrabold uppercase">
                            NEW
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-0.5 rounded bg-slate-100 dark:bg-zinc-800 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                            <Eye className="w-2.5 h-2.5 text-[#0057FF]" />
                            {Math.max(inq.viewCount ?? 0, inq.quotes.length)}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500">
                        {getListingDayInfo(inq.createdAt).label}
                      </p>
                    </td>
                  )}
                  {visibleCols.customer && (
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <p className="font-semibold text-[#0B1F3A] dark:text-white">
                        {inq.companyName || inq.customerName}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {inq.customerType} · {getCustomerSegmentLabel(inq.customerSegment)}
                      </p>
                    </td>
                  )}
                  {visibleCols.route && (
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <p className="font-semibold text-[#0B1F3A] dark:text-slate-200">
                        {inq.originCity}, {inq.originCountry} → {inq.destinationCity},{" "}
                        {inq.destinationCountry}
                      </p>
                      {(inq.originPostalCode || inq.destinationPostalCode) && (
                        <p className="text-[11px] text-slate-500">
                          {inq.originPostalCode || "—"} → {inq.destinationPostalCode || "—"}
                        </p>
                      )}
                    </td>
                  )}
                  {visibleCols.mode && (
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <p className="font-medium text-[#0B1F3A] dark:text-slate-200">
                        {getServiceModeLabel(inq.serviceMode)}
                      </p>
                      <p className="text-[11px] text-slate-500">{inq.incoterm}</p>
                    </td>
                  )}
                  {visibleCols.cargo && (
                    <td className="py-2.5 px-3 whitespace-nowrap tabular-nums">
                      <p className="font-semibold">
                        {inq.chargeableWeightKg ?? inq.weightKg} kg
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {inq.pieces} pcs{inq.volumeCbm ? ` · ${inq.volumeCbm} CBM` : ""}
                      </p>
                    </td>
                  )}
                  {visibleCols.quotes && (
                    <td className="py-2.5 px-3 whitespace-nowrap font-bold text-[#0057FF] dark:text-sky-400 tabular-nums">
                      {inq.quotes.length}
                    </td>
                  )}
                  {visibleCols.visibility && (
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className="rounded-md bg-slate-100 dark:bg-zinc-800 px-2 py-0.5 text-[10px] font-bold">
                        {inq.visibility}
                      </span>
                      {inq.expiresAt && (
                        <p className="text-[11px] text-slate-500 mt-0.5">Exp: {inq.expiresAt}</p>
                      )}
                    </td>
                  )}
                  {visibleCols.status && (
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className="rounded-full bg-blue-50 dark:bg-zinc-800 px-2.5 py-0.5 text-[11px] font-bold text-[#0B1F3A] dark:text-slate-200">
                        {inq.status}
                      </span>
                    </td>
                  )}
                  <td className="py-2.5 px-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => onSelectInquiry(inq)}
                        title="Open RFQ details"
                        className="h-7 px-2 text-[11px] cursor-pointer"
                      >
                        <Eye className="w-3 h-3 mr-1" />
                        View
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => onDuplicateInquiry(inq)}
                        title="Duplicate RFQ"
                        className="h-7 px-2 text-[11px] cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                      </Button>
                      {inq.canManage && inq.status === "DRAFT" && (
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => onUpdateStatus(inq.id, "OPEN")}
                          className="h-7 px-2 text-[11px] bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                        >
                          <Send className="w-3 h-3 mr-1" />
                          Publish
                        </Button>
                      )}
                      {inq.canManage && (inq.status === "OPEN" || inq.status === "DRAFT") && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => onUpdateStatus(inq.id, "CANCELLED")}
                          title="Cancel RFQ"
                          className="h-7 px-2 text-[11px] text-rose-600 border-rose-200 hover:bg-rose-50 cursor-pointer"
                        >
                          <XCircle className="w-3 h-3" />
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {sorted.length > 0 && (
        <div className="px-4 py-3 border-t border-blue-100 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <span>
            Showing {(safePage - 1) * pageSize + 1} to{" "}
            {Math.min(safePage * pageSize, sorted.length)} of {sorted.length} inquiries
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <span>Rows per page</span>
              <Select
                value={String(pageSize)}
                onValueChange={(val) => {
                  setPageSize(Number(val));
                  setPage(1);
                }}
              >
                <SelectTrigger className="h-8 w-[68px] rounded-lg border-0 shadow-none bg-white dark:bg-zinc-900 text-xs font-medium text-[#0B1F3A] dark:text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-white dark:bg-zinc-900 border-blue-200 dark:border-zinc-700">
                  {[10, 20, 50, 100].map((s) => (
                    <SelectItem key={s} value={String(s)}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <span className="font-semibold text-[#0B1F3A] dark:text-white tabular-nums">
              Page {safePage} of {totalPages}
            </span>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                size="icon"
                variant="ghost"
                disabled={safePage <= 1}
                onClick={() => setPage(1)}
                aria-label="First page"
                className="h-8 w-8 rounded-lg bg-white/80 dark:bg-zinc-900 hover:bg-blue-50 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <ChevronsLeft className="w-3.5 h-3.5" />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                aria-label="Previous page"
                className="h-8 w-8 rounded-lg bg-white/80 dark:bg-zinc-900 hover:bg-blue-50 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                aria-label="Next page"
                className="h-8 w-8 rounded-lg bg-white/80 dark:bg-zinc-900 hover:bg-blue-50 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                disabled={safePage >= totalPages}
                onClick={() => setPage(totalPages)}
                aria-label="Last page"
                className="h-8 w-8 rounded-lg bg-white/80 dark:bg-zinc-900 hover:bg-blue-50 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <ChevronsRight className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
