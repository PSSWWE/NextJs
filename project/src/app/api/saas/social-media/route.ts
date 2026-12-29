import { z } from "zod";
import { createHandler, HttpError, ok } from "@/lib/api/handler";
import { isSafeHttpUrl } from "@/lib/saas/socialMediaRoadmap";
import {
  deleteSocialPost,
  getSocialMediaState,
  saveSocialPage,
  saveSocialPost,
  seedDefault30DayRoadmap,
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

const pageSchema = z.object({
  action: z.literal("save_page"),
  id: platformEnum,
  name: z.string().trim().min(1).max(80),
  handle: z.string().trim().max(120).default(""),
  url: z
    .string()
    .trim()
    .max(300)
    .default("")
    .refine(isSafeHttpUrl, "Page URL must start with http:// or https://"),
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
  ctaUrl: z
    .string()
    .trim()
    .max(300)
    .default("")
    .refine(isSafeHttpUrl, "CTA URL must start with http:// or https://"),
  postTimePkt: z.string().trim().max(60).default("8:00 PM PKT"),
  status: statusEnum.default("idea"),
  notes: z.string().trim().max(600).default(""),
});

const seedSchema = z.object({
  action: z.literal("seed_roadmap"),
});

const statusOnlySchema = z.object({
  action: z.literal("update_post_status"),
  id: z.string().trim().min(1).max(64),
  status: statusEnum,
});

const postBodySchema = z.discriminatedUnion("action", [
  pageSchema,
  postSchema,
  seedSchema,
  statusOnlySchema,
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
  async ({ body }) => {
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
      const state = await getSocialMediaState();
      return ok({ success: true, ...state });
    }

    if (body.action === "save_post") {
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
        postTimePkt: body.postTimePkt,
        status: body.status,
        notes: body.notes,
        updatedAt: new Date().toISOString(),
      });
      const state = await getSocialMediaState();
      return ok({ success: true, ...state });
    }

    if (body.action === "update_post_status") {
      const current = await getSocialMediaState();
      const target = current.posts.find((p) => p.id === body.id);
      if (!target) throw new HttpError(404, "Post not found.");
      await saveSocialPost({ ...target, status: body.status });
      const state = await getSocialMediaState();
      return ok({ success: true, ...state });
    }

    const result = await seedDefault30DayRoadmap();
    const state = await getSocialMediaState();
    return ok({ success: true, ...result, ...state });
  }
);

export const DELETE = createHandler(
  { auth: "superAdmin", errorMessage: "Failed to delete post" },
  async ({ searchParams }) => {
    const id = searchParams.get("id")?.trim() || "";
    if (!id) throw new HttpError(400, "Missing post ID.");
    await deleteSocialPost(id);
    const state = await getSocialMediaState();
    return ok({ success: true, ...state });
  }
);
