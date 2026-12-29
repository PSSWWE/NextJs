"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Globe2,
  Link2,
  Megaphone,
  Plus,
  Search,
  Send,
  Share2,
  Sparkles,
  Target,
  Trash2,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { KpiGrid, PageHeader, SuperAdminGuard } from "@/components/dashboard";
import { SocialAdsTab } from "@/components/dashboard/saas/SocialAdsTab";
import { SocialAutoPostTab } from "@/components/dashboard/saas/SocialAutoPostTab";
import { SaasIconBadge } from "@/components/dashboard/saas/useSaasOrgs";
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
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  PLATFORM_META,
  SOCIAL_PLATFORM_IDS,
  WEEKLY_STRATEGY,
  type SocialContentFormat,
  type SocialMediaPayload,
  type SocialPageConfig,
  type SocialPlatformId,
  type SocialPostItem,
  type SocialPostStatus,
} from "@/lib/saas/socialMediaRoadmap";

const POST_FORMATS: SocialContentFormat[] = [
  "Post",
  "Reel / Short",
  "Carousel",
  "Video",
  "Story / Poll",
  "Case Study",
];

const STATUS_META: Record<SocialPostStatus, { label: string; cls: string }> = {
  idea: {
    label: "Idea",
    cls: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700",
  },
  draft: {
    label: "Draft",
    cls: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900",
  },
  scheduled: {
    label: "Scheduled",
    cls: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-900",
  },
  published: {
    label: "Published",
    cls: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900",
  },
};

