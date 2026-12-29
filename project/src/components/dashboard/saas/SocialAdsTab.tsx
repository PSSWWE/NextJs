"use client";

import { useMemo, useState } from "react";
import {
  Check,
  Copy,
  Edit3,
  ExternalLink,
  Link2,
  Megaphone,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  buildUtmUrl,
  computeCampaignMetrics,
  PLATFORM_META,
  SOCIAL_PLATFORM_IDS,
  type AdCampaignObjective,
  type AdCampaignStatus,
  type MetaConnectionPublic,
  type SocialAdCampaign,
  type SocialMediaPayload,
  type SocialPlatformId,
} from "@/lib/saas/socialMediaRoadmap";

const OBJECTIVE_LABELS: Record<AdCampaignObjective, string> = {
  traffic: "Traffic (Free Tools)",
  whatsapp_leads: "WhatsApp / Leads",
  conversions: "Trial Conversions",
  awareness: "Brand Awareness",
};

const STATUS_BADGES: Record<AdCampaignStatus, string> = {
  draft: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700",
  active: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900",
  paused: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900",
  completed: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-900",
};

const LANDING_PRESETS = [
  { label: "Rate Calculator", url: "https://psswwe.com/tools/rate-calculator" },
  { label: "Remote Area Lookup", url: "https://psswwe.com/tools/remote-area-lookup" },
  { label: "8-Digit HS Code Checker", url: "https://psswwe.com/tools/hs-code-checker" },
  { label: "Volumetric Calculator", url: "https://psswwe.com/tools/volumetric-calculator" },
  { label: "All Free Tools Hub", url: "https://psswwe.com/tools" },
  { label: "Free Trial Signup", url: "https://psswwe.com/auth/signup" },
  { label: "Homepage", url: "https://psswwe.com" },
];

const EMPTY_CAMPAIGN = {
  id: "",
  name: "",
  platform: "meta_both" as SocialPlatformId | "meta_both",
  objective: "traffic" as AdCampaignObjective,
  status: "draft" as AdCampaignStatus,
  currency: "PKR",
  dailyBudget: 1000,
  spend: 0,
  impressions: 0,
  clicks: 0,
  leads: 0,
  signups: 0,
  audience: "",
  landingUrl: "https://psswwe.com/tools/rate-calculator",
  adCopy: "",
  startDate: "",
  endDate: "",
  notes: "",
};

