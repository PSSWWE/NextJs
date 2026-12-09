"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Mail,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type AdminQuoteSummary = {
  id: number;
  vendorName: string;
  vendorEmail: string;
  vendorAccountSource: string;
  price: number;
  currency: string;
  transitDaysMin: number;
  transitDaysMax: number;
  serviceIncluded: string;
  status: string;
};

type AdminInquiry = {
  id: number;
  referenceCode: string;
  accountSource: "SAAS" | "GUEST";
  saasUser: {
    id: number;
    name: string;
    email: string;
    organizationName: string | null;
    organizationStatus: string | null;
  } | null;
  customerType: string;
  customerName: string;
  companyName: string | null;
  customerEmail: string;
  customerPhone: string | null;
  serviceMode: string;
  cargoType: string;
  originCountry: string;
  originCity: string;
  destinationCountry: string;
  destinationCity: string;
  weightKg: number;
  volumeCbm: number | null;
  pieces: number;
  incoterm: string;
  targetDate: string | null;
  budgetMax: number | null;
  currency: string;
  notes: string;
  status: string;
  emailVerified: boolean;
  quoteCount: number;
  messageCount: number;
  createdAt: string;
  quotes: AdminQuoteSummary[];
};

type AdminVendor = {
  id: number;
  accountSource: "SAAS" | "GUEST";
  organizationId: number | null;
  saasOrganizationName: string | null;
  saasOrganizationStatus: string | null;
  companyName: string;
  providerType: string;
  country: string;
  city: string;
  contactEmail: string;
  contactPhone: string | null;
  website: string | null;
  description: string;
  verified: boolean;
  emailVerified: boolean;
  isActive: boolean;
  rating: number;
  completedShipments: number;
  quoteCount: number;
  createdAt: string;
};

type AdminStats = {
  totalInquiries: number;
  saasInquiries: number;
  guestInquiries: number;
  pendingVerificationInquiries: number;
  totalVendors: number;
  saasVendors: number;
  guestVendors: number;
  pendingVerificationVendors: number;
};

