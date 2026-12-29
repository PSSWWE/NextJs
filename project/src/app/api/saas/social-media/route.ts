import { z } from "zod";
import { audit } from "@/lib/audit";
import { createHandler, HttpError, ok } from "@/lib/api/handler";
import {
  fetchMetaAdCampaigns,
  publishToFacebookPage,
  publishToInstagramBusiness,
  testMetaConnection,
} from "@/lib/saas/metaGraphClient";
import { isSafeHttpUrl } from "@/lib/saas/socialMediaRoadmap";
import {
  deleteSocialCampaign,
  deleteSocialPost,
  getMetaCredentialsInternal,
  getSocialMediaState,
  saveMetaConfig,
  saveSocialCampaign,
  saveSocialPage,
  saveSocialPost,
  seedDefault30DayRoadmap,
  seedStarterAdCampaigns,
} from "@/lib/saas/socialMediaStore";

const platformEnum = z.enum([
  "facebook",
  "instagram",
  "youtube",
  "linkedin",
  "tiktok",
  "whatsapp",
]);

const formatEnum = z.enum([
  "Post",
  "Reel / Short",
  "Carousel",
  "Video",
  "Story / Poll",
  "Case Study",
]);

const statusEnum = z.enum(["idea", "draft", "scheduled", "published"]);
const objectiveEnum = z.enum(["traffic", "whatsapp_leads", "conversions", "awareness"]);
const campaignStatusEnum = z.enum(["draft", "active", "paused", "completed"]);

const pageSchema = z.object({
  action: z.literal("save_page"),
  id: platformEnum,
  name: z.string().trim().min(1).max(80),
  handle: z.string().trim().max(120).default(""),
  url: z.string().trim().max(300).default("").refine(isSafeHttpUrl, "Page URL must start with http:// or https://"),
  enabled: z.boolean(),
  followers: z.coerce.number().int().min(0).max(100_000_000).default(0),
  goal: z.coerce.number().int().min(0).max(100_000_000).default(0),
  bio: z.string().trim().max(600).default(""),
  notes: z.string().trim().max(600).default(""),
});

const postSchema = z.object({
  action: z.literal("save_post"),
  id: z.string().trim().max(64).optional(),
  day: z.coerce.number().int().min(1).max(31),
  platform: z.union([platformEnum, z.literal("all")]),
  format: formatEnum,
  title: z.string().trim().min(2).max(160),
  caption: z.string().trim().max(2200).default(""),
  hashtags: z.string().trim().max(600).default(""),
  ctaUrl: z.string().trim().max(300).default("").refine(isSafeHttpUrl, "CTA URL must start with http:// or https://"),
  imageUrl: z.string().trim().max(500).default("").refine(isSafeHttpUrl, "Image URL must start with http:// or https://"),
  postTimePkt: z.string().trim().max(60).default("8:00 PM PKT"),
  status: statusEnum.default("idea"),
  notes: z.string().trim().max(600).default(""),
});

const seedSchema = z.object({ action: z.literal("seed_roadmap") });
const seedCampaignsSchema = z.object({ action: z.literal("seed_campaigns") });

const statusOnlySchema = z.object({
  action: z.literal("update_post_status"),
  id: z.string().trim().min(1).max(64),
  status: statusEnum,
});

const metaSaveSchema = z.object({
  action: z.literal("save_meta_config"),
  graphVersion: z.string().trim().max(12).default("v21.0"),
  fbPageId: z.string().trim().max(80).default(""),
  igBusinessId: z.string().trim().max(80).default(""),
  adAccountId: z.string().trim().max(80).default(""),
  accessToken: z.string().trim().max(600).optional(),
  clearToken: z.boolean().optional(),
});

const metaTestSchema = z.object({ action: z.literal("test_meta_connection") });
const metaSyncFollowersSchema = z.object({ action: z.literal("sync_meta_followers") });
const metaSyncAdsSchema = z.object({ action: z.literal("sync_meta_ads") });

const publishPostSchema = z.object({
  action: z.literal("publish_post"),
  id: z.string().trim().min(1).max(64),
  target: z.enum(["facebook", "instagram"]),
});

