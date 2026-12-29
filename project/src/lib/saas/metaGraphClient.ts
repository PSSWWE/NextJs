import type { AdCampaignObjective, AdCampaignStatus, SocialAdCampaign } from "@/lib/saas/socialMediaRoadmap";

export interface MetaCredentials {
  graphVersion: string;
  fbPageId: string;
  igBusinessId: string;
  adAccountId: string;
  accessToken: string;
}

interface GraphErrorBody {
  error?: { message?: string; code?: number; type?: string };
}

function normalizeGraphVersion(raw?: string): string {
  const v = (raw || "v21.0").trim();
  return /^v\d{1,2}\.\d$/.test(v) ? v : "v21.0";
}

function normalizeAdAccountId(raw: string): string {
  const cleaned = raw.trim().replace(/^act_/i, "");
  return cleaned ? `act_${cleaned}` : "";
}

async function graphFetch<T>(
  url: string,
  token: string,
  init?: RequestInit
): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  try {
    const res = await fetch(url, {
      ...init,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(init?.headers ?? {}),
      },
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
    const json = (await res.json().catch(() => ({}))) as T & GraphErrorBody;
    if (!res.ok || json.error) {
      const msg = json.error?.message || `Meta Graph API error (HTTP ${res.status})`;
      return { ok: false, error: msg };
    }
    return { ok: true, data: json };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to reach Meta Graph API";
    return { ok: false, error: msg };
  }
}

export async function testMetaConnection(creds: MetaCredentials): Promise<{
  ok: boolean;
  error?: string;
  page?: { id: string; name: string; followers: number };
  instagram?: { id: string; username: string; followers: number };
  adAccount?: { id: string; name: string; currency: string; status: number };
}> {
  if (!creds.accessToken) {
    return { ok: false, error: "Meta Page Access Token is not configured." };
  }
  const version = normalizeGraphVersion(creds.graphVersion);
  const base = `https://graph.facebook.com/${version}`;
  let pageResult: { id: string; name: string; followers: number } | undefined;
  let igResult: { id: string; username: string; followers: number } | undefined;
  let adResult: { id: string; name: string; currency: string; status: number } | undefined;

  if (creds.fbPageId.trim()) {
    const r = await graphFetch<{ id: string; name?: string; followers_count?: number; fan_count?: number }>(
      `${base}/${encodeURIComponent(creds.fbPageId.trim())}?fields=id,name,followers_count,fan_count`,
      creds.accessToken
    );
    if (!r.ok) return { ok: false, error: `Facebook Page check failed: ${r.error}` };
    pageResult = {
      id: r.data.id,
      name: r.data.name || "",
      followers: Number(r.data.followers_count ?? r.data.fan_count ?? 0) || 0,
    };
  }

  if (creds.igBusinessId.trim()) {
    const r = await graphFetch<{ id: string; username?: string; followers_count?: number }>(
      `${base}/${encodeURIComponent(creds.igBusinessId.trim())}?fields=id,username,followers_count`,
      creds.accessToken
    );
    if (!r.ok) return { ok: false, error: `Instagram check failed: ${r.error}` };
    igResult = {
      id: r.data.id,
      username: r.data.username || "",
      followers: Number(r.data.followers_count ?? 0) || 0,
    };
  }

  if (creds.adAccountId.trim()) {
    const act = normalizeAdAccountId(creds.adAccountId);
    const r = await graphFetch<{ id: string; name?: string; currency?: string; account_status?: number }>(
      `${base}/${encodeURIComponent(act)}?fields=id,name,currency,account_status`,
      creds.accessToken
    );
    if (!r.ok) return { ok: false, error: `Ad Account check failed: ${r.error}` };
    adResult = {
      id: r.data.id,
      name: r.data.name || "",
      currency: r.data.currency || "PKR",
      status: Number(r.data.account_status ?? 0),
    };
  }

  if (!pageResult && !igResult && !adResult) {
    return { ok: false, error: "Enter at least a Facebook Page ID, Instagram Business ID, or Ad Account ID." };
  }

  return { ok: true, page: pageResult, instagram: igResult, adAccount: adResult };
}

export async function publishToFacebookPage(
  creds: MetaCredentials,
  input: { message: string; link?: string; imageUrl?: string }
): Promise<{ ok: true; externalPostId: string } | { ok: false; error: string }> {
  if (!creds.accessToken) return { ok: false, error: "Meta Page Access Token is missing." };
  if (!creds.fbPageId.trim()) return { ok: false, error: "Facebook Page ID is missing." };

  const version = normalizeGraphVersion(creds.graphVersion);
  const pageId = encodeURIComponent(creds.fbPageId.trim());

  if (input.imageUrl?.trim()) {
    const body = new URLSearchParams({
      url: input.imageUrl.trim(),
      caption: input.message,
    });
    const res = await graphFetch<{ id?: string; post_id?: string }>(
      `https://graph.facebook.com/${version}/${pageId}/photos`,
      creds.accessToken,
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
      }
    );
    if (!res.ok) return res;
    return { ok: true, externalPostId: res.data.post_id || res.data.id || "" };
  }

  const body = new URLSearchParams({ message: input.message });
  if (input.link?.trim()) body.set("link", input.link.trim());
  const res = await graphFetch<{ id?: string }>(
    `https://graph.facebook.com/${version}/${pageId}/feed`,
    creds.accessToken,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    }
  );
  if (!res.ok) return res;
  return { ok: true, externalPostId: res.data.id || "" };
}

