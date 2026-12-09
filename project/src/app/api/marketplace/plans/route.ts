import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/auth/requireSuperAdmin";
import { ensureMarketplaceReady } from "@/lib/marketplace/store";

export async function GET() {
  try {
    await ensureMarketplaceReady();
    const plans = await prisma.marketplacePlanConfig.findMany({
      orderBy: { monthlyPrice: "asc" },
    });
    return NextResponse.json({ success: true, plans });
  } catch (error) {
    console.error("GET /api/marketplace/plans error:", error);
    return NextResponse.json(
      { error: "Unable to load marketplace plans." },
      { status: 500 }
    );
  }
}

const updatePlanSchema = z.object({
  tier: z.enum(["FREE", "PRO", "ENTERPRISE"]),
  name: z.string().trim().min(2).max(60),
  tagline: z.string().trim().min(4).max(160),
  monthlyPrice: z.coerce.number().min(0).max(100000),
  annualPrice: z.coerce.number().min(0).max(1000000),
  monthlyRfqLimit: z.coerce.number().int().min(1).max(1000000),
  maxEmployees: z.coerce.number().int().min(1).max(10000),
  payPerLeadPrice: z.coerce.number().min(0).max(10000),
  featuredListingPrice: z.coerce.number().min(0).max(10000),
  featuredRfqPrice: z.coerce.number().min(0).max(10000),
  commissionPct: z.coerce.number().min(0).max(50),
  featuredListingIncluded: z.boolean(),
  priorityQuotation: z.boolean(),
  analyticsAccess: z.boolean(),
  apiAccess: z.boolean(),
  automationAccess: z.boolean(),
  premiumSupport: z.boolean(),
  features: z.array(z.string().trim().min(2).max(160)).min(1).max(12),
});

export async function PATCH(req: NextRequest) {
  const auth = await requireSuperAdmin(req);
  if (auth.error) return auth.error;

  try {
    await ensureMarketplaceReady();
    const body = await req.json();
    const parsed = updatePlanSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid plan configuration." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const updated = await prisma.marketplacePlanConfig.update({
      where: { tier: d.tier },
      data: {
        name: d.name,
        tagline: d.tagline,
        monthlyPrice: d.monthlyPrice,
        annualPrice: d.annualPrice,
        monthlyRfqLimit: d.monthlyRfqLimit,
        maxEmployees: d.maxEmployees,
        payPerLeadPrice: d.payPerLeadPrice,
        featuredListingPrice: d.featuredListingPrice,
        featuredRfqPrice: d.featuredRfqPrice,
        commissionPct: d.commissionPct,
        featuredListingIncluded: d.featuredListingIncluded,
        priorityQuotation: d.priorityQuotation,
        analyticsAccess: d.analyticsAccess,
        apiAccess: d.apiAccess,
        automationAccess: d.automationAccess,
        premiumSupport: d.premiumSupport,
        features: d.features,
      },
    });

    return NextResponse.json({ success: true, plan: updated });
  } catch (error) {
    console.error("PATCH /api/marketplace/plans error:", error);
    return NextResponse.json(
      { error: "Unable to update plan configuration." },
      { status: 500 }
    );
  }
}
