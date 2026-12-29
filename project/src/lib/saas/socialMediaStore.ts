import { prisma } from "@/lib/prisma";
import type { MetaCredentials } from "@/lib/saas/metaGraphClient";
import {
  buildSeoSameAsValue,
  DEFAULT_30_DAY_ROADMAP,
  DEFAULT_SOCIAL_PAGES,
  SOCIAL_PLATFORM_IDS,
  STARTER_AD_CAMPAIGNS,
  type AdCampaignObjective,
  type AdCampaignStatus,
  type MetaConnectionPublic,
  type SocialAdCampaign,
  type SocialContentFormat,
  type SocialMediaPayload,
  type SocialPageConfig,
  type SocialPlatformId,
  type SocialPostItem,
  type SocialPostStatus,
} from "@/lib/saas/socialMediaRoadmap";

const SOCIAL_PREFIX = "social:";
const PAGE_PREFIX = "social:page:";
const POST_PREFIX = "social:post:";
const CAMPAIGN_PREFIX = "social:campaign:";
const META_PREFIX = "social:meta:";
const CHUNK_LEN = 180;
const MAX_KEY_LEN = 190;

function chunkText(text: string): string[] {
  if (!text) return [];
  const out: string[] = [];
  for (let i = 0; i < text.length; i += CHUNK_LEN) {
    out.push(text.slice(i, i + CHUNK_LEN));
  }
  return out;
}

function readChunkedField(map: Map<string, string>, baseKey: string): string {
  const direct = map.get(baseKey);
  if (direct !== undefined) return direct;
  const parts: Array<{ idx: number; val: string }> = [];
  const prefix = `${baseKey}#`;
  for (const [k, v] of map.entries()) {
    if (!k.startsWith(prefix)) continue;
    const idx = parseInt(k.slice(prefix.length), 10);
    if (Number.isFinite(idx)) parts.push({ idx, val: v });
  }
  if (parts.length === 0) return "";
  parts.sort((a, b) => a.idx - b.idx);
  return parts.map((p) => p.val).join("");
}

function buildChunkedPairs(baseKey: string, value: string): Array<{ key: string; value: string }> {
  if (!value) return [];
  if (value.length <= CHUNK_LEN) {
    return [{ key: baseKey.slice(0, MAX_KEY_LEN), value }];
  }
  return chunkText(value).map((chunk, idx) => ({
    key: `${baseKey}#${idx}`.slice(0, MAX_KEY_LEN),
    value: chunk,
  }));
}

async function replacePrefixRows(
  prefix: string,
  entries: Array<{ key: string; value: string }>
): Promise<void> {
  await prisma.appSetting.deleteMany({ where: { key: { startsWith: prefix } } });
  if (entries.length > 0) {
    await prisma.appSetting.createMany({ data: entries });
  }
}

