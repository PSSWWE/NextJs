import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth/session";
import { getClientIp, rateLimit, rateLimitResponse } from "@/lib/rateLimit";
import {
  ensureMarketplaceReady,
  getMarketplaceSnapshot,
  parseOwnedRfqCookie,
  RFQ_COOKIE_NAME,
  VENDOR_COOKIE_NAME,
} from "@/lib/marketplace/store";
import type { VendorReview } from "@/lib/marketplace/types";

const reviewSchema = z.object({
  authorName: z.string().trim().min(2, "Your name is required.").max(80),
  company: z.string().trim().max(100).optional().default(""),
  rating: z.coerce.number().min(1).max(5),
  comment: z.string().trim().min(10, "Please share at least 10 characters.").max(600),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ip = getClientIp(req);
    const limit = rateLimit(`mkt-vendor-review:${ip}`, 10, 60 * 60 * 1000);
    if (!limit.allowed) return rateLimitResponse(limit);

    await ensureMarketplaceReady();

    const { id } = await context.params;
    const vendorId = Number(id);
    if (!Number.isInteger(vendorId) || vendorId <= 0) {
      return NextResponse.json({ error: "Invalid provider ID." }, { status: 400 });
    }

    const body = await req.json();
    const parsed = reviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid review." },
        { status: 400 }
      );
    }

    const vendor = await prisma.marketplaceVendor.findUnique({
      where: { id: vendorId },
    });
    if (!vendor) {
      return NextResponse.json({ error: "Provider not found." }, { status: 404 });
    }

    const existingReviews = Array.isArray(vendor.reviews)
      ? (vendor.reviews as unknown as VendorReview[])
      : [];

    const newReview: VendorReview = {
      id: crypto.randomUUID(),
      authorName: parsed.data.authorName,
      company: parsed.data.company || null,
      rating: Number(parsed.data.rating.toFixed(1)),
      comment: parsed.data.comment,
      createdAt: new Date().toISOString(),
    };

    const nextReviews = [newReview, ...existingReviews].slice(0, 50);
    const avgRating = Number(
      (
        nextReviews.reduce((sum, r) => sum + Number(r.rating || 5), 0) /
        nextReviews.length
      ).toFixed(1)
    );

    await prisma.marketplaceVendor.update({
      where: { id: vendorId },
      data: {
        reviews: nextReviews,
        rating: avgRating,
      },
    });

    const [session, cookieStore] = await Promise.all([
      getSession(req).catch(() => null),
      cookies(),
    ]);
    const ownedTokens = parseOwnedRfqCookie(cookieStore.get(RFQ_COOKIE_NAME)?.value);
    const vendorCookieRaw = cookieStore.get(VENDOR_COOKIE_NAME)?.value;
    const vendorCookieId =
      vendorCookieRaw && !Number.isNaN(Number(vendorCookieRaw))
        ? Number(vendorCookieRaw)
        : null;

    const snapshot = await getMarketplaceSnapshot({
      ownedTokens,
      sessionUserId: session?.userId ?? null,
      sessionOrgId: session?.organizationId ?? null,
      sessionEmail: session?.email ?? null,
      vendorCookieId,
    });

    return NextResponse.json({ success: true, snapshot });
  } catch (error) {
    console.error("POST /api/marketplace/vendors/[id]/reviews error:", error);
    return NextResponse.json(
      { error: "Unable to submit review right now." },
      { status: 500 }
    );
  }
}
