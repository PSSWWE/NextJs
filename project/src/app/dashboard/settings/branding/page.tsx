"use client";

import { useEffect, useMemo, useState, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowLeft,
  Building2,
  Check,
  CreditCard,
  FileText,
  Lock,
  Palette,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Trash2,
  Upload,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Field, SelectField } from "@/components/dashboard/settings";
import { PaymentInvoicePreview } from "@/components/settings/PaymentInvoicePreview";
import {
  DEFAULT_BRANDING,
  fetchBranding,
  readCachedBranding,
  saveBranding as persistBranding,
} from "@/lib/branding";
import {
  ACCENT_PRESETS,
  DEFAULT_PAYMENT_METHODS,
  getAccentPreset,
  getInvoiceTemplateMeta,
  INVOICE_TEMPLATES,
  PAYMENT_PROVIDER_PRESETS,
  validatePaymentMethod,
  type InvoiceTemplateId,
  type PaymentMethodConfig,
} from "@/lib/brandingUtils";

interface OrgData {
  id: number;
  name: string;
  slug: string;
  currency: string;
  logoUrl: string | null;
  website?: string | null;
}

interface BrandingForm {
  name: string;
  currency: string;
  logoUrl: string;
  website: string;
  accentColor: string;
  invoiceDisclaimer: string;
  supportEmail: string;
  supportPhone: string;
  supportAddress: string;
  invoiceTemplate: InvoiceTemplateId;
  invoicePrefix: string;
  invoiceTaxLabel: string;
  invoiceTaxRate: string;
  invoicePaymentTerms: string;
  invoiceFooterNote: string;
  invoiceShowLogo: boolean;
  invoiceShowQr: boolean;
  invoiceShowTax: boolean;
  invoiceShowBankDetails: boolean;
  invoiceShowSignature: boolean;
  invoiceShowWatermark: boolean;
  invoiceBankDetails: string;
  invoicePaymentMethods: PaymentMethodConfig[];
}

type PageTab = "identity" | "templates" | "payments" | "theme";

const CURRENCIES = ["PKR", "USD", "EUR", "GBP", "AED", "INR", "SAR"];
const MANAGE_ROLES = ["OWNER", "ADMIN"];

const EMPTY: BrandingForm = {
  name: "",
  currency: "PKR",
  logoUrl: "",
  website: "",
  ...DEFAULT_BRANDING,
};

function PillSwitch({
  checked,
  onChange,
  disabled,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-[#0057FF]/40 disabled:opacity-50 ${
        checked ? "bg-[#0057FF]" : "bg-slate-200 dark:bg-zinc-700"
      }`}
    >
      <span
        className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform duration-200 mt-0.5 ${
          checked ? "translate-x-[18px]" : "translate-x-0.5"
        }`}
      />
    </button>
  );
}