const campaignSaveSchema = z.object({
  action: z.literal("save_campaign"),
  id: z.string().trim().max(64).optional(),
  name: z.string().trim().min(2).max(160),
  platform: z.union([platformEnum, z.literal("meta_both")]),
  objective: objectiveEnum,
  status: campaignStatusEnum,
  currency: z.string().trim().max(10).default("PKR"),
  dailyBudget: z.coerce.number().min(0).max(100_000_000).default(0),
  spend: z.coerce.number().min(0).max(100_000_000).default(0),
  impressions: z.coerce.number().int().min(0).max(1_000_000_000).default(0),
  clicks: z.coerce.number().int().min(0).max(1_000_000_000).default(0),
  leads: z.coerce.number().int().min(0).max(100_000_000).default(0),
  signups: z.coerce.number().int().min(0).max(100_000_000).default(0),
  audience: z.string().trim().max(500).default(""),
  landingUrl: z.string().trim().max(500).default("").refine(isSafeHttpUrl, "Landing URL must start with http:// or https://"),
  adCopy: z.string().trim().max(2200).default(""),
  startDate: z.string().trim().max(20).default(""),
  endDate: z.string().trim().max(20).default(""),
  notes: z.string().trim().max(600).default(""),
});

const postBodySchema = z.discriminatedUnion("action", [
  pageSchema,
  postSchema,
  seedSchema,
  seedCampaignsSchema,
  statusOnlySchema,
  metaSaveSchema,
  metaTestSchema,
  metaSyncFollowersSchema,
  metaSyncAdsSchema,
  publishPostSchema,
  campaignSaveSchema,
]);

export const GET = createHandler(
  { auth: "superAdmin", errorMessage: "Failed to load social media workspace" },
  async () => {
    const state = await getSocialMediaState();
    return ok({ success: true, ...state });
  }
);