export default function MarketplaceAdminPanel({
  onMutated,
  onAddInquiry,
  onAddVendor,
}: {
  onMutated?: () => Promise<void> | void;
  onAddInquiry?: () => void;
  onAddVendor?: () => void;
}) {
  const [view, setView] = useState<"inquiries" | "vendors">("inquiries");
  const [inqPage, setInqPage] = useState(1);
  const [inqPageSize, setInqPageSize] = useState(10);
  const [vendorPage, setVendorPage] = useState(1);
  const [vendorPageSize, setVendorPageSize] = useState(10);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [inquiries, setInquiries] = useState<AdminInquiry[]>([]);
  const [vendors, setVendors] = useState<AdminVendor[]>([]);

  const [search, setSearch] = useState("");
  const [sourceFilter, setSourceFilter] = useState<"ALL" | "SAAS" | "GUEST">("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const [editingInquiry, setEditingInquiry] = useState<AdminInquiry | null>(null);
  const [editCustomerName, setEditCustomerName] = useState("");
  const [editCompanyName, setEditCompanyName] = useState("");
  const [editCustomerEmail, setEditCustomerEmail] = useState("");
  const [editCustomerPhone, setEditCustomerPhone] = useState("");
  const [editOriginCity, setEditOriginCity] = useState("");
  const [editDestCity, setEditDestCity] = useState("");
  const [editWeightKg, setEditWeightKg] = useState("");
  const [editBudgetMax, setEditBudgetMax] = useState("");
  const [editStatus, setEditStatus] = useState("OPEN");
  const [editEmailVerified, setEditEmailVerified] = useState(true);
  const [editNotes, setEditNotes] = useState("");
  const [botStatus, setBotStatus] = useState<{
    enabled: boolean;
    lastRun: string | null;
    totalCreated: number;
  } | null>(null);
  const [botBusy, setBotBusy] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/saas/marketplace", { cache: "no-store" });
      if (res.status === 401 || res.status === 403) {
        setForbidden(true);
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load marketplace admin data");
      setForbidden(false);
      setStats(data.stats);
      setInquiries(data.inquiries ?? []);
      setVendors(data.vendors ?? []);

      const autoRes = await fetch("/api/marketplace/automation", { cache: "no-store" });
      if (autoRes.ok) {
        const autoData = await autoRes.json();
        if (autoData.botStatus) setBotStatus(autoData.botStatus);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load admin data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    setInqPage(1);
    setVendorPage(1);
  }, [search, sourceFilter, statusFilter, view]);

  const filteredInquiries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inquiries.filter((inq) => {
      if (sourceFilter !== "ALL" && inq.accountSource !== sourceFilter) return false;
      if (statusFilter !== "ALL" && inq.status !== statusFilter) return false;
      if (!q) return true;
      return (
        inq.referenceCode.toLowerCase().includes(q) ||
        inq.customerName.toLowerCase().includes(q) ||
        inq.customerEmail.toLowerCase().includes(q) ||
        (inq.companyName ?? "").toLowerCase().includes(q) ||
        inq.originCity.toLowerCase().includes(q) ||
        inq.destinationCity.toLowerCase().includes(q) ||
        (inq.saasUser?.organizationName ?? "").toLowerCase().includes(q)
      );
    });
  }, [inquiries, search, sourceFilter, statusFilter]);

  const filteredVendors = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vendors.filter((v) => {
      if (sourceFilter !== "ALL" && v.accountSource !== sourceFilter) return false;
      if (!q) return true;
      return (
        v.companyName.toLowerCase().includes(q) ||
        v.contactEmail.toLowerCase().includes(q) ||
        v.country.toLowerCase().includes(q) ||
        v.city.toLowerCase().includes(q) ||
        (v.saasOrganizationName ?? "").toLowerCase().includes(q)
      );
    });
  }, [vendors, search, sourceFilter]);

  const openEditDialog = (inq: AdminInquiry) => {
    setEditingInquiry(inq);
    setEditCustomerName(inq.customerName);
    setEditCompanyName(inq.companyName ?? "");
    setEditCustomerEmail(inq.customerEmail);
    setEditCustomerPhone(inq.customerPhone ?? "");
    setEditOriginCity(inq.originCity);
    setEditDestCity(inq.destinationCity);
    setEditWeightKg(String(inq.weightKg));
    setEditBudgetMax(inq.budgetMax ? String(inq.budgetMax) : "");
    setEditStatus(inq.status);
    setEditEmailVerified(inq.emailVerified);
    setEditNotes(inq.notes);
  };

  const syncAfterMutation = async () => {
    await loadData();
    await onMutated?.();
  };

  const handleSaveInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingInquiry) return;
    setBusyKey(`edit-${editingInquiry.id}`);
    try {
      const res = await fetch(`/api/saas/marketplace/inquiries/${editingInquiry.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: editCustomerName,
          companyName: editCompanyName || null,
          customerEmail: editCustomerEmail,
          customerPhone: editCustomerPhone || null,
          originCity: editOriginCity,
          destinationCity: editDestCity,
          weightKg: Number(editWeightKg),
          budgetMax: editBudgetMax.trim() ? Number(editBudgetMax) : null,
          status: editStatus,
          emailVerified: editEmailVerified,
          notes: editNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed");
      toast.success(`Inquiry ${editingInquiry.referenceCode} updated`);
      setEditingInquiry(null);
      await syncAfterMutation();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update inquiry");
    } finally {
      setBusyKey(null);
    }
  };

  const handleQuickApproveInquiry = async (inq: AdminInquiry) => {
    setBusyKey(`approve-inq-${inq.id}`);
    try {
      const res = await fetch(`/api/saas/marketplace/inquiries/${inq.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          emailVerified: true,
          status: inq.status === "PENDING_VERIFICATION" ? "OPEN" : inq.status,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Approval failed");
      toast.success(`${inq.referenceCode} verified and published live`);
      await syncAfterMutation();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to verify inquiry");
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteInquiry = async (inq: AdminInquiry) => {
    if (
      !window.confirm(
        `Delete inquiry ${inq.referenceCode} (${inq.customerEmail}) permanently?`
      )
    ) {
      return;
    }
    setBusyKey(`del-inq-${inq.id}`);
    try {
      const res = await fetch(`/api/saas/marketplace/inquiries/${inq.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Delete failed");
      toast.success(`Inquiry ${inq.referenceCode} deleted`);
      await syncAfterMutation();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete inquiry");
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleVendorField = async (
    vendor: AdminVendor,
    field: "verified" | "isActive" | "emailVerified",
    value: boolean
  ) => {
    setBusyKey(`vend-${field}-${vendor.id}`);
    try {
      const res = await fetch(`/api/saas/marketplace/vendors/${vendor.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          [field]: value,
          ...(field === "emailVerified" && value ? { isActive: true } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed");
      toast.success(`Updated ${vendor.companyName}`);
      await syncAfterMutation();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update vendor");
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteVendor = async (vendor: AdminVendor) => {
    if (!window.confirm(`Delete logistics vendor "${vendor.companyName}" permanently?`)) {
      return;
    }
    setBusyKey(`del-vend-${vendor.id}`);
    try {
      const res = await fetch(`/api/saas/marketplace/vendors/${vendor.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Delete failed");
      toast.success(`${vendor.companyName} removed`);
      await syncAfterMutation();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete vendor");
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleBot = async () => {
    if (!botStatus) return;
    setBotBusy(true);
    try {
      const res = await fetch("/api/marketplace/automation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "toggle_bot", enabled: !botStatus.enabled }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to toggle bot");
      setBotStatus(data.botStatus);
      toast.success(data.botStatus.enabled ? "Marketplace Inquiry Bot resumed." : "Marketplace Inquiry Bot paused.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to update bot status");
    } finally {
      setBotBusy(false);
    }
  };

  const handleRunBotNow = async () => {
    setBotBusy(true);
    try {
      const res = await fetch("/api/marketplace/automation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "run_bot" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Bot run failed");
      if (data.botStatus) setBotStatus(data.botStatus);
      toast.success(
        `Bot added ${data.createdCount} inquiries (${data.pakistanCount} Pakistan, ${data.globalCount} Global).`
      );
      await syncAfterMutation();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Bot run failed");
    } finally {
      setBotBusy(false);
    }
  };

  if (forbidden) {
    return (
      <Card className="max-w-lg mx-auto border-blue-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900">
        <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
          <ShieldAlert className="h-10 w-10 text-destructive" />
          <h2 className="text-lg font-semibold">Super Admin Access Required</h2>
          <p className="text-sm text-muted-foreground">
            Only platform super administrators can view the Marketplace Admin Dashboard.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Admin Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-blue-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900">
          <CardContent className="p-4 space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Total Inquiries (All)
            </p>
            <p className="text-2xl font-extrabold tabular-nums">
              {stats?.totalInquiries ?? 0}
            </p>
            <p className="text-xs text-muted-foreground">
              {stats?.saasInquiries ?? 0} SaaS · {stats?.guestInquiries ?? 0} Marketplace Guest
            </p>
          </CardContent>
        </Card>

        <Card className="border-blue-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900">
          <CardContent className="p-4 space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Pending Verification
            </p>
            <p className="text-2xl font-extrabold tabular-nums text-amber-600 dark:text-amber-400">
              {(stats?.pendingVerificationInquiries ?? 0) +
                (stats?.pendingVerificationVendors ?? 0)}
            </p>
            <p className="text-xs text-muted-foreground">
              {stats?.pendingVerificationInquiries ?? 0} inquiries ·{" "}
              {stats?.pendingVerificationVendors ?? 0} vendors
            </p>
          </CardContent>
        </Card>

        <Card className="border-blue-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900">
          <CardContent className="p-4 space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Registered Vendors (All)
            </p>
            <p className="text-2xl font-extrabold tabular-nums">
              {stats?.totalVendors ?? 0}
            </p>
            <p className="text-xs text-muted-foreground">
              {stats?.saasVendors ?? 0} SaaS Org · {stats?.guestVendors ?? 0} Marketplace Guest
            </p>
          </CardContent>
        </Card>

        <Card className="border-blue-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900">
          <CardContent className="p-4 space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Platform Fee Policy
            </p>
            <p className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
              0% Commission
            </p>
            <p className="text-xs text-muted-foreground">
              Free introductions (payment hook ready)
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Inquiry Bot Control Card */}
      <Card className="border-blue-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900">
        <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-bold text-[#0B1F3A] dark:text-white">
                Automated Inquiry Bot (60% Pakistan / 40% Global)
              </p>
              <Badge
                variant={botStatus?.enabled ? "default" : "secondary"}
                className={
                  botStatus?.enabled
                    ? "bg-emerald-600 text-white"
                    : "bg-slate-200 text-slate-700 dark:bg-zinc-800 dark:text-slate-300"
                }
              >
                {botStatus?.enabled ? "Active (2-3 RFQs/day)" : "Paused"}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              Automatically posts 2–3 daily shipping inquiries (60% Pakistan, 40% International) using dummy contacts until you pause it.
              {botStatus ? ` Total bot RFQs: ${botStatus.totalCreated}` : ""}
              {botStatus?.lastRun ? ` · Last run: ${new Date(botStatus.lastRun).toLocaleString()}` : ""}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={botBusy || !botStatus}
              onClick={handleToggleBot}
              className="h-8 text-xs cursor-pointer"
            >
              {botStatus?.enabled ? "Pause Bot" : "Resume Bot"}
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={botBusy}
              onClick={handleRunBotNow}
              className="h-8 bg-[#0057FF] hover:bg-[#0046D5] text-white text-xs cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${botBusy ? "animate-spin" : ""}`} />
              Generate 2–3 RFQs Now
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Filters & View Switcher */}
      <Card className="border-blue-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900">
        <CardContent className="p-4 flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant={view === "inquiries" ? "default" : "outline"}
              onClick={() => setView("inquiries")}
              className="cursor-pointer"
            >
              <Users className="w-4 h-4 mr-1.5" />
              All Inquiries ({inquiries.length})
            </Button>
            <Button
              type="button"
              size="sm"
              variant={view === "vendors" ? "default" : "outline"}
              onClick={() => setView("vendors")}
              className="cursor-pointer"
            >
              <Building2 className="w-4 h-4 mr-1.5" />
              All Vendors ({vendors.length})
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={loadData}
              disabled={loading}
              className="cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 mr-1.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </Button>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 flex-1 lg:max-w-2xl justify-end">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search email, name, RFQ code, company, or route..."
                className="pl-9 h-9 bg-[#F8FBFF] dark:bg-zinc-950 border-blue-200 dark:border-zinc-700"
              />
            </div>

            <Select
              value={sourceFilter}
              onValueChange={(v) => setSourceFilter(v as "ALL" | "SAAS" | "GUEST")}
            >
              <SelectTrigger className="w-full sm:w-44 h-9 bg-[#F8FBFF] dark:bg-zinc-950 border-blue-200 dark:border-zinc-700">
                <SelectValue placeholder="Account source" />
              </SelectTrigger>
              <SelectContent className="bg-white dark:bg-zinc-900 border-blue-200 dark:border-zinc-700">
                <SelectItem value="ALL">All Account Types</SelectItem>
                <SelectItem value="SAAS">PSS SaaS Members</SelectItem>
                <SelectItem value="GUEST">Marketplace Guests</SelectItem>
              </SelectContent>
            </Select>

            {view === "inquiries" && (
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-full sm:w-44 h-9 bg-[#F8FBFF] dark:bg-zinc-950 border-blue-200 dark:border-zinc-700">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent className="bg-white dark:bg-zinc-900 border-blue-200 dark:border-zinc-700">
                  <SelectItem value="ALL">All Statuses</SelectItem>
                  <SelectItem value="PENDING_VERIFICATION">Pending Verification</SelectItem>
                  <SelectItem value="OPEN">Open</SelectItem>
                  <SelectItem value="QUOTED">Quoted</SelectItem>
                  <SelectItem value="AWARDED">Awarded</SelectItem>
                  <SelectItem value="CLOSED">Closed</SelectItem>
                </SelectContent>
              </Select>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Main Admin Registry Table */}
      {(() => {
        const renderPaginationBar = (
          totalItems: number,
          currentPage: number,
          pageSize: number,
          onPageChange: (next: number) => void,
          onPageSizeChange: (nextSize: number) => void,
          noun: string
        ) => {
          if (totalItems === 0) return null;
          const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
          const safePage = Math.min(currentPage, totalPages);
          const startIdx = (safePage - 1) * pageSize + 1;
          const endIdx = Math.min(safePage * pageSize, totalItems);

          return (
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-blue-100 dark:border-zinc-800 text-xs text-muted-foreground">
              <span>
                Showing {startIdx} to {endIdx} of {totalItems} {noun}
              </span>
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2">
                  <span>Rows per page</span>
                  <Select
                    value={String(pageSize)}
                    onValueChange={(val) => {
                      onPageSizeChange(Number(val));
                      onPageChange(1);
                    }}
                  >
                    <SelectTrigger className="h-8 w-[68px] rounded-lg border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs font-medium text-foreground">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-white dark:bg-zinc-900 border-blue-200 dark:border-zinc-700">
                      {[10, 20, 50, 100].map((size) => (
                        <SelectItem key={size} value={String(size)}>
                          {size}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <span className="font-medium text-foreground tabular-nums">
                  Page {safePage} of {totalPages}
                </span>
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    disabled={safePage <= 1}
                    onClick={() => onPageChange(1)}
                    aria-label="First page"
                    className="h-8 w-8 rounded-lg border-blue-200/80 dark:border-zinc-700 cursor-pointer"
                  >
                    <ChevronsLeft className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    disabled={safePage <= 1}
                    onClick={() => onPageChange(Math.max(1, safePage - 1))}
                    aria-label="Previous page"
                    className="h-8 w-8 rounded-lg border-blue-200/80 dark:border-zinc-700 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    disabled={safePage >= totalPages}
                    onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}
                    aria-label="Next page"
                    className="h-8 w-8 rounded-lg border-blue-200/80 dark:border-zinc-700 cursor-pointer"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    disabled={safePage >= totalPages}
                    onClick={() => onPageChange(totalPages)}
                    aria-label="Last page"
                    className="h-8 w-8 rounded-lg border-blue-200/80 dark:border-zinc-700 cursor-pointer"
                  >
                    <ChevronsRight className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            </div>
          );
        };

        if (view === "inquiries") {
          const inqTotalPages = Math.max(1, Math.ceil(filteredInquiries.length / inqPageSize));
          const safeInqPage = Math.min(inqPage, inqTotalPages);
          const inqStart = (safeInqPage - 1) * inqPageSize;
          const paginatedInquiries = filteredInquiries.slice(inqStart, inqStart + inqPageSize);

          return (
        <Card className="border-blue-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900">
          <CardHeader className="pb-3 flex flex-row flex-wrap items-center justify-between gap-3">
            <CardTitle className="text-base">
              All Marketplace Shipping Inquiries &amp; Customer Details ({filteredInquiries.length})
            </CardTitle>
            {onAddInquiry && (
              <Button
                type="button"
                size="sm"
                onClick={onAddInquiry}
                className="h-8 rounded-lg bg-[#0057FF] hover:bg-[#0046D5] text-white text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 mr-1.5" />
                Add New
              </Button>
            )}
          </CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>RFQ &amp; Date</TableHead>
                  <TableHead>Account Type</TableHead>
                  <TableHead>Customer &amp; Contact</TableHead>
                  <TableHead>Corridor &amp; Cargo</TableHead>
                  <TableHead>Verification &amp; Status</TableHead>
                  <TableHead>Bids / Chat</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedInquiries.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                      No matching marketplace inquiries found.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedInquiries.map((inq) => (
                    <TableRow key={inq.id}>
                      <TableCell className="align-top whitespace-nowrap">
                        <div className="font-bold text-xs text-[#0057FF] dark:text-sky-400">
                          {inq.referenceCode}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {inq.customerType} · {new Date(inq.createdAt).toLocaleDateString()}
                        </div>
                      </TableCell>

                      <TableCell className="align-top">
                        {inq.accountSource === "SAAS" ? (
                          <div className="space-y-1">
                            <Badge className="bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300 border-0 text-[10px]">
                              PSS SaaS Customer
                            </Badge>
                            {inq.saasUser && (
                              <div className="text-[11px] text-muted-foreground">
                                {inq.saasUser.organizationName || inq.saasUser.name}
                              </div>
                            )}
                          </div>
                        ) : (
                          <Badge className="bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-0 text-[10px]">
                            Marketplace Guest
                          </Badge>
                        )}
                      </TableCell>

                      <TableCell className="align-top">
                        <div className="font-semibold text-xs">
                          {inq.companyName || inq.customerName}
                        </div>
                        {inq.companyName && (
                          <div className="text-[11px] text-muted-foreground">
                            {inq.customerName}
                          </div>
                        )}
                        <div className="text-[11px] flex items-center gap-1 text-muted-foreground mt-0.5">
                          <Mail className="w-3 h-3" />
                          {inq.customerEmail}
                        </div>
                        {inq.customerPhone && (
                          <div className="text-[11px] flex items-center gap-1 text-muted-foreground">
                            <Phone className="w-3 h-3" />
                            {inq.customerPhone}
                          </div>
                        )}
                      </TableCell>

                      <TableCell className="align-top">
                        <div className="font-medium text-xs">
                          {inq.originCity}, {inq.originCountry} → {inq.destinationCity},{" "}
                          {inq.destinationCountry}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {inq.weightKg} kg · {inq.pieces} pcs · {inq.cargoType}
                        </div>
                      </TableCell>

                      <TableCell className="align-top space-y-1">
                        <div>
                          <Badge
                            variant={inq.emailVerified ? "default" : "secondary"}
                            className="text-[10px]"
                          >
                            {inq.status}
                          </Badge>
                        </div>
                        <div className="text-[11px]">
                          {inq.emailVerified ? (
                            <span className="text-emerald-600 dark:text-emerald-400 font-medium inline-flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3" />
                              Email Verified
                            </span>
                          ) : (
                            <span className="text-amber-600 dark:text-amber-400 font-medium">
                              Awaiting Email OTP
                            </span>
                          )}
                        </div>
                      </TableCell>

                      <TableCell className="align-top text-xs font-semibold tabular-nums">
                        {inq.quoteCount} quotes
                        <div className="text-[11px] font-normal text-muted-foreground">
                          {inq.messageCount} msgs
                        </div>
                      </TableCell>

                      <TableCell className="align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {!inq.emailVerified && (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busyKey === `approve-inq-${inq.id}`}
                              onClick={() => handleQuickApproveInquiry(inq)}
                              className="h-7 px-2 text-xs text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 cursor-pointer"
                              title="Verify & Publish Live"
                            >
                              <UserCheck className="w-3.5 h-3.5 mr-1" />
                              Verify
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openEditDialog(inq)}
                            className="h-7 px-2 text-xs cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5 mr-1" />
                            Review / Edit
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busyKey === `del-inq-${inq.id}`}
                            onClick={() => handleDeleteInquiry(inq)}
                            className="h-7 px-2 text-xs text-rose-600 border-rose-200 hover:bg-rose-50 dark:border-rose-900/60 dark:hover:bg-rose-950/30 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
          {renderPaginationBar(
            filteredInquiries.length,
            inqPage,
            inqPageSize,
            setInqPage,
            setInqPageSize,
            "inquiries"
          )}
        </Card>
        );
        }

        const vendorTotalPages = Math.max(1, Math.ceil(filteredVendors.length / vendorPageSize));
        const safeVendorPage = Math.min(vendorPage, vendorTotalPages);
        const vendorStart = (safeVendorPage - 1) * vendorPageSize;
        const paginatedVendors = filteredVendors.slice(vendorStart, vendorStart + vendorPageSize);

        return (
        <Card className="border-blue-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900">
          <CardHeader className="pb-3 flex flex-row flex-wrap items-center justify-between gap-3">
            <CardTitle className="text-base">
              All Logistics Vendors &amp; Account Sources ({filteredVendors.length})
            </CardTitle>
            {onAddVendor && (
              <Button
                type="button"
                size="sm"
                onClick={onAddVendor}
                className="h-8 rounded-lg bg-[#0057FF] hover:bg-[#0046D5] text-white text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 mr-1.5" />
                Add New
              </Button>
            )}
          </CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Company &amp; Hub</TableHead>
                  <TableHead>Account Type</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Status &amp; Trust</TableHead>
                  <TableHead>Activity</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedVendors.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                      No matching logistics vendors found.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedVendors.map((v) => (
                    <TableRow key={v.id}>
                      <TableCell className="align-top">
                        <div className="font-bold text-xs">{v.companyName}</div>
                        <div className="text-[11px] text-muted-foreground">
                          {v.providerType.replace(/_/g, " ")} · {v.city}, {v.country}
                        </div>
                      </TableCell>

                      <TableCell className="align-top">
                        {v.accountSource === "SAAS" ? (
                          <div className="space-y-1">
                            <Badge className="bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300 border-0 text-[10px]">
                              PSS SaaS Company
                            </Badge>
                            {v.saasOrganizationName && (
                              <div className="text-[11px] text-muted-foreground">
                                Org: {v.saasOrganizationName}
                              </div>
                            )}
                          </div>
                        ) : (
                          <Badge className="bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-0 text-[10px]">
                            Marketplace Guest
                          </Badge>
                        )}
                      </TableCell>

                      <TableCell className="align-top">
                        <div className="text-[11px] flex items-center gap-1">
                          <Mail className="w-3 h-3 text-muted-foreground" />
                          {v.contactEmail}
                        </div>
                        {v.contactPhone && (
                          <div className="text-[11px] flex items-center gap-1 text-muted-foreground">
                            <Phone className="w-3 h-3" />
                            {v.contactPhone}
                          </div>
                        )}
                      </TableCell>

                      <TableCell className="align-top space-y-1 text-[11px]">
                        <div className="flex flex-wrap gap-1">
                          <Badge
                            variant={v.isActive ? "default" : "destructive"}
                            className="text-[10px]"
                          >
                            {v.isActive ? "Active" : "Suspended / Pending"}
                          </Badge>
                          {v.verified && (
                            <Badge className="bg-emerald-100 text-emerald-800 border-0 text-[10px]">
                              Verified Badge
                            </Badge>
                          )}
                        </div>
                        <div className="text-muted-foreground">
                          {v.emailVerified ? "Email verified" : "Email unverified"}
                        </div>
                      </TableCell>

                      <TableCell className="align-top text-xs">
                        {v.quoteCount} bids · ★ {v.rating.toFixed(1)}
                      </TableCell>

                      <TableCell className="align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {!v.emailVerified && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                handleToggleVendorField(v, "emailVerified", true)
                              }
                              className="h-7 px-2 text-xs text-emerald-700 border-emerald-200 cursor-pointer"
                            >
                              Verify Email
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              handleToggleVendorField(v, "verified", !v.verified)
                            }
                            className="h-7 px-2 text-xs cursor-pointer"
                          >
                            <ShieldCheck className="w-3.5 h-3.5 mr-1" />
                            {v.verified ? "Unverify" : "Verify Badge"}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              handleToggleVendorField(v, "isActive", !v.isActive)
                            }
                            className="h-7 px-2 text-xs cursor-pointer"
                          >
                            {v.isActive ? "Suspend" : "Activate"}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleDeleteVendor(v)}
                            className="h-7 px-2 text-xs text-rose-600 border-rose-200 hover:bg-rose-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
          {renderPaginationBar(
            filteredVendors.length,
            vendorPage,
            vendorPageSize,
            setVendorPage,
            setVendorPageSize,
            "vendors"
          )}
        </Card>
        );
      })()}

      {/* Review & Edit Inquiry Modal */}
      <Dialog
        open={Boolean(editingInquiry)}
        onOpenChange={(open) => {
          if (!open) setEditingInquiry(null);
        }}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto bg-white dark:bg-zinc-900">
          <DialogHeader>
            <DialogTitle>
              Review &amp; Edit Inquiry {editingInquiry?.referenceCode}
            </DialogTitle>
            <DialogDescription>
              Account Source:{" "}
              {editingInquiry?.accountSource === "SAAS"
                ? `PSS SaaS Account (${editingInquiry.saasUser?.organizationName || editingInquiry.saasUser?.name || "Member"})`
                : "Marketplace Guest"}
            </DialogDescription>
          </DialogHeader>

          {editingInquiry && (
            <form onSubmit={handleSaveInquiry} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">Contact Name *</Label>
                  <Input
                    required
                    value={editCustomerName}
                    onChange={(e) => setEditCustomerName(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Company Name</Label>
                  <Input
                    value={editCompanyName}
                    onChange={(e) => setEditCompanyName(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Customer Email *</Label>
                  <Input
                    type="email"
                    required
                    value={editCustomerEmail}
                    onChange={(e) => setEditCustomerEmail(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Customer Phone</Label>
                  <Input
                    value={editCustomerPhone}
                    onChange={(e) => setEditCustomerPhone(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Origin City *</Label>
                  <Input
                    required
                    value={editOriginCity}
                    onChange={(e) => setEditOriginCity(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Destination City *</Label>
                  <Input
                    required
                    value={editDestCity}
                    onChange={(e) => setEditDestCity(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Weight (kg) *</Label>
                  <Input
                    type="number"
                    step="any"
                    min="0.1"
                    required
                    value={editWeightKg}
                    onChange={(e) => setEditWeightKg(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">
                    Target Budget ({editingInquiry.currency})
                  </Label>
                  <Input
                    type="number"
                    min="1"
                    value={editBudgetMax}
                    onChange={(e) => setEditBudgetMax(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Status</Label>
                  <Select value={editStatus} onValueChange={setEditStatus}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="PENDING_VERIFICATION">
                        PENDING_VERIFICATION
                      </SelectItem>
                      <SelectItem value="OPEN">OPEN</SelectItem>
                      <SelectItem value="QUOTED">QUOTED</SelectItem>
                      <SelectItem value="AWARDED">AWARDED</SelectItem>
                      <SelectItem value="CLOSED">CLOSED</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1 flex items-end pb-2">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editEmailVerified}
                      onChange={(e) => setEditEmailVerified(e.target.checked)}
                    />
                    Email Verified (Visible Publicly)
                  </label>
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-xs">Shipment Notes *</Label>
                <Textarea
                  required
                  rows={3}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                />
              </div>

              {editingInquiry.quotes.length > 0 && (
                <div className="rounded-lg border p-3 space-y-2 bg-slate-50 dark:bg-zinc-950/60">
                  <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                    Submitted Quotes ({editingInquiry.quotes.length})
                  </p>
                  <div className="space-y-1.5 text-xs">
                    {editingInquiry.quotes.map((q) => (
                      <div
                        key={q.id}
                        className="flex items-center justify-between gap-2 border-b last:border-b-0 pb-1 last:pb-0"
                      >
                        <div>
                          <span className="font-semibold">{q.vendorName}</span> (
                          {q.vendorAccountSource}) · {q.transitDaysMin}–{q.transitDaysMax}d
                        </div>
                        <div className="font-bold">
                          {q.currency} {q.price.toLocaleString()} [{q.status}]
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditingInquiry(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={Boolean(busyKey)}>
                  {busyKey ? "Saving..." : "Save Inquiry"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