export default function BrandingSettingsPage() {
  const router = useRouter();
  const [org, setOrg] = useState<OrgData | null>(null);
  const [role, setRole] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [activeTab, setActiveTab] = useState<PageTab>("identity");
  const [form, setForm] = useState<BrandingForm>(EMPTY);
  const [savedForm, setSavedForm] = useState<BrandingForm>(EMPTY);

  // Payment method dialog state
  const [pmDialog, setPmDialog] = useState(false);
  const [editingPmId, setEditingPmId] = useState<string | null>(null);
  const [pmDraft, setPmDraft] = useState({
    provider: "Bank Transfer",
    label: "Bank Wire / IBAN",
    accountTitle: "",
    accountNumber: "",
    instructions: "",
    enabled: true,
  });

  const patch = (p: Partial<BrandingForm>) => setForm((prev) => ({ ...prev, ...p }));
  const commitBoth = (p: Partial<BrandingForm>) => {
    setForm((prev) => ({ ...prev, ...p }));
    setSavedForm((prev) => ({ ...prev, ...p }));
  };

  useEffect(() => {
    let cancelled = false;
    const applyBrand = (b: ReturnType<typeof readCachedBranding>) => {
      if (cancelled) return;
      commitBoth({
        accentColor: b.accentColor,
        invoiceDisclaimer: b.invoiceDisclaimer,
        supportEmail: b.supportEmail,
        supportPhone: b.supportPhone,
        supportAddress: b.supportAddress,
        invoiceTemplate:
          b.invoiceTemplate === "modern_gradient" || b.invoiceTemplate === "hybrid_executive"
            ? b.invoiceTemplate
            : "classic_barcode",
        invoicePrefix: b.invoicePrefix ?? "INV-",
        invoiceTaxLabel: b.invoiceTaxLabel ?? "GST / VAT",
        invoiceTaxRate: b.invoiceTaxRate ?? "0%",
        invoicePaymentTerms: b.invoicePaymentTerms ?? DEFAULT_BRANDING.invoicePaymentTerms,
        invoiceFooterNote: b.invoiceFooterNote ?? DEFAULT_BRANDING.invoiceFooterNote,
        invoiceShowLogo: b.invoiceShowLogo ?? true,
        invoiceShowQr: b.invoiceShowQr ?? true,
        invoiceShowTax: b.invoiceShowTax ?? true,
        invoiceShowBankDetails: b.invoiceShowBankDetails ?? true,
        invoiceShowSignature: b.invoiceShowSignature ?? false,
        invoiceShowWatermark: b.invoiceShowWatermark ?? false,
        invoiceBankDetails: b.invoiceBankDetails ?? "",
        invoicePaymentMethods: Array.isArray(b.invoicePaymentMethods)
          ? b.invoicePaymentMethods
          : DEFAULT_PAYMENT_METHODS,
      });
    };

    applyBrand(readCachedBranding());
    void Promise.all([
      fetchBranding().then(applyBrand),
      fetch("/api/org/current")
        .then(async (r) => {
          const d = await r.json();
          if (!r.ok) throw new Error(d.error || "Failed to load organization");
          const o: OrgData = d.organization;
          if (!cancelled) {
            setOrg(o);
            setRole(d.role || "");
            commitBoth({
              name: o.name,
              currency: o.currency || "PKR",
              logoUrl: o.logoUrl || "",
              website: o.website || "",
            });
          }
        })
        .catch((err) =>
          toast.error(err instanceof Error ? err.message : "Failed to load organization")
        )
        .finally(() => {
          if (!cancelled) setLoading(false);
        }),
    ]);

    return () => {
      cancelled = true;
    };
  }, []);

  const isDemo = org?.slug === "pss-demo";
  const canManage = MANAGE_ROLES.includes(role) && !isDemo;
  const isDirty = useMemo(
    () => JSON.stringify(form) !== JSON.stringify(savedForm),
    [form, savedForm]
  );

  const activeTemplate = getInvoiceTemplateMeta(form.invoiceTemplate);
  const activeAccent = getAccentPreset(form.accentColor);
  const enabledPmCount = form.invoicePaymentMethods.filter((m) => m.enabled).length;

  const persistLogoUrl = async (nextUrl: string | null, oldUrl?: string) => {
    const res = await fetch("/api/org/current", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ logoUrl: nextUrl }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed to update logo in database");
    if (oldUrl) {
      await fetch("/api/upload", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: oldUrl }),
      }).catch(() => undefined);
    }
    commitBoth({ logoUrl: nextUrl || "" });
    setOrg((p) => (p ? { ...p, logoUrl: nextUrl } : p));
    window.dispatchEvent(new Event("orgBrandingUpdated"));
  };

  const handleLogoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please upload an image file (PNG, JPG, or SVG)");
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      await persistLogoUrl(data.url as string, form.logoUrl || undefined);
      toast.success("Logo uploaded and saved!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveLogo = async () => {
    if (!form.logoUrl) return;
    setUploading(true);
    try {
      await persistLogoUrl(null, form.logoUrl);
      toast.success("Logo removed successfully!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to remove logo");
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/org/current", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          currency: form.currency,
          website: form.website || null,
          logoUrl: form.logoUrl || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Save failed");

      const ok = await persistBranding({
        accentColor: form.accentColor,
        invoiceDisclaimer: form.invoiceDisclaimer,
        supportEmail: form.supportEmail,
        supportPhone: form.supportPhone,
        supportAddress: form.supportAddress,
        invoiceTemplate: form.invoiceTemplate,
        invoicePrefix: form.invoicePrefix,
        invoiceTaxLabel: form.invoiceTaxLabel,
        invoiceTaxRate: form.invoiceTaxRate,
        invoicePaymentTerms: form.invoicePaymentTerms,
        invoiceFooterNote: form.invoiceFooterNote,
        invoiceShowLogo: form.invoiceShowLogo,
        invoiceShowQr: form.invoiceShowQr,
        invoiceShowTax: form.invoiceShowTax,
        invoiceShowBankDetails: form.invoiceShowBankDetails,
        invoiceShowSignature: form.invoiceShowSignature,
        invoiceShowWatermark: form.invoiceShowWatermark,
        invoiceBankDetails: form.invoiceBankDetails,
        invoicePaymentMethods: form.invoicePaymentMethods,
      });
      if (!ok) throw new Error("Could not save branding settings (admin permission required)");

      setSavedForm(form);
      setOrg((p) => (p ? { ...p, ...data.organization } : p));
      toast.success("Branding, invoice templates & payment options saved!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  // Payment method handlers
  const openAddPm = (presetProvider?: string) => {
    setEditingPmId(null);
    const provider = presetProvider || "Bank Transfer";
    setPmDraft({
      provider,
      label: provider,
      accountTitle: form.name || "",
      accountNumber: "",
      instructions: "",
      enabled: true,
    });
    setPmDialog(true);
  };

  const openEditPm = (pm: PaymentMethodConfig) => {
    setEditingPmId(pm.id);
    setPmDraft({
      provider: pm.provider,
      label: pm.label,
      accountTitle: pm.accountTitle,
      accountNumber: pm.accountNumber,
      instructions: pm.instructions || "",
      enabled: pm.enabled,
    });
    setPmDialog(true);
  };

  const handleSavePm = () => {
    const validated = validatePaymentMethod({
      id: editingPmId || `pm-${Date.now()}`,
      ...pmDraft,
    });
    if (!validated.ok) return void toast.error(validated.error);

    const next = editingPmId
      ? form.invoicePaymentMethods.map((m) => (m.id === editingPmId ? validated.data : m))
      : [...form.invoicePaymentMethods, validated.data];
    patch({ invoicePaymentMethods: next });
    setPmDialog(false);
    toast.success(editingPmId ? "Payment option updated (click Save Changes to persist)" : "Payment option added (click Save Changes to persist)");
  };

  const togglePm = (id: string, enabled: boolean) => {
    patch({
      invoicePaymentMethods: form.invoicePaymentMethods.map((m) =>
        m.id === id ? { ...m, enabled } : m
      ),
    });
  };

  const deletePm = (id: string) => {
    patch({
      invoicePaymentMethods: form.invoicePaymentMethods.filter((m) => m.id !== id),
    });
  };

  if (loading) {
    return (
      <div className="p-6 text-muted-foreground flex items-center justify-center min-h-[400px] text-sm">
        <RefreshCw className="h-4 w-4 animate-spin mr-2" />
        Loading branding &amp; invoice settings…
      </div>
    );
  }
  if (!org) {
    return <div className="p-6 text-muted-foreground text-sm">Organization not found.</div>;
  }

  return (
    <div className="p-3 sm:p-5 w-full min-w-0 max-w-full bg-slate-50/70 dark:bg-zinc-950 min-h-[calc(100vh-64px)] space-y-3.5">
      {/* Compact Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <Button
            variant="outline"
            size="icon"
            onClick={() => router.back()}
            className="h-8 w-8 rounded-lg shrink-0"
            aria-label="Back"
          >
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2 truncate">
              <Palette className="w-5 h-5 text-[#0057FF] shrink-0" />
              Branding &amp; Interface
            </h1>
            <p className="text-[11px] text-muted-foreground truncate">
              Customize company identity, interface theme, payment invoice templates, and active payment options.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {isDirty && (
            <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200 text-[10px] font-bold">
              Unsaved Changes
            </Badge>
          )}
          {canManage && isDirty && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setForm(savedForm)}
              className="h-8 px-2.5 text-xs font-semibold rounded-lg gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Discard
            </Button>
          )}
          {canManage && (
            <Button
              size="sm"
              disabled={!isDirty || saving}
              onClick={() => void handleSave()}
              className="h-8 px-3.5 text-xs font-semibold rounded-lg bg-[#0057FF] hover:bg-[#0046CC] text-white gap-1.5"
            >
              {saving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              {saving ? "Saving…" : "Save Changes"}
            </Button>
          )}
        </div>
      </div>

      {isDemo && (
        <div className="bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-400 px-3.5 py-2.5 rounded-xl text-xs font-medium flex items-center gap-2.5">
          <Lock className="w-4 h-4 shrink-0" />
          <span>
            <strong>Demo Mode Notice:</strong> Branding &amp; payment invoice settings are locked in the public Demo account. Start a Free Trial to customize your own company identity.
          </span>
        </div>
      )}

      {/* 4-Card Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        <Card className="py-0 gap-0 rounded-xl border border-slate-200/80 dark:border-zinc-800 shadow-xs">
          <CardContent className="p-2.5 sm:px-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Brand Logo</p>
            <p className="text-sm font-black text-slate-900 dark:text-white mt-0.5 truncate">
              {form.logoUrl ? "Custom Logo Active" : "Default Badge"}
            </p>
            <p className="text-[11px] text-muted-foreground truncate">{form.name || "Organization"}</p>
          </CardContent>
        </Card>
        <Card className="py-0 gap-0 rounded-xl border border-slate-200/80 dark:border-zinc-800 shadow-xs">
          <CardContent className="p-2.5 sm:px-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Invoice Template</p>
            <p className="text-sm font-black text-[#0057FF] mt-0.5 truncate">{activeTemplate.name}</p>
            <p className="text-[11px] text-muted-foreground truncate">{activeTemplate.layoutBadge}</p>
          </CardContent>
        </Card>
        <Card className="py-0 gap-0 rounded-xl border border-slate-200/80 dark:border-zinc-800 shadow-xs">
          <CardContent className="p-2.5 sm:px-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Payment Options</p>
            <p className="text-sm font-black text-emerald-600 dark:text-emerald-400 mt-0.5 tabular-nums">
              {enabledPmCount} / {form.invoicePaymentMethods.length} Active
            </p>
            <p className="text-[11px] text-muted-foreground truncate">Shown on payment invoices</p>
          </CardContent>
        </Card>
        <Card className="py-0 gap-0 rounded-xl border border-slate-200/80 dark:border-zinc-800 shadow-xs">
          <CardContent className="p-2.5 sm:px-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Accent Theme</p>
            <p className="text-sm font-black text-slate-900 dark:text-white mt-0.5 flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: activeAccent.hex }} />
              {activeAccent.name}
            </p>
            <p className="text-[11px] text-muted-foreground font-mono truncate">{activeAccent.hex}</p>
          </CardContent>
        </Card>
      </div>

      {/* Equal Full-Width 4-Tab Workspace */}
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as PageTab)} className="space-y-3">
        <TabsList className="grid w-full h-10 grid-cols-2 sm:grid-cols-4 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 p-1 shadow-xs">
          {[
            { id: "identity" as const, label: "Brand Identity", Icon: Building2 },
            { id: "templates" as const, label: "Invoice Templates", Icon: FileText },
            { id: "payments" as const, label: "Payment Options", Icon: CreditCard, count: enabledPmCount },
            { id: "theme" as const, label: "Interface Theme", Icon: Palette },
          ].map(({ id, label, Icon, count }) => (
            <TabsTrigger
              key={id}
              value={id}
              className="group rounded-lg text-xs font-semibold gap-1.5 data-[state=active]:bg-[#0057FF] data-[state=active]:text-white cursor-pointer"
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{label}</span>
              {typeof count === "number" && (
                <span className="hidden sm:inline-flex text-[10px] px-1.5 rounded-full bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-slate-200 group-data-[state=active]:bg-white/20 group-data-[state=active]:text-white">
                  {count}
                </span>
              )}
            </TabsTrigger>
          ))}
        </TabsList>

        {/* TAB 1: BRAND IDENTITY */}
        <TabsContent value="identity" className="mt-0">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
            <div className="lg:col-span-7 space-y-3.5">
              <Card className="py-0 gap-0 rounded-xl border border-slate-200/80 dark:border-zinc-800 shadow-xs">
                <CardHeader className="px-4 pt-3.5 pb-2 border-b border-border/60">
                  <CardTitle className="text-sm font-bold">Brand Logo &amp; Identity</CardTitle>
                  <p className="text-[11px] text-muted-foreground">
                    Used on waybills, payment invoices, receipts, and dashboard header.
                  </p>
                </CardHeader>
                <CardContent className="p-4 space-y-4">
                  <div className="flex flex-col sm:flex-row items-center gap-4 p-3.5 border rounded-xl bg-slate-50/60 dark:bg-zinc-900/40">
                    <div className="w-44 h-20 rounded-lg border bg-white flex items-center justify-center p-2 overflow-hidden shrink-0">
                      {form.logoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={form.logoUrl} alt="Org Logo" className="max-h-full max-w-full object-contain" />
                      ) : (
                        <div className="text-center text-[11px] text-muted-foreground flex flex-col items-center">
                          <Building2 className="w-5 h-5 mb-1" />
                          No custom logo
                        </div>
                      )}
                    </div>
                    <div className="flex-1 space-y-2 text-center sm:text-left">
                      <p className="text-xs font-bold text-slate-900 dark:text-white">Upload Logo Image</p>
                      <p className="text-[11px] text-muted-foreground">Recommended: 240×80px transparent PNG, JPG, or SVG (max 2MB).</p>
                      {canManage && (
                        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                          <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 h-8 rounded-lg bg-[#0057FF] hover:bg-[#0046CC] text-white text-xs font-semibold">
                            <Upload className="w-3.5 h-3.5" />
                            {uploading ? "Uploading…" : "Upload Logo"}
                            <input type="file" accept="image/*" hidden disabled={uploading} onChange={(e) => void handleLogoUpload(e)} />
                          </label>
                          {form.logoUrl && (
                            <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={() => void handleRemoveLogo()} className="h-8 text-xs text-rose-600 border-rose-200 hover:bg-rose-50">
                              <Trash2 className="w-3.5 h-3.5 mr-1" /> Remove
                            </Button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <Field label="Company Name" htmlFor="orgName">
                      <Input id="orgName" value={form.name} onChange={(e) => patch({ name: e.target.value })} disabled={!canManage} className="h-9 text-xs" />
                    </Field>
                    <Field label="Website (Domain)" htmlFor="orgWebsite">
                      <Input id="orgWebsite" placeholder="www.example.com" value={form.website} onChange={(e) => patch({ website: e.target.value })} disabled={!canManage} className="h-9 text-xs" />
                    </Field>
                    <SelectField label="Default Currency" value={form.currency} onValueChange={(currency) => patch({ currency })} options={CURRENCIES} disabled={!canManage} />
                  </div>
                </CardContent>
              </Card>

              <Card className="py-0 gap-0 rounded-xl border border-slate-200/80 dark:border-zinc-800 shadow-xs">
                <CardHeader className="px-4 pt-3.5 pb-2 border-b border-border/60">
                  <CardTitle className="text-sm font-bold">Contact Details &amp; Disclaimer</CardTitle>
                </CardHeader>
                <CardContent className="p-4 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <Field label="Support Email" htmlFor="supportEmail">
                      <Input id="supportEmail" value={form.supportEmail} onChange={(e) => patch({ supportEmail: e.target.value })} disabled={!canManage} className="h-9 text-xs" />
                    </Field>
                    <Field label="Support Hotline" htmlFor="supportPhone">
                      <Input id="supportPhone" value={form.supportPhone} onChange={(e) => patch({ supportPhone: e.target.value })} disabled={!canManage} className="h-9 text-xs" />
                    </Field>
                    <Field label="Support Address" htmlFor="supportAddress">
                      <Input id="supportAddress" value={form.supportAddress} onChange={(e) => patch({ supportAddress: e.target.value })} disabled={!canManage} className="h-9 text-xs" />
                    </Field>
                  </div>
                  <Field label="Invoice Disclaimer" htmlFor="invoiceDisclaimer">
                    <Textarea id="invoiceDisclaimer" rows={3} value={form.invoiceDisclaimer} onChange={(e) => patch({ invoiceDisclaimer: e.target.value })} disabled={!canManage} className="text-xs" />
                  </Field>
                </CardContent>
              </Card>
            </div>

            <div className="lg:col-span-5">
              <PaymentInvoicePreview
                orgName={form.name}
                currency={form.currency}
                logoUrl={form.logoUrl}
                website={form.website}
                accentColor={form.accentColor}
                supportEmail={form.supportEmail}
                supportPhone={form.supportPhone}
                supportAddress={form.supportAddress}
                invoiceTemplate={form.invoiceTemplate}
                invoicePrefix={form.invoicePrefix}
                invoiceTaxLabel={form.invoiceTaxLabel}
                invoiceTaxRate={form.invoiceTaxRate}
                invoicePaymentTerms={form.invoicePaymentTerms}
                invoiceDisclaimer={form.invoiceDisclaimer}
                invoiceFooterNote={form.invoiceFooterNote}
                invoiceShowLogo={form.invoiceShowLogo}
                invoiceShowQr={form.invoiceShowQr}
                invoiceShowTax={form.invoiceShowTax}
                invoiceShowBankDetails={form.invoiceShowBankDetails}
                invoiceShowSignature={form.invoiceShowSignature}
                invoiceShowWatermark={form.invoiceShowWatermark}
                invoiceBankDetails={form.invoiceBankDetails}
                invoicePaymentMethods={form.invoicePaymentMethods}
              />
            </div>
          </div>
        </TabsContent>

        {/* TAB 2: PAYMENT INVOICE TEMPLATES */}
        <TabsContent value="templates" className="mt-0">
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5">
            <div className="xl:col-span-7 space-y-3.5">
              <Card className="py-0 gap-0 rounded-xl border border-slate-200/80 dark:border-zinc-800 shadow-xs">
                <CardHeader className="px-4 pt-3.5 pb-2 border-b border-border/60">
                  <CardTitle className="text-sm font-bold">Select Payment Invoice Template</CardTitle>
                  <p className="text-[11px] text-muted-foreground">
                    Pick a visual layout for customer payment invoices and printable statements.
                  </p>
                </CardHeader>
                <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {INVOICE_TEMPLATES.map((tpl) => {
                    const selected = form.invoiceTemplate === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        disabled={!canManage}
                        onClick={() => patch({ invoiceTemplate: tpl.id })}
                        className={`text-left rounded-xl border-2 p-2.5 transition-all cursor-pointer disabled:opacity-60 flex flex-col gap-2 ${
                          selected
                            ? "border-[#0057FF] bg-blue-50/40 dark:bg-blue-950/20 shadow-xs"
                            : "border-slate-200 dark:border-zinc-800 hover:border-blue-300 bg-white dark:bg-zinc-900"
                        }`}
                      >
                        {/* Authentic mini wireframe preview */}
                        <div className="w-full h-20 rounded-lg border border-slate-200 bg-white overflow-hidden flex flex-col justify-between">
                          {tpl.id === "classic_barcode" && (
                            <>
                              <div className="px-2 pt-1.5 pb-1 flex items-center justify-between border-b border-slate-200">
                                <div className="h-2.5 w-8 rounded-xs" style={{ backgroundColor: activeAccent.hex }} />
                                <div className="flex gap-[1.5px]">
                                  {[2, 1, 2, 1, 1, 2, 1, 2].map((w, idx) => (
                                    <div key={idx} className="h-3 bg-slate-800" style={{ width: `${w}px` }} />
                                  ))}
                                </div>
                              </div>
                              <div className="px-2 space-y-1">
                                <div className="h-1 w-full bg-slate-200 rounded" />
                                <div className="h-1 w-3/4 bg-slate-100 rounded" />
                              </div>
                              <div className="h-1.5 w-full" style={{ backgroundColor: activeAccent.hex }} />
                            </>
                          )}
                          {tpl.id === "modern_gradient" && (
                            <>
                              <div
                                className="h-7 px-2 flex items-center justify-between"
                                style={{ background: `linear-gradient(125deg,#312E81 0%,${activeAccent.hex} 100%)` }}
                              >
                                <div className="flex items-center gap-1">
                                  <div className="w-1 h-3.5 rounded-full bg-emerald-400" />
                                  <div className="h-1.5 w-10 rounded bg-white/85" />
                                </div>
                                <div className="h-4 w-8 rounded bg-slate-950/45 border border-white/25" />
                              </div>
                              <div className="h-1 w-full" style={{ background: "repeating-linear-gradient(90deg,#10B981 0 6px,transparent 6px 9px)" }} />
                              <div className="p-1.5 grid grid-cols-2 gap-1 flex-1">
                                <div className="rounded border border-slate-200 bg-slate-50" />
                                <div className="rounded border border-slate-200 bg-slate-50" />
                              </div>
                            </>
                          )}
                          {tpl.id === "hybrid_executive" && (
                            <>
                              <div className="h-7 px-2 bg-slate-900 flex items-center justify-between gap-1">
                                <div className="h-2 w-6 rounded-xs bg-white/80" />
                                <div className="bg-white px-1 py-0.5 rounded-[2px] flex gap-[1px]">
                                  {[1.5, 1, 1.5, 1, 1.5].map((w, idx) => (
                                    <div key={idx} className="h-2.5 bg-slate-900" style={{ width: `${w}px` }} />
                                  ))}
                                </div>
                                <div className="h-2 w-5 rounded-xs bg-amber-400" />
                              </div>
                              <div className="h-1 w-full" style={{ background: `repeating-linear-gradient(90deg,${activeAccent.hex} 0 6px,#0F172A 6px 8px,transparent 8px 11px)` }} />
                              <div className="px-2 py-1 grid grid-cols-3 gap-1 flex-1">
                                <div className="rounded border border-slate-200 bg-slate-50" />
                                <div className="rounded border border-slate-200 bg-slate-50" />
                                <div className="rounded border border-slate-200 bg-slate-50" />
                              </div>
                              <div className="h-1.5 w-full" style={{ backgroundColor: activeAccent.hex }} />
                            </>
                          )}
                        </div>
                        <div className="flex items-start justify-between gap-1">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{tpl.name}</p>
                            </div>
                            <span className="inline-block text-[9px] font-bold uppercase tracking-wider text-[#0057FF] mt-0.5">{tpl.layoutBadge}</span>
                            <p className="text-[10px] text-muted-foreground line-clamp-2 mt-0.5">{tpl.tagline}</p>
                          </div>
                          {selected && (
                            <span className="w-4 h-4 rounded-full bg-[#0057FF] text-white flex items-center justify-center shrink-0">
                              <Check className="w-2.5 h-2.5 stroke-[3px]" />
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </CardContent>
              </Card>

              <Card className="py-0 gap-0 rounded-xl border border-slate-200/80 dark:border-zinc-800 shadow-xs">
                <CardHeader className="px-4 pt-3.5 pb-2 border-b border-border/60">
                  <CardTitle className="text-sm font-bold">Invoice Structure &amp; Display Options</CardTitle>
                </CardHeader>
                <CardContent className="p-4 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <Field label="Invoice Prefix">
                      <Input value={form.invoicePrefix} onChange={(e) => patch({ invoicePrefix: e.target.value })} disabled={!canManage} placeholder="INV-" className="h-9 text-xs font-mono" />
                    </Field>
                    <Field label="Tax Label">
                      <Input value={form.invoiceTaxLabel} onChange={(e) => patch({ invoiceTaxLabel: e.target.value })} disabled={!canManage} placeholder="GST / VAT" className="h-9 text-xs" />
                    </Field>
                    <Field label="Default Tax Rate">
                      <Input value={form.invoiceTaxRate} onChange={(e) => patch({ invoiceTaxRate: e.target.value })} disabled={!canManage} placeholder="0%" className="h-9 text-xs font-mono" />
                    </Field>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {[
                      { key: "invoiceShowLogo" as const, label: "Show Brand Logo" },
                      { key: "invoiceShowTax" as const, label: "Show Tax Breakdown Row" },
                      { key: "invoiceShowBankDetails" as const, label: "Show Payment Methods Box" },
                      { key: "invoiceShowQr" as const, label: "Show Payment QR Placeholder" },
                      { key: "invoiceShowSignature" as const, label: "Show Authorized Signature" },
                      { key: "invoiceShowWatermark" as const, label: "Show Status Watermark" },
                    ].map(({ key, label }) => (
                      <div key={key} className="flex items-center justify-between rounded-lg border border-border/70 bg-slate-50/70 dark:bg-zinc-900/40 px-3 py-2">
                        <span className="text-xs font-medium text-slate-800 dark:text-slate-100">{label}</span>
                        <PillSwitch checked={form[key]} onChange={(val) => patch({ [key]: val })} disabled={!canManage} />
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Field label="Payment Terms">
                      <Input value={form.invoicePaymentTerms} onChange={(e) => patch({ invoicePaymentTerms: e.target.value })} disabled={!canManage} className="h-9 text-xs" />
                    </Field>
                    <Field label="Footer Thank-You Note">
                      <Input value={form.invoiceFooterNote} onChange={(e) => patch({ invoiceFooterNote: e.target.value })} disabled={!canManage} className="h-9 text-xs" />
                    </Field>
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="xl:col-span-5">
              <PaymentInvoicePreview
                orgName={form.name}
                currency={form.currency}
                logoUrl={form.logoUrl}
                website={form.website}
                accentColor={form.accentColor}
                supportEmail={form.supportEmail}
                supportPhone={form.supportPhone}
                supportAddress={form.supportAddress}
                invoiceTemplate={form.invoiceTemplate}
                invoicePrefix={form.invoicePrefix}
                invoiceTaxLabel={form.invoiceTaxLabel}
                invoiceTaxRate={form.invoiceTaxRate}
                invoicePaymentTerms={form.invoicePaymentTerms}
                invoiceDisclaimer={form.invoiceDisclaimer}
                invoiceFooterNote={form.invoiceFooterNote}
                invoiceShowLogo={form.invoiceShowLogo}
                invoiceShowQr={form.invoiceShowQr}
                invoiceShowTax={form.invoiceShowTax}
                invoiceShowBankDetails={form.invoiceShowBankDetails}
                invoiceShowSignature={form.invoiceShowSignature}
                invoiceShowWatermark={form.invoiceShowWatermark}
                invoiceBankDetails={form.invoiceBankDetails}
                invoicePaymentMethods={form.invoicePaymentMethods}
              />
            </div>
          </div>
        </TabsContent>

        {/* TAB 3: PAYMENT OPTIONS */}
        <TabsContent value="payments" className="mt-0">
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5">
            <div className="xl:col-span-7 space-y-3.5">
              <Card className="py-0 gap-0 rounded-xl border border-slate-200/80 dark:border-zinc-800 shadow-xs">
                <CardHeader className="px-4 pt-3.5 pb-2 border-b border-border/60 flex flex-row items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-sm font-bold">Configured Payment Methods</CardTitle>
                    <p className="text-[11px] text-muted-foreground">
                      Active methods appear automatically inside the Payment Options block on invoices.
                    </p>
                  </div>
                  {canManage && (
                    <Button size="sm" onClick={() => openAddPm()} className="h-8 px-3 text-xs font-semibold rounded-lg bg-[#0057FF] hover:bg-[#0046CC] text-white gap-1">
                      <Plus className="w-3.5 h-3.5" /> Add Method
                    </Button>
                  )}
                </CardHeader>
                <CardContent className="p-4 space-y-3">
                  {canManage && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-1">
                        Quick Add:
                      </span>
                      {PAYMENT_PROVIDER_PRESETS.map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => openAddPm(p)}
                          className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-100 hover:bg-blue-50 hover:text-[#0057FF] text-slate-600 dark:bg-zinc-800 dark:text-slate-300 transition-colors cursor-pointer"
                        >
                          + {p}
                        </button>
                      ))}
                    </div>
                  )}

                  {form.invoicePaymentMethods.length === 0 ? (
                    <p className="text-center text-xs text-muted-foreground py-8">
                      No payment methods configured yet. Add bank transfer, JazzCash, EasyPaisa, or card details above.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {form.invoicePaymentMethods.map((pm) => (
                        <div
                          key={pm.id}
                          className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-900/40 p-3 flex items-start justify-between gap-3"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-xs font-bold text-slate-900 dark:text-white">{pm.label}</span>
                              <Badge variant="outline" className="text-[10px]">{pm.provider}</Badge>
                              {pm.enabled && (
                                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  On Invoice
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-600 dark:text-slate-300">
                              {pm.accountTitle}
                            </p>
                            <p className="text-[11px] font-mono text-slate-700 dark:text-slate-200 truncate">
                              {pm.accountNumber}
                            </p>
                            {pm.instructions && (
                              <p className="text-[10px] text-muted-foreground">{pm.instructions}</p>
                            )}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <PillSwitch checked={pm.enabled} onChange={(v) => togglePm(pm.id, v)} disabled={!canManage} />
                            {canManage && (
                              <>
                                <Button variant="outline" size="sm" onClick={() => openEditPm(pm)} className="h-7 px-2 text-[11px]">
                                  Edit
                                </Button>
                                <Button variant="ghost" size="icon" onClick={() => deletePm(pm.id)} className="h-7 w-7 text-slate-400 hover:text-rose-600">
                                  <Trash2 className="w-3.5 h-3.5" />
                                </Button>
                              </>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <Field label="Additional Wire / Remittance Note (Fallback)" htmlFor="bankDetails">
                    <Textarea
                      id="bankDetails"
                      rows={3}
                      value={form.invoiceBankDetails}
                      onChange={(e) => patch({ invoiceBankDetails: e.target.value })}
                      disabled={!canManage}
                      placeholder="SWIFT code, branch code, or international wire instructions..."
                      className="text-xs"
                    />
                  </Field>
                </CardContent>
              </Card>
            </div>

            <div className="xl:col-span-5">
              <PaymentInvoicePreview
                orgName={form.name}
                currency={form.currency}
                logoUrl={form.logoUrl}
                website={form.website}
                accentColor={form.accentColor}
                supportEmail={form.supportEmail}
                supportPhone={form.supportPhone}
                supportAddress={form.supportAddress}
                invoiceTemplate={form.invoiceTemplate}
                invoicePrefix={form.invoicePrefix}
                invoiceTaxLabel={form.invoiceTaxLabel}
                invoiceTaxRate={form.invoiceTaxRate}
                invoicePaymentTerms={form.invoicePaymentTerms}
                invoiceDisclaimer={form.invoiceDisclaimer}
                invoiceFooterNote={form.invoiceFooterNote}
                invoiceShowLogo={form.invoiceShowLogo}
                invoiceShowQr={form.invoiceShowQr}
                invoiceShowTax={form.invoiceShowTax}
                invoiceShowBankDetails={form.invoiceShowBankDetails}
                invoiceShowSignature={form.invoiceShowSignature}
                invoiceShowWatermark={form.invoiceShowWatermark}
                invoiceBankDetails={form.invoiceBankDetails}
                invoicePaymentMethods={form.invoicePaymentMethods}
              />
            </div>
          </div>
        </TabsContent>

        {/* TAB 4: INTERFACE THEME */}
        <TabsContent value="theme" className="mt-0">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
            <Card className="py-0 gap-0 lg:col-span-7 rounded-xl border border-slate-200/80 dark:border-zinc-800 shadow-xs">
              <CardHeader className="px-4 pt-3.5 pb-2 border-b border-border/60">
                <CardTitle className="text-sm font-bold">Primary Accent Palette</CardTitle>
                <p className="text-[11px] text-muted-foreground">
                  Applied across invoice headers, total highlights, buttons, and interface badges.
                </p>
              </CardHeader>
              <CardContent className="p-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
                {ACCENT_PRESETS.map((c) => {
                  const selected = form.accentColor === c.value;
                  return (
                    <button
                      key={c.value}
                      type="button"
                      disabled={!canManage}
                      onClick={() => patch({ accentColor: c.value })}
                      className={`rounded-xl border-2 p-3 flex flex-col items-center gap-2 transition-all cursor-pointer disabled:opacity-60 ${
                        selected
                          ? "border-slate-900 dark:border-white bg-slate-50 dark:bg-zinc-800/50 shadow-xs"
                          : "border-slate-200 dark:border-zinc-800 hover:border-slate-400"
                      }`}
                    >
                      <span
                        className={`w-10 h-10 rounded-full ${c.bgCls} flex items-center justify-center text-white shadow-xs`}
                      >
                        {selected && <Check className="w-5 h-5 stroke-[3px]" />}
                      </span>
                      <div className="text-center">
                        <p className="text-xs font-bold text-slate-900 dark:text-white">{c.name}</p>
                        <p className="text-[10px] font-mono text-muted-foreground">{c.hex}</p>
                      </div>
                    </button>
                  );
                })}
              </CardContent>
            </Card>

            <Card className="py-0 gap-0 lg:col-span-5 rounded-xl border border-slate-200/80 dark:border-zinc-800 shadow-xs">
              <CardHeader className="px-4 pt-3.5 pb-2 border-b border-border/60">
                <CardTitle className="text-sm font-bold">Live UI Preview</CardTitle>
              </CardHeader>
              <CardContent className="p-4 space-y-4">
                <div className="space-y-2">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Buttons &amp; Badges</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white" style={{ backgroundColor: activeAccent.hex }}>
                      Primary Action
                    </span>
                    <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${activeAccent.softCls}`}>
                      Active Status
                    </span>
                    <span className="px-2.5 py-1 rounded-full text-[11px] font-bold text-white" style={{ backgroundColor: activeAccent.hex }}>
                      {form.currency}
                    </span>
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-zinc-800 overflow-hidden">
                  <div className="h-2 w-full" style={{ backgroundColor: activeAccent.hex }} />
                  <div className="p-3 bg-white dark:bg-zinc-900 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white">{form.name || "Your Company"}</p>
                      <p className="text-[10px] text-muted-foreground">Invoice Prefix: {form.invoicePrefix}</p>
                    </div>
                    <span className="text-sm font-black tabular-nums" style={{ color: activeAccent.hex }}>
                      {form.currency} 73,000
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {/* Add / Edit Payment Method Dialog */}
      <Dialog open={pmDialog} onOpenChange={setPmDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingPmId ? "Edit Payment Method" : "Add Payment Method"}</DialogTitle>
            <DialogDescription>
              Displayed inside the Payment Options block on your payment invoices.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs mb-1 block">Provider</Label>
                <Input value={pmDraft.provider} onChange={(e) => setPmDraft((p) => ({ ...p, provider: e.target.value }))} placeholder="Bank Transfer" />
              </div>
              <div>
                <Label className="text-xs mb-1 block">Display Label</Label>
                <Input value={pmDraft.label} onChange={(e) => setPmDraft((p) => ({ ...p, label: e.target.value }))} placeholder="Meezan Bank IBAN" />
              </div>
            </div>
            <div>
              <Label className="text-xs mb-1 block">Account Title</Label>
              <Input value={pmDraft.accountTitle} onChange={(e) => setPmDraft((p) => ({ ...p, accountTitle: e.target.value }))} placeholder="Company Account Name" />
            </div>
            <div>
              <Label className="text-xs mb-1 block">Account / IBAN / Wallet Number</Label>
              <Input value={pmDraft.accountNumber} onChange={(e) => setPmDraft((p) => ({ ...p, accountNumber: e.target.value }))} placeholder="PK00 MEZN 0000 0000 0000 0000" className="font-mono" />
            </div>
            <div>
              <Label className="text-xs mb-1 block">Instructions (optional)</Label>
              <Input value={pmDraft.instructions} onChange={(e) => setPmDraft((p) => ({ ...p, instructions: e.target.value }))} placeholder="Mention invoice # in reference" />
            </div>
            <div className="flex items-center justify-between rounded-lg border px-3 py-2 bg-slate-50 dark:bg-zinc-900">
              <span className="text-xs font-medium">Show on invoices</span>
              <PillSwitch checked={pmDraft.enabled} onChange={(enabled) => setPmDraft((p) => ({ ...p, enabled }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPmDialog(false)}>Cancel</Button>
            <Button onClick={handleSavePm} className="bg-[#0057FF] hover:bg-[#0046CC] text-white">
              {editingPmId ? "Save Changes" : "Add Method"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
