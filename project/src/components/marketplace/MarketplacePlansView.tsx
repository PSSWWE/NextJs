"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Coins,
  Crown,
  Loader2,
  Settings2,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { convertCurrency, formatMoney } from "@/lib/marketplace/currency";
import type {
  MarketplacePlanTier,
  MarketplaceSnapshot,
  PublicVendor,
} from "@/lib/marketplace/types";

export default function MarketplacePlansView({
  plans,
  currentVendor,
  isSuperAdmin,
  displayCurrency,
  onSnapshotUpdated,
  onOpenVendorForm,
}: {
  plans: MarketplacePlanTier[];
  currentVendor: PublicVendor | null;
  isSuperAdmin: boolean;
  displayCurrency: string;
  onSnapshotUpdated: (snapshot: MarketplaceSnapshot) => void;
  onOpenVendorForm: () => void;
}) {
  const [billingCycle, setBillingCycle] = useState<"MONTHLY" | "ANNUAL">("MONTHLY");
  const [upgradingTier, setUpgradingTier] = useState<string | null>(null);
  const [addingCredits, setAddingCredits] = useState(false);

  // Admin Dynamic Config State
  const [editingPlan, setEditingPlan] = useState<MarketplacePlanTier | null>(null);
  const [savingConfig, setSavingConfig] = useState(false);

  // Configurable Tax & Invoice Rules State
  type TaxRule = {
    countryCode: string;
    countryName: string;
    taxLabel: string;
    taxRatePct: number;
    b2bReverseCharge: boolean;
    requireBusinessTaxId: boolean;
    invoicePrefix: string;
    defaultCurrency: string;
  };
  const [taxRules, setTaxRules] = useState<TaxRule[]>([]);
  const [editingTaxRule, setEditingTaxRule] = useState<TaxRule | null>(null);
  const [savingTax, setSavingTax] = useState(false);

  useEffect(() => {
    fetch("/api/marketplace/tax-rules", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.rules) setTaxRules(data.rules);
      })
      .catch(() => {});
  }, []);

  const handleSaveTaxRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTaxRule) return;
    setSavingTax(true);
    try {
      const res = await fetch("/api/marketplace/tax-rules", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingTaxRule),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Unable to save tax rule.");
        return;
      }
      setTaxRules((prev) => {
        const idx = prev.findIndex((r) => r.countryCode === data.rule.countryCode);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = data.rule;
          return next;
        }
        return [...prev, data.rule];
      });
      setEditingTaxRule(null);
      toast.success(`Saved tax & invoice rule for ${data.rule.countryName}.`);
    } catch {
      toast.error("Failed to save tax rule.");
    } finally {
      setSavingTax(false);
    }
  };

  const handleUpgradeTier = async (tier: "FREE" | "PRO" | "ENTERPRISE") => {
    if (!currentVendor) {
      toast.info("Register your logistics provider profile first to activate a plan.");
      onOpenVendorForm();
      return;
    }
    setUpgradingTier(tier);
    try {
      const res = await fetch("/api/marketplace/vendors/upgrade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subscriptionTier: tier,
          billingCycle,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Unable to update subscription.");
        return;
      }
      if (data.snapshot) onSnapshotUpdated(data.snapshot);
      toast.success(`Switched provider plan to ${tier} (${billingCycle.toLowerCase()}).`);
    } catch {
      toast.error("Failed to update subscription.");
    } finally {
      setUpgradingTier(null);
    }
  };

  const handleBuyLeadCredits = async (credits: number) => {
    if (!currentVendor) {
      onOpenVendorForm();
      return;
    }
    setAddingCredits(true);
    try {
      const res = await fetch("/api/marketplace/vendors/upgrade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ addLeadCredits: credits }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Unable to add lead credits.");
        return;
      }
      if (data.snapshot) onSnapshotUpdated(data.snapshot);
      toast.success(`Added +${credits} Pay-Per-Lead credits to your account.`);
    } catch {
      toast.error("Failed to add lead credits.");
    } finally {
      setAddingCredits(false);
    }
  };

  const handleToggleFeatured = async () => {
    if (!currentVendor) {
      onOpenVendorForm();
      return;
    }
    setAddingCredits(true);
    try {
      const res = await fetch("/api/marketplace/vendors/upgrade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isFeatured: !currentVendor.isFeatured }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Unable to update featured status.");
        return;
      }
      if (data.snapshot) onSnapshotUpdated(data.snapshot);
      toast.success(
        !currentVendor.isFeatured
          ? "Featured company listing activated!"
          : "Featured listing turned off."
      );
    } catch {
      toast.error("Failed to toggle featured listing.");
    } finally {
      setAddingCredits(false);
    }
  };

  const handleSavePlanConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPlan) return;
    setSavingConfig(true);
    try {
      const res = await fetch("/api/marketplace/plans", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingPlan),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Failed to save plan configuration.");
        return;
      }
      const refreshRes = await fetch("/api/marketplace", { cache: "no-store" });
      if (refreshRes.ok) {
        const snap = await refreshRes.json();
        onSnapshotUpdated(snap);
      }
      setEditingPlan(null);
      toast.success(`${editingPlan.tier} plan configuration updated!`);
    } catch {
      toast.error("Unable to save plan configuration.");
    } finally {
      setSavingConfig(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Free Customer & Free Provider Guarantee + Billing Toggle */}
      <div className="rounded-2xl border border-blue-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
            <ShieldCheck className="w-3.5 h-3.5" />
            Free Customer Accounts &amp; Free Provider Registration
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#0B1F3A] dark:text-white">
            Marketplace Subscriptions, Lead Credits &amp; Featured Boosts
          </h2>
          <p className="text-xs sm:text-sm text-[#475569] dark:text-slate-300">
            Scale from a free logistics profile to Pro visibility or Enterprise multi-branch automation.
          </p>
        </div>

        <div className="inline-flex rounded-full border border-blue-200 dark:border-zinc-700 bg-[#F0F6FF] dark:bg-zinc-950 p-1 self-start md:self-center">
          <button
            type="button"
            onClick={() => setBillingCycle("MONTHLY")}
            className={`rounded-full px-4 py-1.5 text-xs font-bold cursor-pointer transition-all ${
              billingCycle === "MONTHLY"
                ? "bg-[#0057FF] text-white shadow-xs"
                : "text-[#475569] dark:text-slate-300"
            }`}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => setBillingCycle("ANNUAL")}
            className={`rounded-full px-4 py-1.5 text-xs font-bold cursor-pointer transition-all ${
              billingCycle === "ANNUAL"
                ? "bg-[#0057FF] text-white shadow-xs"
                : "text-[#475569] dark:text-slate-300"
            }`}
          >
            Annual (Save 20%)
          </button>
        </div>
      </div>

      {/* 3 Subscription Tiers */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {plans.map((plan) => {
          const isCurrent = currentVendor?.subscriptionTier === plan.tier;
          const isPro = plan.tier === "PRO";
          const rawPrice =
            billingCycle === "ANNUAL" ? plan.annualPrice : plan.monthlyPrice;
          const converted = convertCurrency(rawPrice, plan.currency, displayCurrency);

          return (
            <div
              key={plan.tier}
              className={`rounded-2xl border p-6 flex flex-col justify-between gap-5 transition-all ${
                isPro
                  ? "border-2 border-[#0057FF] bg-white dark:bg-zinc-900 shadow-[0_18px_40px_-15px_rgba(0,87,255,0.22)]"
                  : "border-blue-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-2xs"
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#0057FF] dark:text-sky-400">
                    {plan.tier === "ENTERPRISE" ? (
                      <Crown className="w-4 h-4 text-amber-500" />
                    ) : plan.tier === "PRO" ? (
                      <Sparkles className="w-4 h-4 text-[#0057FF]" />
                    ) : (
                      <Zap className="w-4 h-4 text-emerald-600" />
                    )}
                    {plan.tier}
                  </span>
                  {isPro && (
                    <span className="rounded-full bg-[#0057FF] px-2.5 py-0.5 text-[10px] font-bold text-white">
                      MOST POPULAR
                    </span>
                  )}
                  {isCurrent && (
                    <span className="rounded-full bg-emerald-100 dark:bg-emerald-950/60 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                      CURRENT PLAN
                    </span>
                  )}
                </div>

                <div>
                  <h3 className="font-display text-xl font-extrabold text-[#0B1F3A] dark:text-white">
                    {plan.name}
                  </h3>
                  <p className="text-xs text-[#475569] dark:text-slate-400 mt-1">
                    {plan.tagline}
                  </p>
                </div>

                <div className="pt-1">
                  <p className="font-display text-3xl font-extrabold text-[#0B1F3A] dark:text-white tabular-nums">
                    {rawPrice === 0 ? "Free" : formatMoney(converted, displayCurrency)}
                    {rawPrice > 0 && (
                      <span className="text-xs font-medium text-slate-500 ml-1">
                        / {billingCycle === "ANNUAL" ? "year" : "month"}
                      </span>
                    )}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    {plan.monthlyRfqLimit >= 10000
                      ? "Unlimited RFQs"
                      : `${plan.monthlyRfqLimit} RFQs / mo`}{" "}
                    · {plan.maxEmployees} employee seat{plan.maxEmployees === 1 ? "" : "s"} ·{" "}
                    {plan.commissionPct}% commission
                  </p>
                </div>

                <ul className="space-y-2 text-xs text-[#0B1F3A] dark:text-slate-200 border-t border-blue-100 dark:border-zinc-800 pt-4">
                  {plan.features.map((feat, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2">
                <Button
                  type="button"
                  disabled={upgradingTier === plan.tier || isCurrent}
                  onClick={() => handleUpgradeTier(plan.tier)}
                  className={`w-full h-10 rounded-xl text-xs font-bold cursor-pointer ${
                    isPro
                      ? "bg-[#0057FF] hover:bg-[#0044CC] text-white"
                      : "bg-[#0B1F3A] hover:bg-slate-800 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-white"
                  }`}
                >
                  {upgradingTier === plan.tier ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : isCurrent ? (
                    "Active Tier"
                  ) : currentVendor ? (
                    `Switch to ${plan.tier}`
                  ) : (
                    `Get Started (${plan.tier})`
                  )}
                </Button>

                {isSuperAdmin && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setEditingPlan(plan)}
                    className="w-full h-8 rounded-lg text-[11px] font-semibold cursor-pointer"
                  >
                    <Settings2 className="w-3.5 h-3.5 mr-1.5" />
                    Configure Pricing &amp; Limits
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Add-on Revenue Streams: Featured Listings, Featured RFQs, Priority Quotes & Pay-Per-Lead */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-blue-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#0057FF]">Featured Company Listing</span>
            <Sparkles className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Pin your logistics company at the top of the Global Provider Directory with a Featured badge.
          </p>
          <Button
            type="button"
            size="sm"
            disabled={addingCredits}
            onClick={() => void handleToggleFeatured()}
            className="rounded-lg bg-[#0057FF] hover:bg-[#0044CC] text-white text-xs font-semibold cursor-pointer"
          >
            {currentVendor?.isFeatured ? "Featured Active ✓" : "Activate Featured Listing"}
          </Button>
        </div>

        <div className="rounded-2xl border border-blue-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
              Pay-Per-Lead Credits
            </span>
            <Coins className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Unlock verified shipper RFQs on demand without upgrading monthly tiers.
            {currentVendor ? ` Current balance: ${currentVendor.leadCredits} credits.` : ""}
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={addingCredits}
              onClick={() => void handleBuyLeadCredits(5)}
              className="rounded-lg text-xs font-semibold cursor-pointer"
            >
              +5 Credits
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={addingCredits}
              onClick={() => void handleBuyLeadCredits(20)}
              className="rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
            >
              +20 Credits
            </Button>
          </div>
        </div>

        <div className="rounded-2xl border border-blue-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-violet-700 dark:text-violet-400">
              Priority Quotes &amp; Commission
            </span>
            <Crown className="w-4 h-4 text-violet-600" />
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            PRO &amp; ENTERPRISE providers receive automatic Priority Quote badges and reduced
            optional transaction commissions on awarded shipments.
          </p>
        </div>
      </div>

      {/* SuperAdmin Dynamic Pricing & Feature Configurator */}
      {isSuperAdmin && editingPlan && (
        <form
          onSubmit={handleSavePlanConfig}
          className="rounded-2xl border-2 border-[#0057FF] bg-white dark:bg-zinc-900 p-5 space-y-4 shadow-md"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#0B1F3A] dark:text-white">
              Configure {editingPlan.tier} Tier Dynamically
            </h3>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setEditingPlan(null)}
              className="text-xs cursor-pointer"
            >
              Close
            </Button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="space-y-1">
              <Label className="text-[11px]">Monthly Price (USD)</Label>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={editingPlan.monthlyPrice}
                onChange={(e) =>
                  setEditingPlan({ ...editingPlan, monthlyPrice: Number(e.target.value) })
                }
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px]">Annual Price (USD)</Label>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={editingPlan.annualPrice}
                onChange={(e) =>
                  setEditingPlan({ ...editingPlan, annualPrice: Number(e.target.value) })
                }
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px]">Monthly RFQ Limit</Label>
              <Input
                type="number"
                min="1"
                value={editingPlan.monthlyRfqLimit}
                onChange={(e) =>
                  setEditingPlan({ ...editingPlan, monthlyRfqLimit: Number(e.target.value) })
                }
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px]">Max Employees</Label>
              <Input
                type="number"
                min="1"
                value={editingPlan.maxEmployees}
                onChange={(e) =>
                  setEditingPlan({ ...editingPlan, maxEmployees: Number(e.target.value) })
                }
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px]">Pay-Per-Lead ($)</Label>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={editingPlan.payPerLeadPrice}
                onChange={(e) =>
                  setEditingPlan({ ...editingPlan, payPerLeadPrice: Number(e.target.value) })
                }
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px]">Featured Listing ($)</Label>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={editingPlan.featuredListingPrice}
                onChange={(e) =>
                  setEditingPlan({ ...editingPlan, featuredListingPrice: Number(e.target.value) })
                }
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px]">Featured RFQ ($)</Label>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={editingPlan.featuredRfqPrice}
                onChange={(e) =>
                  setEditingPlan({ ...editingPlan, featuredRfqPrice: Number(e.target.value) })
                }
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px]">Commission (%)</Label>
              <Input
                type="number"
                min="0"
                max="50"
                step="0.1"
                value={editingPlan.commissionPct}
                onChange={(e) =>
                  setEditingPlan({ ...editingPlan, commissionPct: Number(e.target.value) })
                }
                className="h-8 text-xs"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-4 text-xs">
            {(
              [
                ["featuredListingIncluded", "Featured Listing Included"],
                ["priorityQuotation", "Priority Quotation"],
                ["analyticsAccess", "Analytics Access"],
                ["apiAccess", "API Access"],
                ["automationAccess", "Automation"],
                ["premiumSupport", "Premium Support"],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="inline-flex items-center gap-1.5 cursor-pointer">
                <Checkbox
                  checked={editingPlan[key]}
                  onCheckedChange={(v) =>
                    setEditingPlan({ ...editingPlan, [key]: Boolean(v) })
                  }
                />
                {label}
              </label>
            ))}
          </div>

          <div className="flex justify-end gap-2">
            <Button
              type="submit"
              size="sm"
              disabled={savingConfig}
              className="rounded-lg bg-[#0057FF] hover:bg-[#0044CC] text-white text-xs font-semibold cursor-pointer"
            >
              {savingConfig ? "Saving..." : "Save Tier Configuration"}
            </Button>
          </div>
        </form>
      )}

      {/* Configurable International Tax & Invoice Rules */}
      {taxRules.length > 0 && (
        <div className="rounded-2xl border border-blue-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-4 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#0B1F3A] dark:text-white">
                International Tax, VAT / GST &amp; Invoice Rules
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Country-specific billing prefixes, tax rates, and B2B reverse-charge policies.
              </p>
            </div>
            {isSuperAdmin && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  setEditingTaxRule({
                    countryCode: "",
                    countryName: "",
                    taxLabel: "VAT",
                    taxRatePct: 0,
                    b2bReverseCharge: true,
                    requireBusinessTaxId: false,
                    invoicePrefix: "PSS-INTL",
                    defaultCurrency: "USD",
                  })
                }
                className="h-8 rounded-lg text-xs font-semibold cursor-pointer"
              >
                + Add / Edit Country Rule
              </Button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#F8FBFF] dark:bg-zinc-950 border-b border-blue-100 dark:border-zinc-800 text-slate-600 dark:text-slate-300">
                <tr>
                  <th className="py-2 px-3 font-bold">Country</th>
                  <th className="py-2 px-3 font-bold">Tax Label</th>
                  <th className="py-2 px-3 font-bold">Rate</th>
                  <th className="py-2 px-3 font-bold">Invoice Prefix</th>
                  <th className="py-2 px-3 font-bold">Currency</th>
                  <th className="py-2 px-3 font-bold">B2B Reverse Charge</th>
                  {isSuperAdmin && <th className="py-2 px-3 font-bold text-right">Edit</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-blue-100/70 dark:divide-zinc-800">
                {taxRules.map((rule) => (
                  <tr key={rule.countryCode}>
                    <td className="py-2 px-3 font-semibold text-[#0B1F3A] dark:text-white">
                      {rule.countryName} ({rule.countryCode})
                    </td>
                    <td className="py-2 px-3">{rule.taxLabel}</td>
                    <td className="py-2 px-3 font-bold tabular-nums">{rule.taxRatePct}%</td>
                    <td className="py-2 px-3 font-mono">{rule.invoicePrefix}</td>
                    <td className="py-2 px-3 font-semibold">{rule.defaultCurrency}</td>
                    <td className="py-2 px-3">
                      {rule.b2bReverseCharge ? "Enabled ✓" : "Standard"}
                    </td>
                    {isSuperAdmin && (
                      <td className="py-2 px-3 text-right">
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => setEditingTaxRule(rule)}
                          className="h-7 text-[11px] cursor-pointer"
                        >
                          Edit
                        </Button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {isSuperAdmin && editingTaxRule && (
            <form
              onSubmit={handleSaveTaxRule}
              className="rounded-xl border border-[#0057FF]/40 bg-[#F8FBFF] dark:bg-zinc-950 p-4 space-y-3"
            >
              <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 text-xs">
                <Input
                  required
                  value={editingTaxRule.countryCode}
                  onChange={(e) =>
                    setEditingTaxRule({ ...editingTaxRule, countryCode: e.target.value })
                  }
                  placeholder="Code (e.g. PK)"
                  className="h-8 text-xs"
                />
                <Input
                  required
                  value={editingTaxRule.countryName}
                  onChange={(e) =>
                    setEditingTaxRule({ ...editingTaxRule, countryName: e.target.value })
                  }
                  placeholder="Country Name"
                  className="h-8 text-xs"
                />
                <Input
                  required
                  value={editingTaxRule.taxLabel}
                  onChange={(e) =>
                    setEditingTaxRule({ ...editingTaxRule, taxLabel: e.target.value })
                  }
                  placeholder="Tax Label (VAT/GST)"
                  className="h-8 text-xs"
                />
                <Input
                  type="number"
                  min="0"
                  max="50"
                  step="0.1"
                  required
                  value={editingTaxRule.taxRatePct}
                  onChange={(e) =>
                    setEditingTaxRule({
                      ...editingTaxRule,
                      taxRatePct: Number(e.target.value),
                    })
                  }
                  placeholder="Rate %"
                  className="h-8 text-xs"
                />
                <Input
                  required
                  value={editingTaxRule.invoicePrefix}
                  onChange={(e) =>
                    setEditingTaxRule({ ...editingTaxRule, invoicePrefix: e.target.value })
                  }
                  placeholder="Invoice Prefix"
                  className="h-8 text-xs"
                />
                <Input
                  required
                  value={editingTaxRule.defaultCurrency}
                  onChange={(e) =>
                    setEditingTaxRule({
                      ...editingTaxRule,
                      defaultCurrency: e.target.value,
                    })
                  }
                  placeholder="Currency (USD)"
                  className="h-8 text-xs"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap gap-4">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <Checkbox
                      checked={editingTaxRule.b2bReverseCharge}
                      onCheckedChange={(v) =>
                        setEditingTaxRule({
                          ...editingTaxRule,
                          b2bReverseCharge: Boolean(v),
                        })
                      }
                    />
                    B2B Reverse Charge
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <Checkbox
                      checked={editingTaxRule.requireBusinessTaxId}
                      onCheckedChange={(v) =>
                        setEditingTaxRule({
                          ...editingTaxRule,
                          requireBusinessTaxId: Boolean(v),
                        })
                      }
                    />
                    Require Business Tax ID
                  </label>
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setEditingTaxRule(null)}
                    className="h-7 text-xs cursor-pointer"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={savingTax}
                    className="h-7 rounded-md bg-[#0057FF] hover:bg-[#0044CC] text-white text-xs cursor-pointer"
                  >
                    {savingTax ? "Saving..." : "Save Rule"}
                  </Button>
                </div>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