export const POST = createHandler(
  {
    auth: "superAdmin",
    bodySchema: postBodySchema,
    errorMessage: "Failed to save social media settings",
  },
  async ({ req, session, body }) => {
    if (body.action === "save_page") {
      await saveSocialPage({
        id: body.id,
        name: body.name,
        handle: body.handle,
        url: body.url,
        enabled: body.enabled,
        followers: body.followers,
        goal: body.goal,
        bio: body.bio,
        notes: body.notes,
        updatedAt: new Date().toISOString(),
      });
      return ok({ success: true, ...(await getSocialMediaState()) });
    }

    if (body.action === "save_post") {
      const current = await getSocialMediaState();
      const existing = body.id ? current.posts.find((p) => p.id === body.id) : undefined;
      const week = Math.min(4, Math.max(1, Math.ceil(body.day / 7))) as 1 | 2 | 3 | 4;
      await saveSocialPost({
        id: body.id || `post-${Date.now()}`,
        day: body.day,
        week,
        platform: body.platform,
        format: body.format,
        title: body.title,
        caption: body.caption,
        hashtags: body.hashtags,
        ctaUrl: body.ctaUrl,
        imageUrl: body.imageUrl,
        externalPostId: existing?.externalPostId || "",
        publishedAt: existing?.publishedAt || "",
        postTimePkt: body.postTimePkt,
        status: body.status,
        notes: body.notes,
        updatedAt: new Date().toISOString(),
      });
      return ok({ success: true, ...(await getSocialMediaState()) });
    }

    if (body.action === "update_post_status") {
      const current = await getSocialMediaState();
      const target = current.posts.find((p) => p.id === body.id);
      if (!target) throw new HttpError(404, "Post not found.");
      await saveSocialPost({ ...target, status: body.status });
      return ok({ success: true, ...(await getSocialMediaState()) });
    }

    if (body.action === "save_meta_config") {
      await saveMetaConfig({
        graphVersion: body.graphVersion,
        fbPageId: body.fbPageId,
        igBusinessId: body.igBusinessId,
        adAccountId: body.adAccountId,
        accessToken: body.accessToken,
        clearToken: body.clearToken,
      });
      await audit(
        session,
        req,
        body.clearToken ? "api_key.revoked" : "api_key.created",
        "AppSetting",
        "social:meta",
        {
          fbPageId: body.fbPageId,
          igBusinessId: body.igBusinessId,
          adAccountId: body.adAccountId,
          cleared: Boolean(body.clearToken),
        }
      );
      return ok({ success: true, ...(await getSocialMediaState()) });
    }

    if (body.action === "test_meta_connection" || body.action === "sync_meta_followers") {
      const creds = await getMetaCredentialsInternal();
      const result = await testMetaConnection(creds);
      if (!result.ok) {
        return ok({ success: false, error: result.error || "Meta connection failed." }, 400);
      }
      await saveMetaConfig({
        fbPageName: result.page?.name || creds.fbPageId,
        igUsername: result.instagram?.username || "",
        lastCheckedAt: new Date().toISOString(),
      });

      if (body.action === "sync_meta_followers") {
        const current = await getSocialMediaState();
        if (result.page) {
          const fb = current.pages.find((p) => p.id === "facebook");
          if (fb) {
            await saveSocialPage({ ...fb, followers: result.page.followers, enabled: true });
          }
        }
        if (result.instagram) {
          const ig = current.pages.find((p) => p.id === "instagram");
          if (ig) {
            await saveSocialPage({
              ...ig,
              followers: result.instagram.followers,
              handle: result.instagram.username ? `@${result.instagram.username}` : ig.handle,
              enabled: true,
            });
          }
        }
      }

      return ok({
        success: true,
        connection: result,
        ...(await getSocialMediaState()),
      });
    }

    if (body.action === "publish_post") {
      const current = await getSocialMediaState();
      const post = current.posts.find((p) => p.id === body.id);
      if (!post) throw new HttpError(404, "Post not found.");

      const creds = await getMetaCredentialsInternal();
      const fullMessage = [post.caption, post.ctaUrl, post.hashtags].filter(Boolean).join("\n\n");

      const published =
        body.target === "facebook"
          ? await publishToFacebookPage(creds, {
              message: fullMessage,
              link: post.imageUrl ? undefined : post.ctaUrl || undefined,
              imageUrl: post.imageUrl || undefined,
            })
          : await publishToInstagramBusiness(creds, {
              caption: fullMessage,
              imageUrl: post.imageUrl || "",
            });

      if (!published.ok) {
        return ok({ success: false, error: published.error }, 400);
      }

      await saveSocialPost({
        ...post,
        status: "published",
        externalPostId: published.externalPostId,
        publishedAt: new Date().toISOString(),
      });

      return ok({
        success: true,
        externalPostId: published.externalPostId,
        target: body.target,
        ...(await getSocialMediaState()),
      });
    }

    if (body.action === "save_campaign") {
      await saveSocialCampaign({
        id: body.id || `camp-${Date.now()}`,
        name: body.name,
        platform: body.platform,
        objective: body.objective,
        status: body.status,
        currency: body.currency,
        dailyBudget: body.dailyBudget,
        spend: body.spend,
        impressions: body.impressions,
        clicks: body.clicks,
        leads: body.leads,
        signups: body.signups,
        audience: body.audience,
        landingUrl: body.landingUrl,
        adCopy: body.adCopy,
        startDate: body.startDate,
        endDate: body.endDate,
        source: body.id?.startsWith("meta-") ? "meta" : "manual",
        notes: body.notes,
        updatedAt: new Date().toISOString(),
      });
      return ok({ success: true, ...(await getSocialMediaState()) });
    }

    if (body.action === "sync_meta_ads") {
      const creds = await getMetaCredentialsInternal();
      const res = await fetchMetaAdCampaigns(creds, "PKR");
      if (!res.ok) {
        return ok({ success: false, error: res.error }, 400);
      }
      for (const camp of res.campaigns) {
        await saveSocialCampaign(camp);
      }
      await saveMetaConfig({ lastSyncAt: new Date().toISOString() });
      return ok({
        success: true,
        syncedCount: res.campaigns.length,
        ...(await getSocialMediaState()),
      });
    }

    if (body.action === "seed_campaigns") {
      const seeded = await seedStarterAdCampaigns();
      return ok({ success: true, ...seeded, ...(await getSocialMediaState()) });
    }

    const result = await seedDefault30DayRoadmap();
    return ok({ success: true, ...result, ...(await getSocialMediaState()) });
  }
);

export const DELETE = createHandler(
  { auth: "superAdmin", errorMessage: "Failed to delete item" },
  async ({ searchParams }) => {
    const id = searchParams.get("id")?.trim() || "";
    const kind = searchParams.get("kind")?.trim() || "post";
    if (!id) throw new HttpError(400, "Missing ID.");
    if (kind === "campaign") {
      await deleteSocialCampaign(id);
    } else {
      await deleteSocialPost(id);
    }
    return ok({ success: true, ...(await getSocialMediaState()) });
  }
);
