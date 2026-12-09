import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth/session";
import { getClientIp, rateLimit, rateLimitResponse } from "@/lib/rateLimit";
import {
  ensureMarketplaceReady,
  generateAccessToken,
  generateReferenceCode,
  generateVerificationCode,
  generateVerificationToken,
  getMarketplaceSnapshot,
  parseOwnedRfqCookie,
  RFQ_COOKIE_NAME,
  sendMarketplaceVerificationEmail,
  VENDOR_COOKIE_NAME,
} from "@/lib/marketplace/store";

const createInquirySchema = z.object({
  customerType: z.enum(["B2B", "B2C"]).default("B2B"),
  customerSegment: z
    .enum(["B2B_EXPORTER", "B2B_IMPORTER", "ECOMMERCE", "B2B_ENTERPRISE", "INDIVIDUAL_B2C"])
    .optional()
    .default("B2B_ENTERPRISE"),
  customerName: z.string().trim().min(2, "Contact name is required.").max(80),
  companyName: z.string().trim().max(100).optional().default(""),
  customerEmail: z.string().trim().email("Valid email address is required.").max(120),
  customerPhone: z.string().trim().max(40).optional().default(""),
  serviceMode: z.enum([
    "COURIER_PARCEL",
    "AIR_FREIGHT",
    "SEA_FCL",
    "SEA_LCL",
    "ROAD_FREIGHT",
    "RAIL_FREIGHT",
  ]),
  cargoType: z.string().trim().min(2, "Cargo type is required.").max(80),
  originCountry: z.string().trim().min(2, "Origin country is required.").max(60),
  originCity: z.string().trim().min(2, "Origin city is required.").max(60),
  destinationCountry: z
    .string()
    .trim()
    .min(2, "Destination country is required.")
    .max(60),
  destinationCity: z.string().trim().min(2, "Destination city is required.").max(60),
  weightKg: z.coerce
    .number()
    .positive("Weight must be greater than 0.")
    .max(500000),
  volumeCbm: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? undefined : Number(v)),
    z.number().nonnegative().max(10000).optional()
  ),
  pieces: z.coerce.number().int().min(1).max(100000).default(1),
  incoterm: z.enum(["DDP", "DAP", "CIF", "FOB", "EXW"]).default("DDP"),
  targetDate: z.string().trim().max(30).optional().default(""),
  budgetMax: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? undefined : Number(v)),
    z.number().positive().max(10000000).optional()
  ),
  currency: z
    .enum(["USD", "EUR", "GBP", "AED", "SAR", "PKR", "CNY", "SGD", "CAD", "AUD", "TRY", "INR"])
    .default("USD"),
  notes: z
    .string()
    .trim()
    .min(10, "Please describe your shipment requirements (at least 10 characters).")
    .max(1200),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const limit = rateLimit(`mkt-inquiry:${ip}`, 10, 60 * 60 * 1000);
    if (!limit.allowed) return rateLimitResponse(limit);

    await ensureMarketplaceReady();

    const body = await req.json();
    const parsed = createInquirySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid inquiry data." },
        { status: 400 }
      );
    }

    const [session, cookieStore] = await Promise.all([
      getSession(req).catch(() => null),
      cookies(),
    ]);

    const input = parsed.data;
    const accessToken = generateAccessToken();
    const isRegisteredSaasUser = Boolean(session?.userId);
    const verificationCode = isRegisteredSaasUser ? null : generateVerificationCode();
    const verificationToken = isRegisteredSaasUser ? null : generateVerificationToken();
    const verificationExpires = isRegisteredSaasUser
      ? null
      : new Date(Date.now() + 30 * 60 * 1000);

    let createdInquiry = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      const referenceCode = generateReferenceCode();
      try {
        createdInquiry = await prisma.marketplaceInquiry.create({
          data: {
            referenceCode,
            customerType: input.customerType,
            customerSegment:
              input.customerSegment ||
              (input.customerType === "B2C" ? "INDIVIDUAL_B2C" : "B2B_ENTERPRISE"),
            customerName: input.customerName,
            companyName: input.companyName || null,
            customerEmail: input.customerEmail,
            customerPhone: input.customerPhone || null,
            customerUserId: session?.userId ?? null,
            accessToken,
            serviceMode: input.serviceMode,
            cargoType: input.cargoType,
            originCountry: input.originCountry,
            originCity: input.originCity,
            destinationCountry: input.destinationCountry,
            destinationCity: input.destinationCity,
            weightKg: input.weightKg,
            volumeCbm: input.volumeCbm ?? null,
            pieces: input.pieces,
            incoterm: input.incoterm,
            targetDate: input.targetDate || null,
            budgetMax: input.budgetMax ?? null,
            currency: input.currency,
            notes: input.notes,
            status: isRegisteredSaasUser ? "OPEN" : "PENDING_VERIFICATION",
            emailVerified: isRegisteredSaasUser,
            emailVerificationCode: verificationCode,
            emailVerificationToken: verificationToken,
            emailVerificationExpires: verificationExpires,
          },
        });
        break;
      } catch {
        if (attempt === 2) throw new Error("Failed to allocate unique RFQ code.");
      }
    }

    if (!createdInquiry) {
      return NextResponse.json(
        { error: "Unable to create shipping inquiry." },
        { status: 500 }
      );
    }

    if (!isRegisteredSaasUser && verificationCode && verificationToken) {
      try {
        await sendMarketplaceVerificationEmail({
          to: input.customerEmail,
          target: "inquiry",
          label: `${createdInquiry.referenceCode} (${input.originCity} -> ${input.destinationCity})`,
          code: verificationCode,
          token: verificationToken,
        });
      } catch (emailError) {
        console.error("Inquiry verification email failed:", emailError);
        await prisma.marketplaceInquiry.delete({ where: { id: createdInquiry.id } }).catch(() => null);
        return NextResponse.json(
          {
            error:
              "We could not send the verification email to that address. Please check your email and try again.",
          },
          { status: 502 }
        );
      }

      return NextResponse.json(
        {
          success: true,
          requiresVerification: true,
          verificationTarget: "inquiry",
          id: createdInquiry.id,
          referenceCode: createdInquiry.referenceCode,
          email: input.customerEmail,
        },
        { status: 202 }
      );
    }

    const ownedTokens = parseOwnedRfqCookie(
      cookieStore.get(RFQ_COOKIE_NAME)?.value
    );
    ownedTokens[createdInquiry.id] = accessToken;

    const vendorCookieRaw = cookieStore.get(VENDOR_COOKIE_NAME)?.value;
    const vendorCookieId =
      vendorCookieRaw && !Number.isNaN(Number(vendorCookieRaw))
        ? Number(vendorCookieRaw)
        : null;

    const snapshot = await getMarketplaceSnapshot({
      ownedTokens,
      sessionUserId: session?.userId ?? null,
      sessionOrgId: session?.organizationId ?? null,
      vendorCookieId,
    });

    const res = NextResponse.json({
      success: true,
      requiresVerification: false,
      inquiryId: createdInquiry.id,
      referenceCode: createdInquiry.referenceCode,
      snapshot,
    });

    res.cookies.set(RFQ_COOKIE_NAME, JSON.stringify(ownedTokens), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });

    return res;
  } catch (error) {
    console.error("POST /api/marketplace/inquiries error:", error);
    return NextResponse.json(
      { error: "Failed to publish shipping inquiry. Please try again." },
      { status: 500 }
    );
  }
}
