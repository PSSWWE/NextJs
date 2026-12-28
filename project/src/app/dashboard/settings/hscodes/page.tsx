"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, CheckCircle2, Database, Download, Edit3, Globe2, Plus, Trash2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { DataTable, FilterBar, FormDialog, PageHeader, type DataTableColumn } from "@/components/dashboard";
import { Field, SelectField } from "@/components/dashboard/settings";
import { useApiMutation, useApiQuery, useTableState } from "@/hooks";

interface HsCodeItem { id: number; code: string; description: string; category?: string | null; active: boolean }
interface GlobalSyncStatus {
  version: string;
  totalGlobal: number;
  sectionsCount: number;
  chaptersCount: number;
  existingCount: number;
  syncedGlobal: number;
  missingCount: number;
}

const DEFAULT_CATEGORIES = [
  "Live Animals & Animal Products",
  "Vegetable & Food Products",
  "Fats, Oils & Waxes",
  "Food & Beverage",
  "Mineral Products",
  "Chemicals & Pharmaceuticals",
  "Plastics & Rubber",
  "Leather & Travel Goods",
  "Wood, Cork & Straw",
  "Paper & Printed Material",
  "Textiles & Apparel",
  "Footwear & Headgear",
  "Stone, Ceramic & Glass",
  "Pearls, Stones & Jewelry",
  "Base Metals & Hardware",
  "Machinery & Electronics",
  "Vehicles & Transport",
  "Precision, Medical & Optics",
  "Arms & Ammunition",
  "Furniture & Misc Goods",
  "Art, Collectibles & Antiques",
  "Pharmaceuticals",
  "Cosmetics",
  "Packaging",
  "Apparel",
  "General",
];
const EMPTY_FORM = { code: "", description: "", category: "General", active: true };