export function sanitizeId(raw: string): string {
  return String(raw ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

export function maskSecretToken(token: string): string {
  const trimmed = token.trim();
  if (!trimmed) return "";
  if (trimmed.length <= 8) return "••••••••";
  return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`;
}

function extractMetaPublic(kv: Map<string, string>): MetaConnectionPublic {
  const rawToken = readChunkedField(kv, `${META_PREFIX}accessToken`);
  return {
    graphVersion: kv.get(`${META_PREFIX}graphVersion`) || "v21.0",
    fbPageId: kv.get(`${META_PREFIX}fbPageId`) || "",
    fbPageName: kv.get(`${META_PREFIX}fbPageName`) || "",
    igBusinessId: kv.get(`${META_PREFIX}igBusinessId`) || "",
    igUsername: kv.get(`${META_PREFIX}igUsername`) || "",
    adAccountId: kv.get(`${META_PREFIX}adAccountId`) || "",
    hasAccessToken: Boolean(rawToken),
    maskedToken: maskSecretToken(rawToken),
    lastCheckedAt: kv.get(`${META_PREFIX}lastCheckedAt`) || "",
    lastSyncAt: kv.get(`${META_PREFIX}lastSyncAt`) || "",
  };
}

export async function getMetaCredentialsInternal(): Promise<MetaCredentials> {
  const rows = await prisma.appSetting.findMany({
    where: { key: { startsWith: META_PREFIX } },
  });
  const kv = new Map<string, string>(rows.map((r) => [r.key, r.value]));
  return {
    graphVersion: kv.get(`${META_PREFIX}graphVersion`) || "v21.0",
    fbPageId: kv.get(`${META_PREFIX}fbPageId`) || "",
    igBusinessId: kv.get(`${META_PREFIX}igBusinessId`) || "",
    adAccountId: kv.get(`${META_PREFIX}adAccountId`) || "",
    accessToken: readChunkedField(kv, `${META_PREFIX}accessToken`),
  };
}

export async function saveMetaConfig(input: {
  graphVersion?: string;
  fbPageId?: string;
  fbPageName?: string;
  igBusinessId?: string;
  igUsername?: string;
  adAccountId?: string;
  accessToken?: string;
  clearToken?: boolean;
  lastCheckedAt?: string;
  lastSyncAt?: string;
}): Promise<void> {
  const rows = await prisma.appSetting.findMany({
    where: { key: { startsWith: META_PREFIX } },
  });
  const kv = new Map<string, string>(rows.map((r) => [r.key, r.value]));
  const existingToken = readChunkedField(kv, `${META_PREFIX}accessToken`);

  const nextToken = input.clearToken
    ? ""
    : input.accessToken?.trim()
      ? input.accessToken.trim()
      : existingToken;

  const entries: Array<{ key: string; value: string }> = [
    ...buildChunkedPairs(`${META_PREFIX}graphVersion`, (input.graphVersion ?? kv.get(`${META_PREFIX}graphVersion`) ?? "v21.0").trim() || "v21.0"),
    ...buildChunkedPairs(`${META_PREFIX}fbPageId`, (input.fbPageId ?? kv.get(`${META_PREFIX}fbPageId`) ?? "").trim()),
    ...buildChunkedPairs(`${META_PREFIX}fbPageName`, (input.fbPageName ?? kv.get(`${META_PREFIX}fbPageName`) ?? "").trim()),
    ...buildChunkedPairs(`${META_PREFIX}igBusinessId`, (input.igBusinessId ?? kv.get(`${META_PREFIX}igBusinessId`) ?? "").trim()),
    ...buildChunkedPairs(`${META_PREFIX}igUsername`, (input.igUsername ?? kv.get(`${META_PREFIX}igUsername`) ?? "").trim()),
    ...buildChunkedPairs(`${META_PREFIX}adAccountId`, (input.adAccountId ?? kv.get(`${META_PREFIX}adAccountId`) ?? "").trim()),
    ...buildChunkedPairs(`${META_PREFIX}accessToken`, nextToken),
    ...buildChunkedPairs(`${META_PREFIX}lastCheckedAt`, input.lastCheckedAt ?? kv.get(`${META_PREFIX}lastCheckedAt`) ?? ""),
    ...buildChunkedPairs(`${META_PREFIX}lastSyncAt`, input.lastSyncAt ?? kv.get(`${META_PREFIX}lastSyncAt`) ?? ""),
  ];
  await replacePrefixRows(META_PREFIX, entries);
}

export async function getSocialMediaState(): Promise<SocialMediaPayload> {
  const rows = await prisma.appSetting.findMany({
    where: { key: { startsWith: SOCIAL_PREFIX } },
  });
  const kv = new Map<string, string>(rows.map((r) => [r.key, r.value]));

  const pages: SocialPageConfig[] = DEFAULT_SOCIAL_PAGES.map((def) => {
    const base = `${PAGE_PREFIX}${def.id}:`;
    const hasCustom = rows.some((r) => r.key.startsWith(base));
    if (!hasCustom) return def;
    const enabledRaw = kv.get(`${base}enabled`);
    const followersRaw = Number(kv.get(`${base}followers`) ?? def.followers);
    const goalRaw = Number(kv.get(`${base}goal`) ?? def.goal);
    return {
      id: def.id,
      name: readChunkedField(kv, `${base}name`) || def.name,
      handle: readChunkedField(kv, `${base}handle`) || def.handle,
      url: readChunkedField(kv, `${base}url`),
      enabled: enabledRaw === "true",
      followers: Number.isFinite(followersRaw) ? Math.max(0, Math.round(followersRaw)) : 0,
      goal: Number.isFinite(goalRaw) ? Math.max(0, Math.round(goalRaw)) : def.goal,
      bio: readChunkedField(kv, `${base}bio`),
      notes: readChunkedField(kv, `${base}notes`),
      updatedAt: kv.get(`${base}updatedAt`) || "",
    };
  });

  const postIds = new Set<string>();
  const campaignIds = new Set<string>();
  for (const r of rows) {
    if (r.key.startsWith(POST_PREFIX)) {
      const rest = r.key.slice(POST_PREFIX.length);
      const colonIdx = rest.indexOf(":");
      if (colonIdx > 0) postIds.add(rest.slice(0, colonIdx));
    } else if (r.key.startsWith(CAMPAIGN_PREFIX)) {
      const rest = r.key.slice(CAMPAIGN_PREFIX.length);
      const colonIdx = rest.indexOf(":");
      if (colonIdx > 0) campaignIds.add(rest.slice(0, colonIdx));
    }
  }

  const posts: SocialPostItem[] = [];
  for (const id of postIds) {
    const base = `${POST_PREFIX}${id}:`;
    const title = readChunkedField(kv, `${base}title`);
    if (!title) continue;
    const dayNum = Math.min(31, Math.max(1, Number(kv.get(`${base}day`) ?? 1) || 1));
    const weekNum = Math.min(4, Math.max(1, Number(kv.get(`${base}week`) ?? Math.ceil(dayNum / 7)) || 1)) as 1 | 2 | 3 | 4;
    const platformRaw = (kv.get(`${base}platform`) || "facebook") as SocialPlatformId | "all";
    const validPlatform =
      platformRaw === "all" || SOCIAL_PLATFORM_IDS.includes(platformRaw) ? platformRaw : "facebook";
    const statusRaw = (kv.get(`${base}status`) || "idea") as SocialPostStatus;
    const validStatus: SocialPostStatus =
      statusRaw === "draft" || statusRaw === "scheduled" || statusRaw === "published" ? statusRaw : "idea";

    posts.push({
      id,
      day: dayNum,
      week: weekNum,
      platform: validPlatform,
      format: (kv.get(`${base}format`) || "Post") as SocialContentFormat,
      title,
      caption: readChunkedField(kv, `${base}caption`),
      hashtags: readChunkedField(kv, `${base}hashtags`),
      ctaUrl: readChunkedField(kv, `${base}ctaUrl`),
      imageUrl: readChunkedField(kv, `${base}imageUrl`),
      externalPostId: readChunkedField(kv, `${base}externalPostId`),
      publishedAt: kv.get(`${base}publishedAt`) || "",
      postTimePkt: kv.get(`${base}postTimePkt`) || "8:00 PM PKT",
      status: validStatus,
      notes: readChunkedField(kv, `${base}notes`),
      updatedAt: kv.get(`${base}updatedAt`) || "",
    });
  }
  posts.sort((a, b) => a.day - b.day || a.id.localeCompare(b.id));

  const campaigns: SocialAdCampaign[] = [];
  for (const id of campaignIds) {
    const base = `${CAMPAIGN_PREFIX}${id}:`;
    const name = readChunkedField(kv, `${base}name`);
    if (!name) continue;
    const platRaw = (kv.get(`${base}platform`) || "meta_both") as SocialPlatformId | "meta_both";
    const objRaw = (kv.get(`${base}objective`) || "traffic") as AdCampaignObjective;
    const statusRaw = (kv.get(`${base}status`) || "draft") as AdCampaignStatus;
    const srcRaw = kv.get(`${base}source`) === "meta" ? "meta" : "manual";

    campaigns.push({
      id,
      name,
      platform: platRaw,
      objective: objRaw,
      status: statusRaw,
      currency: kv.get(`${base}currency`) || "PKR",
      dailyBudget: Number(kv.get(`${base}dailyBudget`) ?? 0) || 0,
      spend: Number(kv.get(`${base}spend`) ?? 0) || 0,
      impressions: parseInt(kv.get(`${base}impressions`) || "0", 10) || 0,
      clicks: parseInt(kv.get(`${base}clicks`) || "0", 10) || 0,
      leads: parseInt(kv.get(`${base}leads`) || "0", 10) || 0,
      signups: parseInt(kv.get(`${base}signups`) || "0", 10) || 0,
      audience: readChunkedField(kv, `${base}audience`),
      landingUrl: readChunkedField(kv, `${base}landingUrl`),
      adCopy: readChunkedField(kv, `${base}adCopy`),
      startDate: kv.get(`${base}startDate`) || "",
      endDate: kv.get(`${base}endDate`) || "",
      source: srcRaw,
      externalId: kv.get(`${base}externalId`) || "",
      notes: readChunkedField(kv, `${base}notes`),
      updatedAt: kv.get(`${base}updatedAt`) || "",
    });
  }
  campaigns.sort((a, b) => (a.status === "active" ? -1 : 1) - (b.status === "active" ? -1 : 1) || b.updatedAt.localeCompare(a.updatedAt));

  return {
    pages,
    posts,
    campaigns,
    metaConfig: extractMetaPublic(kv),
    seoSameAsValue: buildSeoSameAsValue(pages),
  };
}

export async function saveSocialPage(page: SocialPageConfig): Promise<void> {
  const base = `${PAGE_PREFIX}${page.id}:`;
  const updatedAt = new Date().toISOString();
  const entries: Array<{ key: string; value: string }> = [
    ...buildChunkedPairs(`${base}name`, page.name.trim()),
    ...buildChunkedPairs(`${base}handle`, page.handle.trim()),
    ...buildChunkedPairs(`${base}url`, page.url.trim()),
    { key: `${base}enabled`, value: page.enabled ? "true" : "false" },
    { key: `${base}followers`, value: String(Math.max(0, Math.round(page.followers || 0))) },
    { key: `${base}goal`, value: String(Math.max(0, Math.round(page.goal || 0))) },
    ...buildChunkedPairs(`${base}bio`, page.bio.trim()),
    ...buildChunkedPairs(`${base}notes`, page.notes.trim()),
    { key: `${base}updatedAt`, value: updatedAt },
  ];
  await replacePrefixRows(base, entries);
}

export async function saveSocialPost(post: SocialPostItem): Promise<void> {
  const id = sanitizeId(post.id) || `post-${Date.now()}`;
  const base = `${POST_PREFIX}${id}:`;
  const updatedAt = new Date().toISOString();
  const day = Math.min(31, Math.max(1, Math.round(post.day || 1)));
  const week = Math.min(4, Math.max(1, Math.ceil(day / 7))) as 1 | 2 | 3 | 4;
  const entries: Array<{ key: string; value: string }> = [
    { key: `${base}day`, value: String(day) },
    { key: `${base}week`, value: String(week) },
    { key: `${base}platform`, value: post.platform },
    { key: `${base}format`, value: post.format },
    ...buildChunkedPairs(`${base}title`, post.title.trim()),
    ...buildChunkedPairs(`${base}caption`, post.caption.trim()),
    ...buildChunkedPairs(`${base}hashtags`, post.hashtags.trim()),
    ...buildChunkedPairs(`${base}ctaUrl`, post.ctaUrl.trim()),
    ...buildChunkedPairs(`${base}imageUrl`, (post.imageUrl || "").trim()),
    ...buildChunkedPairs(`${base}externalPostId`, (post.externalPostId || "").trim()),
    ...buildChunkedPairs(`${base}publishedAt`, (post.publishedAt || "").trim()),
    { key: `${base}postTimePkt`, value: post.postTimePkt.trim().slice(0, 60) || "8:00 PM PKT" },
    { key: `${base}status`, value: post.status },
    ...buildChunkedPairs(`${base}notes`, post.notes.trim()),
    { key: `${base}updatedAt`, value: updatedAt },
  ];
  await replacePrefixRows(base, entries);
}

export async function deleteSocialPost(id: string): Promise<void> {
  const safeId = sanitizeId(id);
  if (!safeId) return;
  await prisma.appSetting.deleteMany({
    where: { key: { startsWith: `${POST_PREFIX}${safeId}:` } },
  });
}

export async function saveSocialCampaign(campaign: SocialAdCampaign): Promise<void> {
  const id = sanitizeId(campaign.id) || `camp-${Date.now()}`;
  const base = `${CAMPAIGN_PREFIX}${id}:`;
  const updatedAt = new Date().toISOString();
  const entries: Array<{ key: string; value: string }> = [
    ...buildChunkedPairs(`${base}name`, campaign.name.trim()),
    { key: `${base}platform`, value: campaign.platform },
    { key: `${base}objective`, value: campaign.objective },
    { key: `${base}status`, value: campaign.status },
    { key: `${base}currency`, value: (campaign.currency || "PKR").trim().slice(0, 10) },
    { key: `${base}dailyBudget`, value: String(Math.max(0, Number(campaign.dailyBudget) || 0)) },
    { key: `${base}spend`, value: String(Math.max(0, Number(campaign.spend) || 0)) },
    { key: `${base}impressions`, value: String(Math.max(0, Math.round(campaign.impressions || 0))) },
    { key: `${base}clicks`, value: String(Math.max(0, Math.round(campaign.clicks || 0))) },
    { key: `${base}leads`, value: String(Math.max(0, Math.round(campaign.leads || 0))) },
    { key: `${base}signups`, value: String(Math.max(0, Math.round(campaign.signups || 0))) },
    ...buildChunkedPairs(`${base}audience`, campaign.audience.trim()),
    ...buildChunkedPairs(`${base}landingUrl`, campaign.landingUrl.trim()),
    ...buildChunkedPairs(`${base}adCopy`, campaign.adCopy.trim()),
    ...buildChunkedPairs(`${base}startDate`, campaign.startDate.trim()),
    ...buildChunkedPairs(`${base}endDate`, campaign.endDate.trim()),
    { key: `${base}source`, value: campaign.source },
    ...buildChunkedPairs(`${base}externalId`, (campaign.externalId || "").trim()),
    ...buildChunkedPairs(`${base}notes`, campaign.notes.trim()),
    { key: `${base}updatedAt`, value: updatedAt },
  ];
  await replacePrefixRows(base, entries);
}

export async function deleteSocialCampaign(id: string): Promise<void> {
  const safeId = sanitizeId(id);
  if (!safeId) return;
  await prisma.appSetting.deleteMany({
    where: { key: { startsWith: `${CAMPAIGN_PREFIX}${safeId}:` } },
  });
}

export async function seedDefault30DayRoadmap(): Promise<{ inserted: number; skipped: number }> {
  const existing = await getSocialMediaState();
  const existingIds = new Set(existing.posts.map((p) => p.id));
  let inserted = 0;
  let skipped = 0;

  for (const template of DEFAULT_30_DAY_ROADMAP) {
    if (existingIds.has(template.id)) {
      skipped++;
      continue;
    }
    await saveSocialPost({ ...template, updatedAt: new Date().toISOString() });
    inserted++;
  }

  return { inserted, skipped };
}

export async function seedStarterAdCampaigns(): Promise<{ inserted: number; skipped: number }> {
  const existing = await getSocialMediaState();
  const existingIds = new Set(existing.campaigns.map((c) => c.id));
  let inserted = 0;
  let skipped = 0;

  for (const template of STARTER_AD_CAMPAIGNS) {
    if (existingIds.has(template.id)) {
      skipped++;
      continue;
    }
    await saveSocialCampaign({ ...template, updatedAt: new Date().toISOString() });
    inserted++;
  }
  return { inserted, skipped };
}