export async function publishToInstagramBusiness(
  creds: MetaCredentials,
  input: { caption: string; imageUrl: string }
): Promise<{ ok: true; externalPostId: string } | { ok: false; error: string }> {
  if (!creds.accessToken) return { ok: false, error: "Meta Page Access Token is missing." };
  if (!creds.igBusinessId.trim()) return { ok: false, error: "Instagram Business Account ID is missing." };
  const img = input.imageUrl.trim();
  if (!img || !/^https?:\/\//i.test(img)) {
    return {
      ok: false,
      error: "Instagram Graph API requires a public Image URL (https://...) on this post before auto-publishing.",
    };
  }

  const version = normalizeGraphVersion(creds.graphVersion);
  const igId = encodeURIComponent(creds.igBusinessId.trim());

  const createRes = await graphFetch<{ id?: string }>(
    `https://graph.facebook.com/${version}/${igId}/media`,
    creds.accessToken,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        image_url: img,
        caption: input.caption,
      }).toString(),
    }
  );
  if (!createRes.ok) return { ok: false, error: `Instagram media container failed: ${createRes.error}` };
  const creationId = createRes.data.id;
  if (!creationId) return { ok: false, error: "Instagram did not return a creation_id." };

  const publishRes = await graphFetch<{ id?: string }>(
    `https://graph.facebook.com/${version}/${igId}/media_publish`,
    creds.accessToken,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ creation_id: creationId }).toString(),
    }
  );
  if (!publishRes.ok) return { ok: false, error: `Instagram publish failed: ${publishRes.error}` };
  return { ok: true, externalPostId: publishRes.data.id || creationId };
}

function mapMetaObjective(raw?: string): AdCampaignObjective {
  const s = (raw || "").toUpperCase();
  if (s.includes("LEAD") || s.includes("MESSAGE") || s.includes("ENGAGEMENT")) return "whatsapp_leads";
  if (s.includes("SALE") || s.includes("CONVERSION")) return "conversions";
  if (s.includes("AWARENESS") || s.includes("REACH")) return "awareness";
  return "traffic";
}

function mapMetaStatus(raw?: string): AdCampaignStatus {
  const s = (raw || "").toUpperCase();
  if (s === "ACTIVE") return "active";
  if (s === "PAUSED" || s === "IN_PROCESS") return "paused";
  if (s === "ARCHIVED" || s === "DELETED") return "completed";
  return "draft";
}

interface MetaCampaignNode {
  id: string;
  name?: string;
  objective?: string;
  status?: string;
  daily_budget?: string;
  start_time?: string;
  stop_time?: string;
  insights?: {
    data?: Array<{
      impressions?: string;
      clicks?: string;
      spend?: string;
      actions?: Array<{ action_type?: string; value?: string }>;
    }>;
  };
}

export async function fetchMetaAdCampaigns(
  creds: MetaCredentials,
  currency = "PKR"
): Promise<{ ok: true; campaigns: SocialAdCampaign[] } | { ok: false; error: string }> {
  if (!creds.accessToken) return { ok: false, error: "Meta Access Token is missing." };
  const act = normalizeAdAccountId(creds.adAccountId);
  if (!act) return { ok: false, error: "Meta Ad Account ID (act_...) is missing." };

  const version = normalizeGraphVersion(creds.graphVersion);
  const fields = "id,name,objective,status,daily_budget,start_time,stop_time,insights.date_preset(maximum){impressions,clicks,spend,actions}";
  const res = await graphFetch<{ data?: MetaCampaignNode[] }>(
    `https://graph.facebook.com/${version}/${encodeURIComponent(act)}/campaigns?fields=${encodeURIComponent(fields)}&limit=50`,
    creds.accessToken
  );
  if (!res.ok) return res;

  const nowIso = new Date().toISOString();
  const campaigns: SocialAdCampaign[] = (res.data.data ?? []).map((node) => {
    const insight = node.insights?.data?.[0];
    const leadActions = (insight?.actions ?? []).filter((a) => {
      const t = (a.action_type || "").toLowerCase();
      return t.includes("lead") || t.includes("messaging_conversation_started");
    });
    const leads = leadActions.reduce((acc, a) => acc + (parseInt(a.value || "0", 10) || 0), 0);
    const dailyMinor = Number(node.daily_budget ?? 0);
    return {
      id: `meta-${node.id}`,
      name: node.name || `Meta Campaign ${node.id}`,
      platform: "meta_both",
      objective: mapMetaObjective(node.objective),
      status: mapMetaStatus(node.status),
      currency,
      dailyBudget: Number.isFinite(dailyMinor) ? Math.round(dailyMinor / 100) : 0,
      spend: Number(insight?.spend ?? 0) || 0,
      impressions: parseInt(insight?.impressions || "0", 10) || 0,
      clicks: parseInt(insight?.clicks || "0", 10) || 0,
      leads,
      signups: 0,
      audience: "Managed in Meta Ads Manager",
      landingUrl: "",
      adCopy: "",
      startDate: node.start_time ? node.start_time.slice(0, 10) : "",
      endDate: node.stop_time ? node.stop_time.slice(0, 10) : "",
      source: "meta",
      externalId: node.id,
      notes: "Synced live from Meta Marketing API",
      updatedAt: nowIso,
    };
  });

  return { ok: true, campaigns };
}
