"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  ExternalLink,
  Globe,
  Mail,
  Pencil,
  Phone,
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

export default function SaasMarketplaceAdminPage() {
  const [view, setView] = useState<"inquiries" | "vendors">("inquiries");
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [inquiries, setInquiries] = useState<AdminInquiry[]>([]);
  const [vendors, setVendors] = useState<AdminVendor[]>([]);

  // Filters
  const [search, setSearch] = useState("");
  const [sourceFilter, setSourceFilter] = useState<"ALL" | "SAAS" | "GUEST">("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [busyKey, setBusyKey] = useState<string | null>(null);

  // Edit / Review Modal State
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

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/saas/marketplace", { cache: "no-store" });
      if (res.status === 401 || res.status === 403) {
        setForbidden(true);
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load marketplace data");
      setForbidden(false);
      setStats(data.stats);
      setInquiries(data.inquiries ?? []);
      setVendors(data.vendors ?? []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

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
      await loadData();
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
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to verify inquiry");
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteInquiry = async (inq: AdminInquiry) => {
    if (!window.confirm(`Delete inquiry ${inq.referenceCode} (${inq.customerEmail}) permanently?`)) {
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
      await loadData();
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
      await loadData();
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
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete vendor");
    } finally {
      setBusyKey(null);
    }
  };

  if (forbidden) {
    return (
      <div className="p-6">
        <Card className="max-w-lg mx-auto mt-10">
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <ShieldAlert className="h-10 w-10 text-destructive" />
            <h2 className="text-lg font-semibold">Access denied</h2>
            <p className="text-sm text-muted-foreground">
              Marketplace moderation is restricted to platform super administrators.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 bg-slate-50/50 dark:bg-zinc-950/20 min-h-screen">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Link
              href="/dashboard/saas/organizations"
              className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              SaaS Dashboard
            </Link>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight flex items-center gap-2.5">
            <Globe className="w-7 h-7 text-[#0057FF]" />
            Marketplace Moderation &amp; Customer Registry
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Distinguish PSS SaaS customers from standalone Marketplace guests, verify emails, and edit or delete inquiries and vendors.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href="/marketplace">
            <Button variant="outline" size="sm">
              <ExternalLink className="w-4 h-4 mr-1.5" />
              Open Marketplace
            </Button>
          </Link>
          <Button variant="outline" size="sm" onClick={loadData} disabled={loading}>
            <RefreshCw className={`w-4 h-4 mr-1.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Total Shipping Inquiries
            </p>
            <p className="text-2xl font-extrabold tabular-nums">
              {stats?.totalInquiries ?? 0}
            </p>
            <p className="text-xs text-muted-foreground">
              {stats?.saasInquiries ?? 0} SaaS · {stats?.guestInquiries ?? 0} Marketplace Guest
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Pending Email Verification
            </p>
            <p className="text-2xl font-extrabold tabular-nums text-amber-600">
              {(stats?.pendingVerificationInquiries ?? 0) +
                (stats?.pendingVerificationVendors ?? 0)}
            </p>
            <p className="text-xs text-muted-foreground">
              {stats?.pendingVerificationInquiries ?? 0} inquiries ·{" "}
              {stats?.pendingVerificationVendors ?? 0} vendors
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Registered Logistics Vendors
            </p>
            <p className="text-2xl font-extrabold tabular-nums">
              {stats?.totalVendors ?? 0}
            </p>
            <p className="text-xs text-muted-foreground">
              {stats?.saasVendors ?? 0} SaaS Org · {stats?.guestVendors ?? 0} Marketplace Guest
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Monetization Status
            </p>
            <p className="text-2xl font-extrabold text-emerald-600">0% Commission</p>
            <p className="text-xs text-muted-foreground">
              Free B2B/B2C introductions active
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Controls */}
      <Card>
        <CardContent className="p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant={view === "inquiries" ? "default" : "outline"}
              onClick={() => setView("inquiries")}
              className="cursor-pointer"
            >
              <Users className="w-4 h-4 mr-1.5" />
              Inquiries ({inquiries.length})
            </Button>
            <Button
              type="button"
              size="sm"
              variant={view === "vendors" ? "default" : "outline"}
              onClick={() => setView("vendors")}
              className="cursor-pointer"
            >
              <Building2 className="w-4 h-4 mr-1.5" />
              Logistics Vendors ({vendors.length})
            </Button>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 flex-1 md:max-w-2xl justify-end">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search email, name, RFQ code, company, or route..."
                className="pl-9 h-9"
              />
            </div>

            <Select
              value={sourceFilter}
              onValueChange={(v) => setSourceFilter(v as "ALL" | "SAAS" | "GUEST")}
            >
              <SelectTrigger className="w-full sm:w-44 h-9">
                <SelectValue placeholder="Customer source" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Account Types</SelectItem>
                <SelectItem value="SAAS">PSS SaaS Members</SelectItem>
                <SelectItem value="GUEST">Marketplace Guests</SelectItem>
              </SelectContent>
            </Select>

            {view === "inquiries" && (
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-full sm:w-44 h-9">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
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

      {/* Table Content */}
      {view === "inquiries" ? (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              Marketplace Shipping Inquiries ({filteredInquiries.length})
            </CardTitle>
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
                  <TableHead>Bids</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredInquiries.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                      No matching marketplace inquiries found.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredInquiries.map((inq) => (
                    <TableRow key={inq.id}>
                      <TableCell className="align-top whitespace-nowrap">
                        <div className="font-bold text-xs text-[#0057FF]">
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
                          <Badge variant={inq.emailVerified ? "default" : "secondary"} className="text-[10px]">
                            {inq.status}
                          </Badge>
                        </div>
                        <div className="text-[11px]">
                          {inq.emailVerified ? (
                            <span className="text-emerald-600 font-medium inline-flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3" />
                              Email Verified
                            </span>
                          ) : (
                            <span className="text-amber-600 font-medium">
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
                              className="h-7 px-2 text-xs text-emerald-700 border-emerald-200 cursor-pointer"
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
        </Card>
      ) : (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              Marketplace Logistics Providers ({filteredVendors.length})
            </CardTitle>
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
                {filteredVendors.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                      No matching logistics vendors found.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredVendors.map((v) => (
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
                          <Badge variant={v.isActive ? "default" : "destructive"} className="text-[10px]">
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
        </Card>
      )}

      {/* Review & Edit Inquiry Modal */}
      <Dialog
        open={Boolean(editingInquiry)}
        onOpenChange={(open) => {
          if (!open) setEditingInquiry(null);
        }}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Review &amp; Edit Inquiry {editingInquiry?.referenceCode}
            </DialogTitle>
            <DialogDescription>
              Source:{" "}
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
                <div className="rounded-lg border p-3 space-y-2 bg-slate-50 dark:bg-zinc-900/50">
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
