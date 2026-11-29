import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { rateLimit, rateLimitResponse, getClientIp } from "@/lib/rateLimit";
import {
  computeReviewSummary,
  getLandingReviews,
  parseStoredReviews,
  REVIEWS_SETTING_KEY,
  SEED_REVIEWS,
  type CustomerReview,
} from "@/lib/reviews";

const createReviewSchema = z.object({
  name: z.string().trim().min(2, "Please enter your name.").max(60),
  role: z.string().trim().max(60).optional().default(""),
  company: z.string().trim().max(60).optional().default(""),
  city: z.string().trim().max(50).optional().default(""),
  country: z.string().trim().min(2, "Please select or enter your country.").max(50),
  countryCode: z.string().trim().max(4).optional().default(""),
  rating: z.number().int().min(1).max(5),
  serviceUsed: z.string().trim().max(50).optional().default("Courier Platform"),
  comment: z
    .string()
    .trim()
    .min(10, "Please write at least 10 characters in your review.")
    .max(500, "Review must be 500 characters or fewer."),
});

const MAX_STORED_REVIEWS = 50;

export async function GET() {
  const data = await getLandingReviews();
  return NextResponse.json(data);
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const limit = rateLimit(`reviews:${ip}`, 5, 60 * 60 * 1000);
    if (!limit.allowed) return rateLimitResponse(limit);

    const body = await req.json();
    const parsed = createReviewSchema.safeParse(body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message || "Invalid review data.";
      return NextResponse.json({ error: firstIssue }, { status: 400 });
    }

    const input = parsed.data;
    const newReview: CustomerReview = {
      id: `rev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: input.name,
      role: input.role || "Verified Customer",
      company: input.company || "",
      city: input.city || "",
      country: input.country,
      countryCode: input.countryCode.toUpperCase(),
      rating: input.rating,
      serviceUsed: input.serviceUsed || "Courier Platform",
      comment: input.comment,
      createdAt: new Date().toISOString(),
    };

    const existingRow = await prisma.appSetting.findUnique({
      where: { key: REVIEWS_SETTING_KEY },
    });
    const existingStored = parseStoredReviews(existingRow?.value);
    const updatedStored = [newReview, ...existingStored].slice(0, MAX_STORED_REVIEWS);

    await prisma.appSetting.upsert({
      where: { key: REVIEWS_SETTING_KEY },
      update: { value: JSON.stringify(updatedStored) },
      create: {
        key: REVIEWS_SETTING_KEY,
        value: JSON.stringify(updatedStored),
      },
    });

    const allReviews = [...updatedStored, ...SEED_REVIEWS];
    return NextResponse.json({
      success: true,
      review: newReview,
      reviews: allReviews,
      summary: computeReviewSummary(allReviews),
    });
  } catch (error) {
    console.error("Failed to save review:", error);
    return NextResponse.json(
      { error: "Unable to submit review right now. Please try again." },
      { status: 500 }
    );
  }
}