export function SocialAdsTab({
  campaigns,
  metaConfig,
  onStateChange,
}: {
  campaigns: SocialAdCampaign[];
  metaConfig: MetaConnectionPublic;
  onStateChange: (next: SocialMediaPayload) => void;
}) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_CAMPAIGN);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [seeding, setSeeding] = useState(false);

  // UTM Builder
  const [utmBase, setUtmBase] = useState(LANDING_PRESETS[0].url);
  const [utmSource, setUtmSource] = useState("meta");
  const [utmMedium, setUtmMedium] = useState("paid");
  const [utmCampaign, setUtmCampaign] = useState("tools_launch");
  const [utmContent, setUtmContent] = useState("reel_v1");
  const [copiedUtm, setCopiedUtm] = useState(false);

  const builtUtm = useMemo(
    () =>
      buildUtmUrl({
        baseUrl: utmBase,
        source: utmSource,
        medium: utmMedium,
        campaign: utmCampaign,
        content: utmContent,
      }),
    [utmBase, utmSource, utmMedium, utmCampaign, utmContent]
  );

  const totals = useMemo(() => {
    const spend = campaigns.reduce((s, c) => s + c.spend, 0);
    const impressions = campaigns.reduce((s, c) => s + c.impressions, 0);
    const clicks = campaigns.reduce((s, c) => s + c.clicks, 0);
    const leads = campaigns.reduce((s, c) => s + c.leads, 0);
    const signups = campaigns.reduce((s, c) => s + c.signups, 0);
    const metrics = computeCampaignMetrics({ spend, impressions, clicks, leads, signups });
    return { spend, impressions, clicks, leads, signups, ...metrics };
  }, [campaigns]);

  const canSyncMeta = metaConfig.hasAccessToken && Boolean(metaConfig.adAccountId);

  const handleSave = async () => {
    if (!form.name.trim()) return void toast.error("Campaign name is required.");
    setSaving(true);
    try {
      const res = await fetch("/api/saas/social-media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_campaign",
          ...(form.id ? { id: form.id } : {}),
          name: form.name,
          platform: form.platform,
          objective: form.objective,
          status: form.status,
          currency: form.currency,
          dailyBudget: form.dailyBudget,
          spend: form.spend,
          impressions: form.impressions,
          clicks: form.clicks,
          leads: form.leads,
          signups: form.signups,
          audience: form.audience,
          landingUrl: form.landingUrl,
          adCopy: form.adCopy,
          startDate: form.startDate,
          endDate: form.endDate,
          notes: form.notes,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as SocialMediaPayload & {
        success?: boolean;
        error?: string;
      };
      if (!res.ok || !json.success) {
        toast.error(json.error || "Failed to save campaign");
        return;
      }
      onStateChange({
        pages: json.pages,
        posts: json.posts,
        campaigns: json.campaigns,
        metaConfig: json.metaConfig,
        seoSameAsValue: json.seoSameAsValue,
      });
      setDialogOpen(false);
      toast.success(form.id ? "Campaign updated" : "Campaign created");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (c: SocialAdCampaign) => {
    if (!window.confirm(`Delete campaign "${c.name}"?`)) return;
    const res = await fetch(`/api/saas/social-media?kind=campaign&id=${encodeURIComponent(c.id)}`, {
      method: "DELETE",
    });
    const json = (await res.json().catch(() => ({}))) as SocialMediaPayload & {
      success?: boolean;
      error?: string;
    };
    if (!res.ok || !json.success) return void toast.error(json.error || "Failed to delete campaign");
    onStateChange({
      pages: json.pages,
      posts: json.posts,
      campaigns: json.campaigns,
      metaConfig: json.metaConfig,
      seoSameAsValue: json.seoSameAsValue,
    });
    toast.success("Campaign deleted");
  };

  const handleSyncMetaAds = async () => {
    setSyncing(true);
    try {
      const res = await fetch("/api/saas/social-media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "sync_meta_ads" }),
      });
      const json = (await res.json().catch(() => ({}))) as SocialMediaPayload & {
        success?: boolean;
        error?: string;
        syncedCount?: number;
      };
      if (!res.ok || !json.success) {
        toast.error(json.error || "Failed to sync Meta Ads");
        return;
      }
      onStateChange({
        pages: json.pages,
        posts: json.posts,
        campaigns: json.campaigns,
        metaConfig: json.metaConfig,
        seoSameAsValue: json.seoSameAsValue,
      });
      toast.success(`Synced ${json.syncedCount ?? 0} live Meta ad campaign(s)`);
    } finally {
      setSyncing(false);
    }
  };

  const handleSeedCampaigns = async () => {
    setSeeding(true);
    try {
      const res = await fetch("/api/saas/social-media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "seed_campaigns" }),
      });
      const json = (await res.json().catch(() => ({}))) as SocialMediaPayload & {
        success?: boolean;
        error?: string;
        inserted?: number;
      };
      if (!res.ok || !json.success) return void toast.error(json.error || "Failed to load starters");
      onStateChange({
        pages: json.pages,
        posts: json.posts,
        campaigns: json.campaigns,
        metaConfig: json.metaConfig,
        seoSameAsValue: json.seoSameAsValue,
      });
      toast.success(
        (json.inserted ?? 0) > 0
          ? `Loaded ${json.inserted} starter ad campaigns`
          : "Starter ad campaigns are already loaded"
      );
    } finally {
      setSeeding(false);
    }
  };

  const handleCopyUtm = async () => {
    if (!builtUtm) return;
    try {
      await navigator.clipboard.writeText(builtUtm);
      setCopiedUtm(true);
      toast.success("UTM tracking link copied");
      setTimeout(() => setCopiedUtm(false), 1800);
    } catch {
      toast.error("Failed to copy link");
    }
  };

  return (
    <div className="space-y-4">
      {/* Ad Performance Strip */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          { label: "Total Spend", value: `PKR ${Math.round(totals.spend).toLocaleString("en-US")}` },
          { label: "Impressions", value: totals.impressions.toLocaleString("en-US") },
          { label: "Link Clicks", value: `${totals.clicks.toLocaleString("en-US")} (${totals.ctrPct}% CTR)` },
          { label: "Leads / Demos", value: totals.leads.toLocaleString("en-US") },
          { label: "Cost / Lead", value: totals.leads > 0 ? `PKR ${Math.round(totals.cpl).toLocaleString("en-US")}` : "—" },
        ].map((kpi) => (
          <Card key={kpi.label}>
            <CardContent className="p-3.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{kpi.label}</p>
              <p className="text-lg font-black tabular-nums mt-0.5 text-slate-900 dark:text-white">{kpi.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Action Bar */}
      <Card>
        <CardContent className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="text-xs text-muted-foreground">
            {canSyncMeta
              ? `Meta Ad Account connected (${metaConfig.adAccountId})${metaConfig.lastSyncAt ? ` · Last synced ${new Date(metaConfig.lastSyncAt).toLocaleString()}` : ""}.`
              : "Track campaigns manually here, or add your Meta Ad Account ID & token in the Auto-Poster API tab to sync live insights."}
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={syncing || !canSyncMeta}
              onClick={() => void handleSyncMetaAds()}
              className="h-8 text-xs gap-1.5 cursor-pointer"
              title={canSyncMeta ? "Fetch campaigns & spend from Meta Marketing API" : "Connect Meta Ad Account first"}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
              Sync Live Meta Ads
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={seeding}
              onClick={() => void handleSeedCampaigns()}
              className="h-8 text-xs gap-1.5 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Load Starter Campaigns
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setForm({ ...EMPTY_CAMPAIGN });
                setDialogOpen(true);
              }}
              className="h-8 text-xs bg-[#0057FF] hover:bg-[#0046D5] text-white gap-1.5 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> New Campaign
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Campaign Cards */}
      {campaigns.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center space-y-2.5">
            <Megaphone className="h-7 w-7 text-muted-foreground mx-auto" />
            <p className="text-sm font-semibold">No ad campaigns yet</p>
            <p className="text-xs text-muted-foreground max-w-md mx-auto">
              Click <strong>Load Starter Campaigns</strong> for the recommended 70/30 PSS test plan (Free Tools Traffic + WhatsApp Demo Leads), or create your own.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {campaigns.map((c) => {
            const m = computeCampaignMetrics(c);
            const platLabel =
              c.platform === "meta_both" ? "FB + IG Ads" : PLATFORM_META[c.platform]?.label || c.platform;
            return (
              <Card key={c.id} className="flex flex-col justify-between">
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="outline" className={`text-[10px] font-bold capitalize ${STATUS_BADGES[c.status]}`}>
                          {c.status}
                        </Badge>
                        <Badge variant="outline" className="text-[10px]">{platLabel}</Badge>
                        <Badge variant="outline" className="text-[10px]">{OBJECTIVE_LABELS[c.objective]}</Badge>
                        {c.source === "meta" && (
                          <Badge className="text-[10px] bg-[#0057FF] text-white">Live Meta</Badge>
                        )}
                      </div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">{c.name}</h3>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          setForm({
                            id: c.id,
                            name: c.name,
                            platform: c.platform,
                            objective: c.objective,
                            status: c.status,
                            currency: c.currency,
                            dailyBudget: c.dailyBudget,
                            spend: c.spend,
                            impressions: c.impressions,
                            clicks: c.clicks,
                            leads: c.leads,
                            signups: c.signups,
                            audience: c.audience,
                            landingUrl: c.landingUrl,
                            adCopy: c.adCopy,
                            startDate: c.startDate,
                            endDate: c.endDate,
                            notes: c.notes,
                          });
                          setDialogOpen(true);
                        }}
                        className="h-7 w-7 cursor-pointer"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => void handleDelete(c)}
                        className="h-7 w-7 text-rose-500 hover:text-rose-700 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-2 rounded-lg bg-slate-50 dark:bg-zinc-900 p-2.5 text-center text-[11px]">
                    <div>
                      <p className="text-muted-foreground">Daily</p>
                      <p className="font-bold tabular-nums">{c.currency} {c.dailyBudget.toLocaleString()}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Spend</p>
                      <p className="font-bold tabular-nums">{c.currency} {Math.round(c.spend).toLocaleString()}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">CTR</p>
                      <p className={`font-bold tabular-nums ${m.ctrPct >= 1.5 ? "text-emerald-600" : ""}`}>{m.ctrPct}%</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Leads / CPL</p>
                      <p className="font-bold tabular-nums">{c.leads}{c.leads > 0 ? ` · ${Math.round(m.cpl)}` : ""}</p>
                    </div>
                  </div>

                  {c.adCopy && (
                    <p className="text-xs text-muted-foreground line-clamp-2">{c.adCopy}</p>
                  )}
                  {c.audience && (
                    <p className="text-[11px] text-slate-600 dark:text-slate-300">
                      <span className="font-semibold">Audience:</span> {c.audience}
                    </p>
                  )}
                  {c.landingUrl && (
                    <div className="flex items-center justify-between gap-2 pt-1.5 border-t text-[11px]">
                      <a href={c.landingUrl} target="_blank" rel="noopener noreferrer" className="text-[#0057FF] hover:underline truncate inline-flex items-center gap-1">
                        <ExternalLink className="h-3 w-3 shrink-0" />
                        <span className="truncate">{c.landingUrl}</span>
                      </a>
                      {c.adCopy && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={async () => {
                            await navigator.clipboard.writeText(c.adCopy);
                            toast.success("Ad copy copied");
                          }}
                          className="h-6 px-2 text-[10px] gap-1 shrink-0 cursor-pointer"
                        >
                          <Copy className="h-2.5 w-2.5" /> Copy Ad
                        </Button>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Built-in UTM Link Builder */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Link2 className="h-4 w-4 text-[#0057FF]" /> UTM Campaign Link Builder
          </CardTitle>
          <CardDescription className="text-xs">
            Tag every Facebook, Instagram, YouTube, or paid ad link so you know which creative drives free-tool traffic and signups.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-2.5">
            <div className="lg:col-span-2">
              <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1 block">Destination Page</Label>
              <Select value={utmBase} onValueChange={setUtmBase}>
                <SelectTrigger className="w-full h-9 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {LANDING_PRESETS.map((p) => (
                    <SelectItem key={p.url} value={p.url}>{p.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1 block">Source</Label>
              <Input value={utmSource} onChange={(e) => setUtmSource(e.target.value)} className="h-9 text-xs" placeholder="meta" />
            </div>
            <div>
              <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1 block">Medium</Label>
              <Input value={utmMedium} onChange={(e) => setUtmMedium(e.target.value)} className="h-9 text-xs" placeholder="paid / organic" />
            </div>
            <div>
              <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1 block">Campaign</Label>
              <Input value={utmCampaign} onChange={(e) => setUtmCampaign(e.target.value)} className="h-9 text-xs" placeholder="tools_launch" />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <Input
              value={utmContent}
              onChange={(e) => setUtmContent(e.target.value)}
              placeholder="Ad creative label (e.g. reel_v1)"
              className="h-9 text-xs sm:w-48 shrink-0"
            />
            <div className="flex-1 min-w-0 rounded-lg border bg-slate-50 dark:bg-zinc-900 px-3 py-2 font-mono text-[11px] text-slate-700 dark:text-slate-300 truncate">
              {builtUtm || "Enter a valid URL"}
            </div>
            <Button
              type="button"
              size="sm"
              onClick={() => void handleCopyUtm()}
              className="h-9 px-4 text-xs bg-[#0057FF] hover:bg-[#0046D5] text-white gap-1.5 shrink-0 cursor-pointer"
            >
              {copiedUtm ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              Copy UTM Link
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Campaign Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{form.id ? "Edit Ad Campaign" : "New Ad Campaign"}</DialogTitle>
            <DialogDescription>Track budgets, targeting, ad copy, and real conversion KPIs.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label className="text-xs mb-1 block">Campaign Name</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Free Tools — Lahore & Karachi" />
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <Label className="text-xs mb-1 block">Platform</Label>
                <Select value={form.platform} onValueChange={(v) => setForm({ ...form, platform: v as typeof form.platform })}>
                  <SelectTrigger className="w-full h-9 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="meta_both">FB + IG Ads</SelectItem>
                    {SOCIAL_PLATFORM_IDS.map((pid) => (
                      <SelectItem key={pid} value={pid}>{PLATFORM_META[pid].label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs mb-1 block">Objective</Label>
                <Select value={form.objective} onValueChange={(v) => setForm({ ...form, objective: v as AdCampaignObjective })}>
                  <SelectTrigger className="w-full h-9 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="traffic">Traffic</SelectItem>
                    <SelectItem value="whatsapp_leads">WhatsApp Leads</SelectItem>
                    <SelectItem value="conversions">Conversions</SelectItem>
                    <SelectItem value="awareness">Awareness</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs mb-1 block">Status</Label>
                <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v as AdCampaignStatus })}>
                  <SelectTrigger className="w-full h-9 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="draft">Draft</SelectItem>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="paused">Paused</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <Label className="text-xs mb-1 block">Daily Budget ({form.currency})</Label>
                <Input type="number" min="0" value={form.dailyBudget} onChange={(e) => setForm({ ...form, dailyBudget: Number(e.target.value) || 0 })} />
              </div>
              <div>
                <Label className="text-xs mb-1 block">Spend ({form.currency})</Label>
                <Input type="number" min="0" value={form.spend} onChange={(e) => setForm({ ...form, spend: Number(e.target.value) || 0 })} />
              </div>
              <div>
                <Label className="text-xs mb-1 block">Impressions</Label>
                <Input type="number" min="0" value={form.impressions} onChange={(e) => setForm({ ...form, impressions: Number(e.target.value) || 0 })} />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <Label className="text-xs mb-1 block">Clicks</Label>
                <Input type="number" min="0" value={form.clicks} onChange={(e) => setForm({ ...form, clicks: Number(e.target.value) || 0 })} />
              </div>
              <div>
                <Label className="text-xs mb-1 block">Leads / Demos</Label>
                <Input type="number" min="0" value={form.leads} onChange={(e) => setForm({ ...form, leads: Number(e.target.value) || 0 })} />
              </div>
              <div>
                <Label className="text-xs mb-1 block">Trial Signups</Label>
                <Input type="number" min="0" value={form.signups} onChange={(e) => setForm({ ...form, signups: Number(e.target.value) || 0 })} />
              </div>
            </div>
            <div>
              <Label className="text-xs mb-1 block">Landing / UTM URL</Label>
              <Input value={form.landingUrl} onChange={(e) => setForm({ ...form, landingUrl: e.target.value })} placeholder="https://psswwe.com/tools/..." />
            </div>
            <div>
              <Label className="text-xs mb-1 block">Target Audience</Label>
              <Input value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value })} placeholder="Lahore, Karachi · Age 23–55 · Courier, DHL, Export" />
            </div>
            <div>
              <Label className="text-xs mb-1 block">Ad Copy</Label>
              <Textarea rows={3} value={form.adCopy} onChange={(e) => setForm({ ...form, adCopy: e.target.value })} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button disabled={saving} onClick={() => void handleSave()} className="bg-[#0057FF] hover:bg-[#0046D5] text-white">
              {saving ? "Saving..." : form.id ? "Save Changes" : "Create Campaign"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
