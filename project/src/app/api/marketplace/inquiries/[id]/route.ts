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

const updateInquirySchema = z.object({
  customerType: z.enum(["B2B", "B2C"]).optional(),
  customerName: z.string().trim().min(2).max(80).optional(),
  companyName: z.string().trim().max(100).optional(),
  customerPhone: z.string().trim().max(40).optional(),
  serviceMode: z
    .enum([
      "COURIER_PARCEL",
      "AIR_FREIGHT",
      "SEA_FCL",
      "SEA_LCL",
      "ROAD_FREIGHT",
      "RAIL_FREIGHT",
      "CUSTOMS_CLEARANCE",
      "WAREHOUSING",
      "DOOR_TO_DOOR",
      "ECOMMERCE_FULFILLMENT",
    ])
    .optional(),
  cargoType: z.string().trim().min(2).max(80).optional(),
  originCountry: z.string().trim().min(2).max(60).optional(),
  originCity: z.string().trim().min(2).max(60).optional(),
  originPostalCode: z.string().trim().max(24).optional(),
  destinationCountry: z.string().trim().min(2).max(60).optional(),
  destinationCity: z.string().trim().min(2).max(60).optional(),
  destinationPostalCode: z.string().trim().max(24).optional(),
  weightKg: z.coerce.number().positive().max(500000).optional(),
  volumeCbm: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? null : Number(v)),
    z.number().nonnegative().max(10000).nullable().optional()
  ),
  pieces: z.coerce.number().int().min(1).max(100000).optional(),
  incoterm: z.enum(["DDP", "DAP", "CIF", "FOB", "EXW", "FCA", "CPT", "CIP"]).optional(),
  targetDate: z.string().trim().max(30).optional(),
  expiresAt: z.string().trim().max(30).optional(),
  visibility: z.enum(["PUBLIC", "PRIVATE", "INVITE_ONLY"]).optional(),
  budgetMax: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? null : Number(v)),
    z.number().positive().max(10000000).nullable().optional()
  ),
  currency: z
    .enum(["USD", "EUR", "GBP", "AED", "SAR", "PKR", "CNY", "SGD", "CAD", "AUD", "TRY", "INR"])
    .optional(),
  notes: z.string().trim().min(10).max(1200).optional(),
  status: z.enum(["DRAFT", "OPEN", "QUOTED", "CLOSED", "CANCELLED"]).optional(),
});