export default function HsCodesPage() {
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [bulkBusy, setBulkBusy] = useState(false);
  const [importingGlobal, setImportingGlobal] = useState(false);
  const [syncStatus, setSyncStatus] = useState<GlobalSyncStatus | null>(null);
  const [openModal, setOpenModal] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const table = useTableState<string, number>({ initialPageSize: 25, debounceMs: 150 });
  const { data: hscodes = [], loading, refetch } = useApiQuery<HsCodeItem[]>("/api/settings/hscodes", undefined, {
    staleTimeMs: 30_000,
    select: (d) => (Array.isArray(d) ? d : []),
    toastError: "Failed to load HS codes",
  });
  const { mutate: requestHs, loading: saving } = useApiMutation<Record<string, unknown>>("/api/settings/hscodes", {
    toastError: true,
  });

  const loadSyncStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/settings/hscodes/import-global", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as GlobalSyncStatus & { success?: boolean };
      if (json.success) setSyncStatus(json);
    } catch {
      /* non-fatal */
    }
  }, []);

  useEffect(() => {
    void loadSyncStatus();
  }, [loadSyncStatus]);

  const handleImportGlobal = async () => {
    setImportingGlobal(true);
    try {
      const res = await fetch("/api/settings/hscodes/import-global", { method: "POST" });
      const json = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        error?: string;
        inserted?: number;
        upgraded?: number;
        alreadyPresent?: number;
        totalGlobal?: number;
        version?: string;
      };
      if (!res.ok || !json.success) {
        toast.error(json.error || "Failed to import global HS codes");
        return;
      }
      const inserted = Number(json.inserted ?? 0);
      const upgraded = Number(json.upgraded ?? 0);
      toast.success(
        inserted > 0 || upgraded > 0
          ? `Imported ${inserted.toLocaleString("en-US")} new${upgraded > 0 ? ` and upgraded ${upgraded.toLocaleString("en-US")} to 8-digit` : ""} ${json.version || "HS 2022"} codes!`
          : `All ${(json.totalGlobal ?? 0).toLocaleString("en-US")} global 8-digit HS codes are already loaded.`
      );
      await Promise.all([refetch(), loadSyncStatus()]);
    } catch {
      toast.error("Network error while importing global HS codes");
    } finally {
      setImportingGlobal(false);
    }
  };

  const categories = useMemo(() => {
    const set = new Set(DEFAULT_CATEGORIES);
    hscodes.forEach((h) => h.category && set.add(h.category));
    return Array.from(set);
  }, [hscodes]);

  const filteredCodes = useMemo(() => {
    const q = table.debouncedSearch.toLowerCase();
    return hscodes.filter((h) => {
      if (q && !h.code.toLowerCase().includes(q) && !h.description.toLowerCase().includes(q) && !(h.category || "").toLowerCase().includes(q)) return false;
      if (categoryFilter !== "all" && (h.category || "General") !== categoryFilter) return false;
      if (statusFilter === "active" && !h.active) return false;
      if (statusFilter === "inactive" && h.active) return false;
      return true;
    });
  }, [hscodes, table.debouncedSearch, categoryFilter, statusFilter]);

  const totalPages = table.getTotalPages(filteredCodes.length);
  const safePage = Math.min(table.page, totalPages);
  const paginated = useMemo(
    () => (table.pageSize === "all" ? filteredCodes : filteredCodes.slice((safePage - 1) * table.pageSize, safePage * table.pageSize)),
    [filteredCodes, safePage, table.pageSize]
  );

  const handleSave = async () => {
    if (!form.code.trim() || !form.description.trim()) return void toast.error("Please fill in HS Code and Description");
    const res = await requestHs(editingId ? { id: editingId, ...form } : form, { method: editingId ? "PUT" : "POST" });
    if (res) {
      toast.success(editingId ? "HS Code updated" : "HS Code created");
      setOpenModal(false);
      setEditingId(null);
      await refetch();
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm("Are you sure you want to delete this HS Code?")) return;
    const res = await requestHs(undefined, { url: `/api/settings/hscodes?id=${id}`, method: "DELETE" });
    if (res) {
      toast.success("HS Code deleted successfully");
      table.setSelectedIds((prev) => prev.filter((item) => item !== id));
      await refetch();
    }
  };

  const runBulk = async (action: "activate" | "deactivate" | "delete") => {
    if (table.selectedIds.length === 0) return;
    if (action === "delete" && !window.confirm(`Are you sure you want to delete ${table.selectedIds.length} selected HS code(s)?`)) return;
    setBulkBusy(true);
    try {
      if (action === "delete") {
        await Promise.all(table.selectedIds.map((id) => fetch(`/api/settings/hscodes?id=${id}`, { method: "DELETE" })));
        toast.success(`Deleted ${table.selectedIds.length} HS code${table.selectedIds.length === 1 ? "" : "s"}`);
      } else {
        const active = action === "activate";
        const rows = hscodes.filter((h) => table.selectedIds.includes(h.id));
        await Promise.all(
          rows.map((h) =>
            fetch("/api/settings/hscodes", {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ id: h.id, code: h.code, description: h.description, category: h.category || "General", active }),
            })
          )
        );
        toast.success(`${rows.length} HS code${rows.length === 1 ? "" : "s"} ${active ? "activated" : "deactivated"}`);
      }
      table.clearSelection();
      await refetch();
    } catch {
      toast.error("Failed to process selected HS codes");
    } finally {
      setBulkBusy(false);
    }
  };

  const columns: DataTableColumn<HsCodeItem>[] = [
    { id: "code", header: "HS Code", className: "font-mono font-bold whitespace-nowrap", cell: (h) => h.code },
    { id: "description", header: "Description", className: "text-muted-foreground min-w-[240px]", cell: (h) => h.description },
    { id: "category", header: "Category", className: "font-medium whitespace-nowrap", cell: (h) => h.category || "General" },
    {
      id: "active", header: "Active",
      cell: (h) => h.active ? (
        <span className="inline-flex items-center gap-1 text-green-600 font-bold text-xs bg-green-50 dark:bg-green-950/20 px-2 py-0.5 rounded border border-green-200/30"><Check className="w-3.5 h-3.5" />Yes</span>
      ) : <span className="text-gray-400">No</span>,
    },
  ];

  return (
    <div className="p-4 sm:p-6 lg:p-8 xl:p-10 w-full min-w-0 max-w-full overflow-x-hidden bg-gray-50 dark:bg-zinc-950 min-h-[calc(100vh-64px)]">
      <PageHeader showBackButton backHref="/dashboard/settings" title="HS Codes Configuration" description="Manage global WCO HS 2022 and custom HS codes for international shipments and customs clearance." />

      <div className="mb-4 rounded-xl border border-slate-200/90 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-[#0057FF]/10 text-[#0057FF] flex items-center justify-center shrink-0">
            <Globe2 className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white flex flex-wrap items-center gap-2">
              <span>Global WCO {syncStatus?.version || "HS 2022"} Catalog</span>
              {syncStatus && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-50 text-sky-700 border border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-900 tabular-nums">
                  <Database className="w-3 h-3" />
                  {syncStatus.syncedGlobal.toLocaleString("en-US")} / {syncStatus.totalGlobal.toLocaleString("en-US")} synced
                </span>
              )}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {syncStatus
                ? syncStatus.missingCount > 0
                  ? `${syncStatus.missingCount.toLocaleString("en-US")} global 8-digit codes across ${syncStatus.chaptersCount} chapters are ready to import without overwriting custom codes.`
                  : `Complete 8-digit catalog synced across ${syncStatus.sectionsCount} sections and ${syncStatus.chaptersCount} chapters (${syncStatus.existingCount.toLocaleString("en-US")} total records).`
                : "One-click import of all official global 8-digit HS codes (Chapters 01–97) into this organization."}
            </p>
          </div>
        </div>
        <Button
          type="button"
          variant={syncStatus && syncStatus.missingCount === 0 ? "outline" : "default"}
          disabled={importingGlobal}
          onClick={() => void handleImportGlobal()}
          className={`h-9 px-4 text-xs font-semibold rounded-lg shrink-0 gap-1.5 cursor-pointer ${
            syncStatus && syncStatus.missingCount === 0
              ? ""
              : "bg-[#0057FF] hover:bg-[#0046D5] text-white"
          }`}
        >
          <Download className="w-3.5 h-3.5" />
          {importingGlobal
            ? "Importing Global Codes..."
            : syncStatus && syncStatus.missingCount === 0
              ? "Re-sync Global HS Codes"
              : "Import Global HS Codes"}
        </Button>
      </div>

      <FilterBar
        search={table.searchTerm}
        onSearchChange={(v) => { table.setSearchTerm(v); table.clearSelection(); }}
        searchPlaceholder="Search HS codes or descriptions..."
        filters={[
          {
            id: "category", value: categoryFilter, placeholder: "All Categories", className: "w-[170px]",
            onChange: (v) => { setCategoryFilter(v); table.setPage(1); table.clearSelection(); },
            options: [{ value: "all", label: "All Categories" }, ...categories.map((c) => ({ value: c, label: c }))],
          },
          {
            id: "status", value: statusFilter, placeholder: "All Status", className: "w-[145px]",
            onChange: (v) => { setStatusFilter(v); table.setPage(1); table.clearSelection(); },
            options: [{ value: "all", label: "All Status" }, { value: "active", label: "Active Only" }, { value: "inactive", label: "Inactive Only" }],
          },
        ]}
        primaryAction={
          <Button type="button" onClick={() => { setEditingId(null); setForm(EMPTY_FORM); setOpenModal(true); }} className="h-9 bg-[#4F46E5] hover:bg-[#4338CA] text-white gap-1.5 text-xs font-semibold px-4">
            <Plus className="w-4 h-4" />Add HS Code
          </Button>
        }
      />

      <DataTable
        data={paginated}
        columns={columns}
        getRowId={(h) => h.id}
        loading={loading}
        selectable
        selectedIds={table.selectedIds}
        onToggleSelect={table.toggleSelect}
        onToggleSelectAll={table.toggleSelectAll}
        onClearSelection={table.clearSelection}
        emptyTitle="No HS codes match your filters."
        bulkActions={
          <>
            <Button size="sm" variant="secondary" disabled={bulkBusy} onClick={() => void runBulk("activate")} className="h-7 text-xs"><CheckCircle2 className="w-3.5 h-3.5 mr-1 text-emerald-600" />Activate</Button>
            <Button size="sm" variant="secondary" disabled={bulkBusy} onClick={() => void runBulk("deactivate")} className="h-7 text-xs"><XCircle className="w-3.5 h-3.5 mr-1 text-amber-600" />Deactivate</Button>
            <Button size="sm" variant="destructive" disabled={bulkBusy} onClick={() => void runBulk("delete")} className="h-7 text-xs"><Trash2 className="w-3.5 h-3.5 mr-1" />Delete</Button>
          </>
        }
        rowActions={[
          { label: "Edit", icon: <Edit3 className="w-3.5 h-3.5" />, onClick: (h) => { setEditingId(h.id); setForm({ code: h.code, description: h.description, category: h.category || "General", active: h.active }); setOpenModal(true); } },
          { label: "Delete", icon: <Trash2 className="w-3.5 h-3.5" />, variant: "destructive", onClick: (h) => void handleDelete(h.id) },
        ]}
        pagination={{ page: safePage, totalPages, total: filteredCodes.length, pageSize: table.pageSize, onPageChange: table.setPage, onPageSizeChange: table.setPageSize, entityName: "HS codes" }}
      />

      <FormDialog open={openModal} onOpenChange={(o) => !o && setOpenModal(false)} title={editingId ? "Edit HS Code" : "Add HS Code"} onSubmit={handleSave} submitting={saving} maxWidthClass="sm:max-w-md">
        <Field label="HS Code"><Input value={form.code} onChange={(e) => setForm((p) => ({ ...p, code: e.target.value }))} placeholder="e.g. 0901.21.00" /></Field>
        <Field label="Description"><Input value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} placeholder="e.g. Roasted coffee" /></Field>
        <SelectField label="Category" value={form.category} onValueChange={(category) => setForm((p) => ({ ...p, category }))} options={categories} />
        <div className="flex items-center justify-between pt-2">
          <Label className="text-xs">Active Status</Label>
          <Switch checked={form.active} onCheckedChange={(active) => setForm((p) => ({ ...p, active }))} />
        </div>
      </FormDialog>
    </div>
  );
}