function escapeCsvCell(value: unknown): string {
  const s = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

const EMPTY_POST_FORM = {
  id: "",
  day: 1,
  platform: "facebook" as SocialPlatformId | "all",
  format: "Post" as SocialContentFormat,
  title: "",
  caption: "",
  hashtags: "",
  ctaUrl: "https://psswwe.com/tools",
  imageUrl: "",
  postTimePkt: "8:00 PM PKT",
  status: "idea" as SocialPostStatus,
  notes: "",
};

function SocialMediaManagerContent() {
  const [data, setData] = useState<SocialMediaPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState("pages");
  const [seeding, setSeeding] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Page edit modal
  const [editingPage, setEditingPage] = useState<SocialPageConfig | null>(null);
  const [pageSaving, setPageSaving] = useState(false);

  // Calendar filters & post modal
  const [weekFilter, setWeekFilter] = useState<"all" | "1" | "2" | "3" | "4">("all");
  const [platformFilter, setPlatformFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [postDialogOpen, setPostDialogOpen] = useState(false);
  const [postForm, setPostForm] = useState(EMPTY_POST_FORM);
  const [postSaving, setPostSaving] = useState(false);
  const [publishingKey, setPublishingKey] = useState<string | null>(null);

  const applyPayload = useCallback((json: SocialMediaPayload) => {
    setData({
      pages: json.pages,
      posts: json.posts,
      campaigns: json.campaigns ?? [],
      metaConfig: json.metaConfig,
      seoSameAsValue: json.seoSameAsValue,
    });
  }, []);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await fetch("/api/saas/social-media", { cache: "no-store" });
      const json = (await res.json().catch(() => ({}))) as SocialMediaPayload & {
        success?: boolean;
        error?: string;
      };
      if (!res.ok || !json.success) {
        toast.error(json.error || "Failed to load social media workspace");
        return;
      }
      applyPayload(json);
    } catch {
      toast.error("Network error while loading social media panel");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [applyPayload]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const copyText = async (key: string, text: string, label: string) => {
    if (!text) return void toast.info("Nothing to copy yet.");
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      toast.success(label);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      toast.error("Failed to copy to clipboard");
    }
  };

  const handleSavePage = async () => {
    if (!editingPage) return;
    setPageSaving(true);
    try {
      const res = await fetch("/api/saas/social-media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "save_page", ...editingPage }),
      });
      const json = (await res.json().catch(() => ({}))) as SocialMediaPayload & {
        success?: boolean;
        error?: string;
      };
      if (!res.ok || !json.success) {
        toast.error(json.error || "Failed to save page");
        return;
      }
      applyPayload(json);
      setEditingPage(null);
      toast.success(`${editingPage.name} updated`);
    } finally {
      setPageSaving(false);
    }
  };

  const handleTogglePage = async (page: SocialPageConfig, enabled: boolean) => {
    try {
      const res = await fetch("/api/saas/social-media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "save_page", ...page, enabled }),
      });
      const json = (await res.json().catch(() => ({}))) as SocialMediaPayload & {
        success?: boolean;
        error?: string;
      };
      if (!res.ok || !json.success) {
        toast.error(json.error || "Failed to update page status");
        return;
      }
      applyPayload(json);
      toast.success(`${page.name} ${enabled ? "enabled" : "paused"}`);
    } catch {
      toast.error("Network error updating page");
    }
  };

  const handleSeedRoadmap = async () => {
    setSeeding(true);
    try {
      const res = await fetch("/api/saas/social-media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "seed_roadmap" }),
      });
      const json = (await res.json().catch(() => ({}))) as SocialMediaPayload & {
        success?: boolean;
        error?: string;
        inserted?: number;
        skipped?: number;
      };
      if (!res.ok || !json.success) {
        toast.error(json.error || "Failed to load 30-day roadmap");
        return;
      }
      applyPayload(json);
      const ins = json.inserted ?? 0;
      toast.success(
        ins > 0
          ? `Loaded ${ins} post${ins === 1 ? "" : "s"} into your 30-day calendar!`
          : "All 30 roadmap posts are already loaded."
      );
      setActiveTab("calendar");
    } finally {
      setSeeding(false);
    }
  };

  const handleSavePost = async () => {
    if (!postForm.title.trim()) return void toast.error("Post title is required.");
    setPostSaving(true);
    try {
      const res = await fetch("/api/saas/social-media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_post",
          ...(postForm.id ? { id: postForm.id } : {}),
          day: postForm.day,
          platform: postForm.platform,
          format: postForm.format,
          title: postForm.title,
          caption: postForm.caption,
          hashtags: postForm.hashtags,
          ctaUrl: postForm.ctaUrl,
          imageUrl: postForm.imageUrl,
          postTimePkt: postForm.postTimePkt,
          status: postForm.status,
          notes: postForm.notes,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as SocialMediaPayload & {
        success?: boolean;
        error?: string;
      };
      if (!res.ok || !json.success) {
        toast.error(json.error || "Failed to save post");
        return;
      }
      applyPayload(json);
      setPostDialogOpen(false);
      toast.success(postForm.id ? "Post updated" : "Post added to calendar");
    } finally {
      setPostSaving(false);
    }
  };

  const handlePublishPost = async (post: SocialPostItem, target: "facebook" | "instagram") => {
    const key = `${post.id}:${target}`;
    setPublishingKey(key);
    try {
      const res = await fetch("/api/saas/social-media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "publish_post", id: post.id, target }),
      });
      const json = (await res.json().catch(() => ({}))) as SocialMediaPayload & {
        success?: boolean;
        error?: string;
        externalPostId?: string;
      };
      if (!res.ok || !json.success) {
        toast.error(json.error || `Failed to publish to ${target}`);
        return;
      }
      applyPayload(json);
      toast.success(
        `Published Day ${post.day} to ${target === "facebook" ? "Facebook Page" : "Instagram"}${json.externalPostId ? ` (${json.externalPostId})` : ""}!`
      );
    } catch {
      toast.error(`Network error publishing to ${target}`);
    } finally {
      setPublishingKey(null);
    }
  };

  const handleStatusChange = async (postId: string, status: SocialPostStatus) => {
    try {
      const res = await fetch("/api/saas/social-media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update_post_status", id: postId, status }),
      });
      const json = (await res.json().catch(() => ({}))) as SocialMediaPayload & {
        success?: boolean;
        error?: string;
      };
      if (!res.ok || !json.success) {
        toast.error(json.error || "Failed to update status");
        return;
      }
      applyPayload(json);
      toast.success(`Marked as ${STATUS_META[status].label}`);
    } catch {
      toast.error("Failed to update post status");
    }
  };

  const handleDeletePost = async (post: SocialPostItem) => {
    if (!window.confirm(`Delete Day ${post.day} post "${post.title}"?`)) return;
    try {
      const res = await fetch(`/api/saas/social-media?id=${encodeURIComponent(post.id)}`, {
        method: "DELETE",
      });
      const json = (await res.json().catch(() => ({}))) as SocialMediaPayload & {
        success?: boolean;
        error?: string;
      };
      if (!res.ok || !json.success) {
        toast.error(json.error || "Failed to delete post");
        return;
      }
      applyPayload(json);
      toast.success("Post deleted");
    } catch {
      toast.error("Failed to delete post");
    }
  };

  const pages = useMemo(() => data?.pages ?? [], [data?.pages]);
  const posts = useMemo(() => data?.posts ?? [], [data?.posts]);

  const activePages = pages.filter((p) => p.enabled).length;
  const totalFollowers = pages.reduce((sum, p) => sum + p.followers, 0);
  const totalGoal = pages.reduce((sum, p) => sum + p.goal, 0);
  const goalPct = totalGoal > 0 ? Math.min(100, Math.round((totalFollowers / totalGoal) * 100)) : 0;
  const scheduledCount = posts.filter((p) => p.status === "scheduled").length;
  const publishedCount = posts.filter((p) => p.status === "published").length;

  const filteredPosts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return posts.filter((p) => {
      if (weekFilter !== "all" && String(p.week) !== weekFilter) return false;
      if (platformFilter !== "all" && p.platform !== platformFilter) return false;
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      if (
        q &&
        !p.title.toLowerCase().includes(q) &&
        !p.caption.toLowerCase().includes(q) &&
        !p.hashtags.toLowerCase().includes(q) &&
        !p.format.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [posts, weekFilter, platformFilter, statusFilter, searchTerm]);

  const handleExportCsv = () => {
    if (filteredPosts.length === 0) return void toast.info("No posts to export.");
    const header = ["Day", "Week", "Platform", "Format", "Status", "Time (PKT)", "Title", "Caption", "Hashtags", "CTA URL", "Notes"]
      .map(escapeCsvCell)
      .join(",");
    const rows = filteredPosts.map((p) =>
      [p.day, `Week ${p.week}`, p.platform, p.format, p.status, p.postTimePkt, p.title, p.caption, p.hashtags, p.ctaUrl, p.notes]
        .map(escapeCsvCell)
        .join(",")
    );
    const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "pss-30-day-social-roadmap.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Exported 30-day roadmap CSV");
  };

  return (
    <div className="space-y-5">
      <PageHeader
        showBackButton
        backHref="/dashboard/saas/organizations"
        icon={
          <SaasIconBadge tone="blue">
            <Share2 className="h-5 w-5" />
          </SaasIconBadge>
        }
        title="Social Media Manager"
        description="Manage connected social pages, SEO sameAs links, follower goals, and your 30-day PSS content calendar."
        onRefresh={() => void loadData(true)}
        refreshing={refreshing}
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!data?.seoSameAsValue}
              onClick={() =>
                void copyText(
                  "seo",
                  data?.seoSameAsValue || "",
                  "Copied NEXT_PUBLIC_SOCIAL_LINKS value"
                )
              }
              className="h-9 gap-1.5 text-xs font-semibold cursor-pointer"
            >
              {copiedKey === "seo" ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Link2 className="h-3.5 w-3.5" />
              )}
              Copy SEO Links
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={seeding}
              onClick={() => void handleSeedRoadmap()}
              className="h-9 gap-1.5 text-xs font-semibold bg-[#0057FF] hover:bg-[#0046D5] text-white cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {seeding ? "Loading..." : "Load 30-Day Roadmap"}
            </Button>
          </>
        }
      />

      <KpiGrid
        columns={6}
        loading={loading && !data}
        items={[
          {
            id: "pages",
            title: "Active Pages",
            value: `${activePages} / ${pages.length || 6}`,
            icon: <Globe2 className="h-4 w-4" />,
            iconBgClass: "bg-blue-50 text-blue-600 dark:bg-blue-950/30 dark:text-blue-400",
          },
          {
            id: "followers",
            title: "Total Followers",
            value: totalFollowers.toLocaleString("en-US"),
            icon: <Users className="h-4 w-4" />,
            iconBgClass: "bg-indigo-50 text-indigo-600 dark:bg-indigo-950/30 dark:text-indigo-400",
          },
          {
            id: "goal",
            title: "Goal Progress",
            value: `${goalPct}%`,
            icon: <Target className="h-4 w-4" />,
            iconBgClass: "bg-violet-50 text-violet-600 dark:bg-violet-950/30 dark:text-violet-400",
          },
          {
            id: "planned",
            title: "Planned Posts",
            value: posts.length,
            icon: <Calendar className="h-4 w-4" />,
            iconBgClass: "bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-slate-300",
          },
          {
            id: "scheduled",
            title: "Scheduled",
            value: scheduledCount,
            icon: <Clock className="h-4 w-4" />,
            iconBgClass: "bg-amber-50 text-amber-600 dark:bg-amber-950/30 dark:text-amber-400",
          },
          {
            id: "published",
            title: "Published",
            value: publishedCount,
            icon: <CheckCircle2 className="h-4 w-4" />,
            iconBgClass: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/30 dark:text-emerald-400",
          },
        ]}
      />

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="grid w-full sm:w-auto sm:inline-grid grid-cols-2 sm:grid-cols-5 h-auto sm:h-10 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 p-1 gap-1">
          <TabsTrigger value="pages" className="text-xs font-semibold rounded-lg cursor-pointer">
            Pages ({activePages})
          </TabsTrigger>
          <TabsTrigger value="calendar" className="text-xs font-semibold rounded-lg cursor-pointer">
            Calendar ({posts.length})
          </TabsTrigger>
          <TabsTrigger value="ads" className="text-xs font-semibold rounded-lg cursor-pointer gap-1">
            <Megaphone className="h-3.5 w-3.5" /> Ad Campaigns ({data?.campaigns?.length ?? 0})
          </TabsTrigger>
          <TabsTrigger value="autopost" className="text-xs font-semibold rounded-lg cursor-pointer gap-1">
            <Send className="h-3.5 w-3.5" /> Auto-Poster API
          </TabsTrigger>
          <TabsTrigger value="playbook" className="text-xs font-semibold rounded-lg cursor-pointer">
            Playbook
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: PAGES & PROFILES */}
        <TabsContent value="pages" className="space-y-4 mt-0">
          {data?.seoSameAsValue && (
            <Card className="border-emerald-200 dark:border-emerald-900 bg-emerald-50/50 dark:bg-emerald-950/20">
              <CardContent className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
                    Google Search Console SEO Schema (Hostinger Env Var)
                  </p>
                  <p className="text-[11px] font-mono text-slate-600 dark:text-slate-300 truncate mt-0.5">
                    NEXT_PUBLIC_SOCIAL_LINKS={data.seoSameAsValue}
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    void copyText(
                      "env",
                      `NEXT_PUBLIC_SOCIAL_LINKS=${data.seoSameAsValue}`,
                      "Copied Hostinger environment variable line"
                    )
                  }
                  className="h-8 text-xs shrink-0 gap-1.5 bg-white dark:bg-zinc-900 cursor-pointer"
                >
                  {copiedKey === "env" ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  Copy Line
                </Button>
              </CardContent>
            </Card>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {pages.map((page) => {
              const meta = PLATFORM_META[page.id];
              const pct = page.goal > 0 ? Math.min(100, Math.round((page.followers / page.goal) * 100)) : 0;
              return (
                <Card key={page.id} className="flex flex-col justify-between">
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Badge variant="outline" className={`text-[10px] font-bold ${meta.badgeCls}`}>
                            {meta.label}
                          </Badge>
                          <span className="text-[11px] text-muted-foreground font-mono truncate">
                            {page.handle || "No handle"}
                          </span>
                        </div>
                        <CardTitle className="text-base mt-1.5">{page.name}</CardTitle>
                        <CardDescription className="text-[11px]">
                          {meta.cadence} · Best: {meta.bestTimePkt}
                        </CardDescription>
                      </div>
                      <Switch
                        checked={page.enabled}
                        onCheckedChange={(checked) => void handleTogglePage(page, checked)}
                        aria-label={`Toggle ${page.name}`}
                      />
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-3 text-xs">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-muted-foreground">Followers</span>
                        <span className="font-bold tabular-nums">
                          {page.followers.toLocaleString("en-US")} / {page.goal.toLocaleString("en-US")} ({pct}%)
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#0057FF] transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    {page.url ? (
                      <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 dark:bg-zinc-900 border px-2.5 py-1.5">
                        <span className="truncate text-[11px] font-mono text-slate-600 dark:text-slate-300">
                          {page.url}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => void copyText(`url-${page.id}`, page.url, `Copied ${page.name} URL`)}
                            className="p-1 rounded hover:bg-slate-200 dark:hover:bg-zinc-800 cursor-pointer"
                            title="Copy URL"
                          >
                            <Copy className="h-3 w-3" />
                          </button>
                          <a
                            href={page.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1 rounded hover:bg-slate-200 dark:hover:bg-zinc-800"
                            title="Open page"
                          >
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                      </div>
                    ) : (
                      <p className="text-[11px] text-amber-600 dark:text-amber-400">
                        Add your live page URL so it can be included in SEO schema.
                      </p>
                    )}

                    <p className="text-[11px] text-muted-foreground line-clamp-2">{page.bio}</p>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => void copyText(`bio-${page.id}`, page.bio, `Copied ${page.name} bio`)}
                        className="h-7 px-2.5 text-[11px] gap-1 cursor-pointer"
                      >
                        <Copy className="h-3 w-3" /> Copy Bio
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => setEditingPage({ ...page })}
                        className="h-7 px-3 text-[11px] gap-1 cursor-pointer"
                      >
                        <Edit3 className="h-3 w-3" /> Edit Page
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>

        {/* TAB 2: 30-DAY CONTENT CALENDAR */}
        <TabsContent value="calendar" className="space-y-3 mt-0">
          <Card>
            <CardContent className="p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-56">
                  <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <Input
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search posts or captions..."
                    className="h-8 pl-8 text-xs"
                  />
                </div>
                <Select value={weekFilter} onValueChange={(v) => setWeekFilter(v as typeof weekFilter)}>
                  <SelectTrigger className="h-8 w-28 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Weeks</SelectItem>
                    <SelectItem value="1">Week 1</SelectItem>
                    <SelectItem value="2">Week 2</SelectItem>
                    <SelectItem value="3">Week 3</SelectItem>
                    <SelectItem value="4">Week 4</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={platformFilter} onValueChange={setPlatformFilter}>
                  <SelectTrigger className="h-8 w-36 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Platforms</SelectItem>
                    {SOCIAL_PLATFORM_IDS.map((pid) => (
                      <SelectItem key={pid} value={pid}>{PLATFORM_META[pid].label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="h-8 w-32 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Status</SelectItem>
                    <SelectItem value="idea">Idea</SelectItem>
                    <SelectItem value="draft">Draft</SelectItem>
                    <SelectItem value="scheduled">Scheduled</SelectItem>
                    <SelectItem value="published">Published</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleExportCsv}
                  className="h-8 px-3 text-xs gap-1.5 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" /> CSV
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    setPostForm({
                      ...EMPTY_POST_FORM,
                      day: Math.min(30, posts.length + 1),
                    });
                    setPostDialogOpen(true);
                  }}
                  className="h-8 px-3 text-xs bg-[#0057FF] hover:bg-[#0046D5] text-white gap-1.5 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" /> New Post
                </Button>
              </div>
            </CardContent>
          </Card>

          {filteredPosts.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center space-y-3">
                <p className="text-sm font-semibold">
                  {posts.length === 0
                    ? "Your 30-day calendar is empty."
                    : "No posts match your current filters."}
                </p>
                {posts.length === 0 && (
                  <Button
                    type="button"
                    disabled={seeding}
                    onClick={() => void handleSeedRoadmap()}
                    className="h-9 bg-[#0057FF] hover:bg-[#0046D5] text-white text-xs gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5" /> Load 30-Day PSS Roadmap
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {filteredPosts.map((post) => {
                const plat =
                  post.platform === "all"
                    ? { label: "All Channels", badgeCls: "bg-slate-100 text-slate-700 border-slate-300" }
                    : PLATFORM_META[post.platform];
                const fullCopy = [post.caption, post.ctaUrl, post.hashtags].filter(Boolean).join("\n\n");
                return (
                  <Card key={post.id} className="flex flex-col justify-between">
                    <CardContent className="p-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white dark:bg-white dark:text-slate-900 text-[10px] font-bold font-mono">
                            Day {post.day}
                          </span>
                          <Badge variant="outline" className="text-[10px]">W{post.week}</Badge>
                          <Badge variant="outline" className={`text-[10px] font-semibold ${plat.badgeCls}`}>
                            {plat.label}
                          </Badge>
                          <Badge variant="outline" className="text-[10px]">{post.format}</Badge>
                        </div>

                        <Select
                          value={post.status}
                          onValueChange={(v) => void handleStatusChange(post.id, v as SocialPostStatus)}
                        >
                          <SelectTrigger className={`h-6 w-28 text-[10px] font-bold px-2 border ${STATUS_META[post.status].cls}`}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="idea">Idea</SelectItem>
                            <SelectItem value="draft">Draft</SelectItem>
                            <SelectItem value="scheduled">Scheduled</SelectItem>
                            <SelectItem value="published">Published</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                          {post.title}
                        </h3>
                        <p className="text-xs text-muted-foreground mt-1 line-clamp-3 leading-relaxed">
                          {post.caption}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" /> {post.postTimePkt}
                        </span>
                        {post.ctaUrl && (
                          <a
                            href={post.ctaUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#0057FF] hover:underline truncate max-w-[230px]"
                          >
                            {post.ctaUrl}
                          </a>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              void copyText(`post-${post.id}`, fullCopy, `Copied Day ${post.day} caption`)
                            }
                            className="h-7 px-2.5 text-[11px] gap-1 cursor-pointer"
                          >
                            {copiedKey === `post-${post.id}` ? (
                              <Check className="h-3 w-3 text-emerald-600" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                            Copy
                          </Button>
                          {(post.platform === "facebook" || post.platform === "all") && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={!data?.metaConfig?.hasAccessToken || publishingKey === `${post.id}:facebook`}
                              onClick={() => void handlePublishPost(post, "facebook")}
                              title={data?.metaConfig?.hasAccessToken ? "Publish directly to Facebook Page via Meta Graph API" : "Connect Meta token in Auto-Poster API tab first"}
                              className="h-7 px-2.5 text-[11px] gap-1 text-blue-700 border-blue-200 hover:bg-blue-50 cursor-pointer"
                            >
                              <Send className="h-3 w-3" />
                              {publishingKey === `${post.id}:facebook` ? "Posting..." : "Post FB"}
                            </Button>
                          )}
                          {(post.platform === "instagram" || post.platform === "all") && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={!data?.metaConfig?.hasAccessToken || publishingKey === `${post.id}:instagram`}
                              onClick={() => void handlePublishPost(post, "instagram")}
                              title={data?.metaConfig?.hasAccessToken ? "Publish directly to Instagram Business via Meta Graph API (requires public Image URL)" : "Connect Meta token in Auto-Poster API tab first"}
                              className="h-7 px-2.5 text-[11px] gap-1 text-pink-700 border-pink-200 hover:bg-pink-50 cursor-pointer"
                            >
                              <Send className="h-3 w-3" />
                              {publishingKey === `${post.id}:instagram` ? "Posting..." : "Post IG"}
                            </Button>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => {
                              setPostForm({
                                id: post.id,
                                day: post.day,
                                platform: post.platform,
                                format: post.format,
                                title: post.title,
                                caption: post.caption,
                                hashtags: post.hashtags,
                                ctaUrl: post.ctaUrl,
                                imageUrl: post.imageUrl || "",
                                postTimePkt: post.postTimePkt,
                                status: post.status,
                                notes: post.notes,
                              });
                              setPostDialogOpen(true);
                            }}
                            className="h-7 w-7 cursor-pointer"
                            title="Edit post"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => void handleDeletePost(post)}
                            className="h-7 w-7 text-rose-500 hover:text-rose-700 cursor-pointer"
                            title="Delete post"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                      {post.externalPostId && (
                        <p className="text-[10px] font-mono text-emerald-700 dark:text-emerald-400">
                          Published via Meta API · ID: {post.externalPostId}
                        </p>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* TAB 3: AD CAMPAIGNS & UTM BUILDER */}
        <TabsContent value="ads" className="mt-0">
          {data?.metaConfig && (
            <SocialAdsTab
              campaigns={data.campaigns ?? []}
              metaConfig={data.metaConfig}
              onStateChange={applyPayload}
            />
          )}
        </TabsContent>

        {/* TAB 4: META AUTO-POSTER API */}
        <TabsContent value="autopost" className="mt-0">
          {data?.metaConfig && (
            <SocialAutoPostTab metaConfig={data.metaConfig} onStateChange={applyPayload} />
          )}
        </TabsContent>

        {/* TAB 5: 1-MONTH PLAYBOOK */}
        <TabsContent value="playbook" className="space-y-4 mt-0">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {WEEKLY_STRATEGY.map((w) => (
              <Card key={w.week}>
                <CardHeader className="pb-2">
                  <Badge variant="outline" className="w-fit text-[10px] font-bold">
                    Week {w.week}
                  </Badge>
                  <CardTitle className="text-base mt-1">{w.title}</CardTitle>
                  <CardDescription className="text-xs">{w.goal}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2 text-xs">
                  <p className="text-slate-700 dark:text-slate-300">
                    <span className="font-semibold">Focus:</span> {w.focus}
                  </p>
                  <p className="text-emerald-700 dark:text-emerald-400 font-semibold">
                    KPI Target: {w.kpiTarget}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Daily 25-Minute Routine &amp; Conversion Funnel</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="space-y-2">
                <p className="font-bold uppercase tracking-wider text-[10px] text-muted-foreground">
                  Daily Routine
                </p>
                <ul className="space-y-1.5 list-disc pl-4 text-slate-700 dark:text-slate-300">
                  <li><strong>5 min:</strong> Reply to all comments, DMs &amp; WhatsApp messages.</li>
                  <li><strong>10 min:</strong> Publish or schedule today&apos;s post from the 30-Day Calendar tab.</li>
                  <li><strong>5 min:</strong> Comment helpfully inside 2–3 courier, freight, or e-commerce groups.</li>
                  <li><strong>5 min:</strong> Share the post to Instagram/Facebook Stories with a direct tool link.</li>
                </ul>
              </div>
              <div className="space-y-2">
                <p className="font-bold uppercase tracking-wider text-[10px] text-muted-foreground">
                  Lead Funnel
                </p>
                <ul className="space-y-1.5 list-disc pl-4 text-slate-700 dark:text-slate-300">
                  <li><strong>Top (Awareness):</strong> 30s Reels/Shorts solving real shipping pain points.</li>
                  <li><strong>Middle (Value):</strong> Send traffic to free tools at <code>psswwe.com/tools</code>.</li>
                  <li><strong>Capture:</strong> Invite viewers to DM &ldquo;DEMO&rdquo; or join WhatsApp Channel.</li>
                  <li><strong>Close (SaaS):</strong> Convert to 7-day free trial at <code>psswwe.com/auth/signup</code>.</li>
                </ul>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Edit Social Page Dialog */}
      <Dialog open={editingPage !== null} onOpenChange={(o) => !o && setEditingPage(null)}>
        <DialogContent className="sm:max-w-lg">
          {editingPage && (
            <>
              <DialogHeader>
                <DialogTitle>Edit {editingPage.name}</DialogTitle>
                <DialogDescription>
                  Store profile links, follower counts, goals, and bio copy for quick access and SEO schema.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs mb-1 block">Display Name</Label>
                    <Input
                      value={editingPage.name}
                      onChange={(e) => setEditingPage({ ...editingPage, name: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label className="text-xs mb-1 block">Handle / Username</Label>
                    <Input
                      value={editingPage.handle}
                      onChange={(e) => setEditingPage({ ...editingPage, handle: e.target.value })}
                      placeholder="@psswwe"
                    />
                  </div>
                </div>
                <div>
                  <Label className="text-xs mb-1 block">Page URL</Label>
                  <Input
                    value={editingPage.url}
                    onChange={(e) => setEditingPage({ ...editingPage, url: e.target.value })}
                    placeholder="https://www.facebook.com/..."
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs mb-1 block">Current Followers</Label>
                    <Input
                      type="number"
                      min="0"
                      value={editingPage.followers}
                      onChange={(e) =>
                        setEditingPage({ ...editingPage, followers: Number(e.target.value) || 0 })
                      }
                    />
                  </div>
                  <div>
                    <Label className="text-xs mb-1 block">Monthly Goal</Label>
                    <Input
                      type="number"
                      min="0"
                      value={editingPage.goal}
                      onChange={(e) =>
                        setEditingPage({ ...editingPage, goal: Number(e.target.value) || 0 })
                      }
                    />
                  </div>
                </div>
                <div>
                  <Label className="text-xs mb-1 block">Bio / About Text</Label>
                  <Textarea
                    rows={3}
                    value={editingPage.bio}
                    onChange={(e) => setEditingPage({ ...editingPage, bio: e.target.value })}
                  />
                </div>
                <div>
                  <Label className="text-xs mb-1 block">Internal Notes</Label>
                  <Textarea
                    rows={2}
                    value={editingPage.notes}
                    onChange={(e) => setEditingPage({ ...editingPage, notes: e.target.value })}
                  />
                </div>
                <div className="flex items-center justify-between pt-1">
                  <Label className="text-xs">Active &amp; include in SEO sameAs export</Label>
                  <Switch
                    checked={editingPage.enabled}
                    onCheckedChange={(enabled) => setEditingPage({ ...editingPage, enabled })}
                  />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setEditingPage(null)}>Cancel</Button>
                <Button
                  disabled={pageSaving}
                  onClick={() => void handleSavePage()}
                  className="bg-[#0057FF] hover:bg-[#0046D5] text-white"
                >
                  {pageSaving ? "Saving..." : "Save Page"}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Add / Edit Calendar Post Dialog */}
      <Dialog open={postDialogOpen} onOpenChange={setPostDialogOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{postForm.id ? "Edit Post" : "Add Calendar Post"}</DialogTitle>
            <DialogDescription>Schedule or refine content for your 30-day social media roadmap.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label className="text-xs mb-1 block">Day (1–31)</Label>
                <Input
                  type="number"
                  min="1"
                  max="31"
                  value={postForm.day}
                  onChange={(e) => setPostForm({ ...postForm, day: Number(e.target.value) || 1 })}
                />
              </div>
              <div>
                <Label className="text-xs mb-1 block">Platform</Label>
                <Select
                  value={postForm.platform}
                  onValueChange={(v) => setPostForm({ ...postForm, platform: v as typeof postForm.platform })}
                >
                  <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Channels</SelectItem>
                    {SOCIAL_PLATFORM_IDS.map((pid) => (
                      <SelectItem key={pid} value={pid}>{PLATFORM_META[pid].label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs mb-1 block">Format</Label>
                <Select
                  value={postForm.format}
                  onValueChange={(v) => setPostForm({ ...postForm, format: v as SocialContentFormat })}
                >
                  <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {POST_FORMATS.map((f) => (
                      <SelectItem key={f} value={f}>{f}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label className="text-xs mb-1 block">Title</Label>
              <Input
                value={postForm.title}
                onChange={(e) => setPostForm({ ...postForm, title: e.target.value })}
                placeholder="e.g. Spotlight: Remote Area Lookup"
              />
            </div>
            <div>
              <Label className="text-xs mb-1 block">Caption</Label>
              <Textarea
                rows={4}
                value={postForm.caption}
                onChange={(e) => setPostForm({ ...postForm, caption: e.target.value })}
              />
            </div>
            <div>
              <Label className="text-xs mb-1 block">Hashtags</Label>
              <Input
                value={postForm.hashtags}
                onChange={(e) => setPostForm({ ...postForm, hashtags: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-xs mb-1 block">Target CTA URL</Label>
                <Input
                  value={postForm.ctaUrl}
                  onChange={(e) => setPostForm({ ...postForm, ctaUrl: e.target.value })}
                  placeholder="https://psswwe.com/tools"
                />
              </div>
              <div>
                <Label className="text-xs mb-1 block">Post Time (PKT)</Label>
                <Input
                  value={postForm.postTimePkt}
                  onChange={(e) => setPostForm({ ...postForm, postTimePkt: e.target.value })}
                />
              </div>
            </div>
            <div>
              <Label className="text-xs mb-1 block">
                Public Image URL <span className="text-muted-foreground font-normal">(required for Instagram auto-post, optional for Facebook photo post)</span>
              </Label>
              <Input
                value={postForm.imageUrl}
                onChange={(e) => setPostForm({ ...postForm, imageUrl: e.target.value })}
                placeholder="https://psswwe.com/images/rate-calculator-1080x1080.png"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs mb-1 block">Status</Label>
                <Select
                  value={postForm.status}
                  onValueChange={(v) => setPostForm({ ...postForm, status: v as SocialPostStatus })}
                >
                  <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="idea">Idea</SelectItem>
                    <SelectItem value="draft">Draft</SelectItem>
                    <SelectItem value="scheduled">Scheduled</SelectItem>
                    <SelectItem value="published">Published</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs mb-1 block">Internal Notes</Label>
                <Input
                  value={postForm.notes}
                  onChange={(e) => setPostForm({ ...postForm, notes: e.target.value })}
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPostDialogOpen(false)}>Cancel</Button>
            <Button
              disabled={postSaving}
              onClick={() => void handleSavePost()}
              className="bg-[#0057FF] hover:bg-[#0046D5] text-white"
            >
              {postSaving ? "Saving..." : postForm.id ? "Save Changes" : "Add Post"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function SaasSocialMediaPage() {
  return (
    <SuperAdminGuard>
      <SocialMediaManagerContent />
    </SuperAdminGuard>
  );
}