async function authorizeOwnerOrAdmin(req: NextRequest, inquiryId: number) {
  const [session, cookieStore, inquiry] = await Promise.all([
    getSession(req).catch(() => null),
    cookies(),
    prisma.marketplaceInquiry.findUnique({ where: { id: inquiryId } }),
  ]);

  if (!inquiry) {
    return { error: NextResponse.json({ error: "Shipping inquiry not found." }, { status: 404 }) };
  }

  const ownedTokens = parseOwnedRfqCookie(cookieStore.get(RFQ_COOKIE_NAME)?.value);
  const vendorCookieRaw = cookieStore.get(VENDOR_COOKIE_NAME)?.value;
  const vendorCookieId =
    vendorCookieRaw && !Number.isNaN(Number(vendorCookieRaw))
      ? Number(vendorCookieRaw)
      : null;

  const isSuperAdmin = session?.platformRole === "SUPER_ADMIN";
  const isOwner =
    (session?.userId !== undefined && inquiry.customerUserId === session.userId) ||
    (Boolean(session?.email) &&
      inquiry.customerEmail.toLowerCase() === session!.email.trim().toLowerCase()) ||
    (Boolean(ownedTokens[inquiry.id]) && ownedTokens[inquiry.id] === inquiry.accessToken);

  if (!isOwner && !isSuperAdmin) {
    return {
      error: NextResponse.json(
        { error: "Only the inquiry owner or platform administrator can modify this inquiry." },
        { status: 403 }
      ),
    };
  }

  return { session, inquiry, ownedTokens, vendorCookieId, isSuperAdmin };
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ip = getClientIp(req);
    const limit = rateLimit(`mkt-inq-edit:${ip}`, 30, 60 * 60 * 1000);
    if (!limit.allowed) return rateLimitResponse(limit);

    await ensureMarketplaceReady();
    const { id } = await context.params;
    const inquiryId = Number(id);
    if (!Number.isInteger(inquiryId) || inquiryId <= 0) {
      return NextResponse.json({ error: "Invalid inquiry ID." }, { status: 400 });
    }

    const auth = await authorizeOwnerOrAdmin(req, inquiryId);
    if ("error" in auth) return auth.error;

    const { session, inquiry, ownedTokens, vendorCookieId, isSuperAdmin } = auth;

    if (inquiry.status === "AWARDED" && !isSuperAdmin) {
      return NextResponse.json(
        { error: "Awarded inquiries cannot be edited by the shipper." },
        { status: 409 }
      );
    }

    const body = await req.json();
    const parsed = updateInquirySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid inquiry update." },
        { status: 400 }
      );
    }

    const input = parsed.data;
    await prisma.marketplaceInquiry.update({
      where: { id: inquiry.id },
      data: {
        ...(input.customerType !== undefined && { customerType: input.customerType }),
        ...(input.customerName !== undefined && { customerName: input.customerName }),
        ...(input.companyName !== undefined && { companyName: input.companyName || null }),
        ...(input.customerPhone !== undefined && { customerPhone: input.customerPhone || null }),
        ...(input.serviceMode !== undefined && { serviceMode: input.serviceMode }),
        ...(input.cargoType !== undefined && { cargoType: input.cargoType }),
        ...(input.originCountry !== undefined && { originCountry: input.originCountry }),
        ...(input.originCity !== undefined && { originCity: input.originCity }),
        ...(input.originPostalCode !== undefined && { originPostalCode: input.originPostalCode || null }),
        ...(input.destinationCountry !== undefined && { destinationCountry: input.destinationCountry }),
        ...(input.destinationCity !== undefined && { destinationCity: input.destinationCity }),
        ...(input.destinationPostalCode !== undefined && { destinationPostalCode: input.destinationPostalCode || null }),
        ...(input.weightKg !== undefined && { weightKg: input.weightKg }),
        ...(input.volumeCbm !== undefined && { volumeCbm: input.volumeCbm }),
        ...(input.pieces !== undefined && { pieces: input.pieces }),
        ...(input.incoterm !== undefined && { incoterm: input.incoterm }),
        ...(input.targetDate !== undefined && { targetDate: input.targetDate || null }),
        ...(input.expiresAt !== undefined && { expiresAt: input.expiresAt || null }),
        ...(input.visibility !== undefined && { visibility: input.visibility }),
        ...(input.budgetMax !== undefined && { budgetMax: input.budgetMax }),
        ...(input.currency !== undefined && { currency: input.currency }),
        ...(input.notes !== undefined && { notes: input.notes }),
        ...(input.status !== undefined && { status: input.status }),
        ...(input.status !== undefined && { status: input.status }),
      },
    });

    const snapshot = await getMarketplaceSnapshot({
      ownedTokens,
      sessionUserId: session?.userId ?? null,
      sessionOrgId: session?.organizationId ?? null,
      vendorCookieId,
    });

    return NextResponse.json({
      success: true,
      inquiryId: inquiry.id,
      snapshot,
    });
  } catch (error) {
    console.error("PATCH /api/marketplace/inquiries/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to update shipping inquiry." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ip = getClientIp(req);
    const limit = rateLimit(`mkt-inq-del:${ip}`, 20, 60 * 60 * 1000);
    if (!limit.allowed) return rateLimitResponse(limit);

    await ensureMarketplaceReady();
    const { id } = await context.params;
    const inquiryId = Number(id);
    if (!Number.isInteger(inquiryId) || inquiryId <= 0) {
      return NextResponse.json({ error: "Invalid inquiry ID." }, { status: 400 });
    }

    const auth = await authorizeOwnerOrAdmin(req, inquiryId);
    if ("error" in auth) return auth.error;

    const { session, inquiry, ownedTokens, vendorCookieId, isSuperAdmin } = auth;

    if (inquiry.status === "AWARDED" && !isSuperAdmin) {
      return NextResponse.json(
        { error: "Awarded inquiries cannot be deleted once awarded." },
        { status: 409 }
      );
    }

    await prisma.marketplaceInquiry.delete({
      where: { id: inquiry.id },
    });

    const nextTokens = { ...ownedTokens };
    delete nextTokens[inquiry.id];

    const snapshot = await getMarketplaceSnapshot({
      ownedTokens: nextTokens,
      sessionUserId: session?.userId ?? null,
      sessionOrgId: session?.organizationId ?? null,
      vendorCookieId,
    });

    const res = NextResponse.json({
      success: true,
      deletedId: inquiry.id,
      snapshot,
    });

    res.cookies.set(RFQ_COOKIE_NAME, JSON.stringify(nextTokens), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });

    return res;
  } catch (error) {
    console.error("DELETE /api/marketplace/inquiries/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to delete shipping inquiry." },
      { status: 500 }
    );
  }
}
