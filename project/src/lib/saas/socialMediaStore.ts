import { prisma } from "@/lib/prisma";
import {
  buildSeoSameAsValue,
  DEFAULT_30_DAY_ROADMAP,
  DEFAULT_SOCIAL_PAGES,
  SOCIAL_PLATFORM_IDS,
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
  for (const r of rows) {
    if (!r.key.startsWith(POST_PREFIX)) continue;
    const rest = r.key.slice(POST_PREFIX.length);
    const colonIdx = rest.indexOf(":");
    if (colonIdx > 0) postIds.add(rest.slice(0, colonIdx));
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
      postTimePkt: kv.get(`${base}postTimePkt`) || "8:00 PM PKT",
      status: validStatus,
      notes: readChunkedField(kv, `${base}notes`),
      updatedAt: kv.get(`${base}updatedAt`) || "",
    });
  }

  posts.sort((a, b) => a.day - b.day || a.id.localeCompare(b.id));

  return {
    pages,
    posts,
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
