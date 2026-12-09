import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth/session";
import {
  ensureMarketplaceReady,
  findActiveVendorForSession,
  getMarketplaceSnapshot,
  parseOwnedRfqCookie,
  RFQ_COOKIE_NAME,
  VENDOR_COOKIE_NAME,
} from "@/lib/marketplace/store";

const upgradeSchema = z.object({
  subscriptionTier: z.enum(["FREE", "PRO", "ENTERPRISE"]).optional(),
  billingCycle: z.enum(["MONTHLY", "ANNUAL"]).optional(),
  isFeatured: z.boolean().optional(),
  addLeadCredits: z.coerce.number().int().min(0).max(500).optional(),
});

export async function POST(req: NextRequest) {
  try {
    await ensureMarketplaceReady();

    const body = await req.json();
    const parsed = upgradeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid subscription update." },
        { status: 400 }
      );
    }

    const [session, cookieStore] = await Promise.all([
      getSession(req).catch(() => null),
      cookies(),
    ]);

    const vendorCookieRaw = cookieStore.get(VENDOR_COOKIE_NAME)?.value;
    const vendorCookieId =
      vendorCookieRaw && !Number.isNaN(Number(vendorCookieRaw))
        ? Number(vendorCookieRaw)
        : null;

    const vendor = await findActiveVendorForSession({
      sessionOrgId: session?.organizationId ?? null,
      sessionUserId: session?.userId ?? null,
      sessionEmail: session?.email ?? null,
      vendorCookieId,
    });

    if (!vendor) {
      return NextResponse.json(
        { error: "Please register your provider profile first." },
        { status: 403 }
      );
    }

    const nextTier = parsed.data.subscriptionTier ?? vendor.subscriptionTier;
    const planConfig = await prisma.marketplacePlanConfig.findUnique({
      where: { tier: nextTier },
    });

    await prisma.marketplaceVendor.update({
      where: { id: vendor.id },
      data: {
        ...(parsed.data.subscriptionTier !== undefined && {
          subscriptionTier: parsed.data.subscriptionTier,
          isFeatured:
            parsed.data.isFeatured ?? Boolean(planConfig?.featuredListingIncluded),
        }),
        ...(parsed.data.billingCycle !== undefined && {
          billingCycle: parsed.data.billingCycle,
        }),
        ...(parsed.data.isFeatured !== undefined && {
          isFeatured: parsed.data.isFeatured,
        }),
        ...(parsed.data.addLeadCredits && parsed.data.addLeadCredits > 0
          ? { leadCredits: { increment: parsed.data.addLeadCredits } }
          : {}),
      },
    });

    const ownedTokens = parseOwnedRfqCookie(cookieStore.get(RFQ_COOKIE_NAME)?.value);
    const snapshot = await getMarketplaceSnapshot({
      ownedTokens,
      sessionUserId: session?.userId ?? null,
      sessionOrgId: session?.organizationId ?? null,
      sessionEmail: session?.email ?? null,
      vendorCookieId: vendor.id,
    });

    return NextResponse.json({ success: true, snapshot });
  } catch (error) {
    console.error("POST /api/marketplace/vendors/upgrade error:", error);
    return NextResponse.json(
      { error: "Unable to update provider subscription." },
      { status: 500 }
    );
  }
}
