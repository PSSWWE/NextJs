"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, KeyRound, RefreshCw, ShieldCheck, Trash2, Zap } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { MetaConnectionPublic, SocialMediaPayload } from "@/lib/saas/socialMediaRoadmap";

export function SocialAutoPostTab({
  metaConfig,
  onStateChange,
}: {
  metaConfig: MetaConnectionPublic;
  onStateChange: (next: SocialMediaPayload) => void;
}) {
  const [graphVersion, setGraphVersion] = useState(metaConfig.graphVersion || "v21.0");
  const [fbPageId, setFbPageId] = useState(metaConfig.fbPageId);
  const [igBusinessId, setIgBusinessId] = useState(metaConfig.igBusinessId);
  const [adAccountId, setAdAccountId] = useState(metaConfig.adAccountId);
  const [accessToken, setAccessToken] = useState("");
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [syncingFollowers, setSyncingFollowers] = useState(false);

  useEffect(() => {
    setGraphVersion(metaConfig.graphVersion || "v21.0");
    setFbPageId(metaConfig.fbPageId);
    setIgBusinessId(metaConfig.igBusinessId);
    setAdAccountId(metaConfig.adAccountId);
  }, [metaConfig]);

  const applyPayload = (json: SocialMediaPayload) => {
    onStateChange({
      pages: json.pages,
      posts: json.posts,
      campaigns: json.campaigns,
      metaConfig: json.metaConfig,
      seoSameAsValue: json.seoSameAsValue,
    });
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/saas/social-media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_meta_config",
          graphVersion,
          fbPageId,
          igBusinessId,
          adAccountId,
          ...(accessToken.trim() ? { accessToken: accessToken.trim() } : {}),
        }),
      });
      const json = (await res.json().catch(() => ({}))) as SocialMediaPayload & {
        success?: boolean;
        error?: string;
      };
      if (!res.ok || !json.success) {
        toast.error(json.error || "Failed to save Meta API settings");
        return;
      }
      setAccessToken("");
      applyPayload(json);
      toast.success("Meta Graph API credentials saved securely");
    } finally {
      setSaving(false);
    }
  };

  const handleClearToken = async () => {
    if (!window.confirm("Remove the saved Meta Page Access Token?")) return;
    setSaving(true);
    try {
      const res = await fetch("/api/saas/social-media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_meta_config",
          graphVersion,
          fbPageId,
          igBusinessId,
          adAccountId,
          clearToken: true,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as SocialMediaPayload & {
        success?: boolean;
        error?: string;
      };
      if (!res.ok || !json.success) return void toast.error(json.error || "Failed to clear token");
      applyPayload(json);
      toast.success("Meta token removed");
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async (syncFollowers = false) => {
    if (syncFollowers) setSyncingFollowers(true);
    else setTesting(true);
    try {
      const res = await fetch("/api/saas/social-media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: syncFollowers ? "sync_meta_followers" : "test_meta_connection",
        }),
      });
      const json = (await res.json().catch(() => ({}))) as SocialMediaPayload & {
        success?: boolean;
        error?: string;
        connection?: {
          page?: { name: string; followers: number };
          instagram?: { username: string; followers: number };
          adAccount?: { id: string; name: string; currency: string };
        };
      };
      if (!res.ok || !json.success) {
        toast.error(json.error || "Meta connection test failed");
        return;
      }
      applyPayload(json);
      const parts: string[] = [];
      if (json.connection?.page) parts.push(`FB: ${json.connection.page.name} (${json.connection.page.followers})`);
      if (json.connection?.instagram) parts.push(`IG: @${json.connection.instagram.username} (${json.connection.instagram.followers})`);
      if (json.connection?.adAccount) parts.push(`Ads: ${json.connection.adAccount.name}`);
      toast.success(
        syncFollowers
          ? `Followers synced! ${parts.join(" · ")}`
          : `Connected! ${parts.join(" · ")}`
      );
    } finally {
      setTesting(false);
      setSyncingFollowers(false);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
      <Card className="xl:col-span-2">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-[#0057FF]" />
                Meta Graph API (Auto-Poster &amp; Live Ads)
              </CardTitle>
              <CardDescription className="text-xs mt-0.5">
                Connect your Facebook Page, Instagram Business account, and Meta Ad Account. Access tokens stay strictly server-side and masked.
              </CardDescription>
            </div>
            <Badge
              variant="outline"
              className={
                metaConfig.hasAccessToken
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300"
                  : "bg-slate-100 text-slate-600"
              }
            >
              {metaConfig.hasAccessToken ? "Token Saved" : "Not Connected"}
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label className="text-xs mb-1 block">Facebook Page ID</Label>
              <Input
                value={fbPageId}
                onChange={(e) => setFbPageId(e.target.value)}
                placeholder="e.g. 61591659432052"
                className="font-mono text-xs"
              />
              {metaConfig.fbPageName && (
                <p className="text-[11px] text-emerald-600 mt-1 flex items-center gap-1">
                  <CheckCircle2 className="h-3 w-3" /> Verified: {metaConfig.fbPageName}
                </p>
              )}
            </div>
            <div>
              <Label className="text-xs mb-1 block">Instagram Business Account ID</Label>
              <Input
                value={igBusinessId}
                onChange={(e) => setIgBusinessId(e.target.value)}
                placeholder="e.g. 1784140..."
                className="font-mono text-xs"
              />
              {metaConfig.igUsername && (
                <p className="text-[11px] text-emerald-600 mt-1 flex items-center gap-1">
                  <CheckCircle2 className="h-3 w-3" /> Verified: @{metaConfig.igUsername}
                </p>
              )}
            </div>
            <div>
              <Label className="text-xs mb-1 block">Meta Ad Account ID (optional, for Live Ads)</Label>
              <Input
                value={adAccountId}
                onChange={(e) => setAdAccountId(e.target.value)}
                placeholder="e.g. act_1234567890"
                className="font-mono text-xs"
              />
            </div>
            <div>
              <Label className="text-xs mb-1 block">Graph API Version</Label>
              <Input
                value={graphVersion}
                onChange={(e) => setGraphVersion(e.target.value)}
                placeholder="v21.0"
                className="font-mono text-xs"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs block">
              Meta Long-Lived Page Access Token
              {metaConfig.hasAccessToken && (
                <span className="ml-2 font-mono text-[10px] text-muted-foreground">
                  (Current: {metaConfig.maskedToken})
                </span>
              )}
            </Label>
            <div className="flex gap-2">
              <Input
                type="password"
                value={accessToken}
                onChange={(e) => setAccessToken(e.target.value)}
                placeholder={
                  metaConfig.hasAccessToken
                    ? "Leave blank to keep existing token, or paste a new one"
                    : "Paste EAAG... token from Meta Graph API Explorer / System User"
                }
                className="font-mono text-xs"
              />
              {metaConfig.hasAccessToken && (
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  disabled={saving}
                  onClick={() => void handleClearToken()}
                  title="Revoke / remove saved token"
                  className="shrink-0 text-rose-500 hover:text-rose-700 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={testing || !metaConfig.hasAccessToken}
                onClick={() => void handleTest(false)}
                className="h-9 text-xs gap-1.5 cursor-pointer"
              >
                <Zap className="h-3.5 w-3.5" />
                {testing ? "Testing..." : "Test Connection"}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={syncingFollowers || !metaConfig.hasAccessToken}
                onClick={() => void handleTest(true)}
                className="h-9 text-xs gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${syncingFollowers ? "animate-spin" : ""}`} />
                Sync Live Followers
              </Button>
            </div>
            <Button
              type="button"
              size="sm"
              disabled={saving}
              onClick={() => void handleSave()}
              className="h-9 px-5 text-xs bg-[#0057FF] hover:bg-[#0046D5] text-white cursor-pointer"
            >
              {saving ? "Saving..." : "Save API Settings"}
            </Button>
          </div>
          {metaConfig.lastCheckedAt && (
            <p className="text-[11px] text-muted-foreground">
              Last verified: {new Date(metaConfig.lastCheckedAt).toLocaleString()}
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            4-Step Meta Setup Guide
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-xs text-slate-700 dark:text-slate-300">
          <ol className="space-y-2 list-decimal pl-4 leading-relaxed">
            <li>
              Open <strong>developers.facebook.com</strong> → create a <strong>Business</strong> app and add <em>Facebook Login</em> + <em>Instagram Graph API</em>.
            </li>
            <li>
              In <strong>Meta Business Settings → System Users</strong>, create an Admin System User, assign your Facebook Page, Instagram account, and Ad Account.
            </li>
            <li>
              Generate a <strong>never-expiring token</strong> with these permissions:
              <code className="block mt-1 p-2 rounded bg-slate-100 dark:bg-zinc-900 font-mono text-[10px] break-all">
                pages_manage_posts, pages_read_engagement, instagram_basic, instagram_content_publish, ads_read
              </code>
            </li>
            <li>
              Paste the <strong>Page ID</strong>, <strong>IG Business ID</strong>, optional <strong>Ad Account ID</strong>, and token here → click <strong>Save</strong> then <strong>Test Connection</strong>.
            </li>
          </ol>
          <p className="text-[11px] text-muted-foreground pt-2 border-t">
            <strong>Important:</strong> Instagram auto-publishing requires each post to include a publicly reachable <strong>Image URL</strong> (<code>https://...</code>, ideally <code>1080×1080</code> PNG/JPG). Facebook supports both text+link and photo posts. YouTube uploads remain copy-ready for YouTube Studio.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
