import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { getClientIp, rateLimit, rateLimitResponse } from "@/lib/rateLimit";
import {
  ensureMarketplaceReady,
  escapeHtml,
  generateAccessToken,
  generateReferenceCode,
  generateVerificationCode,
  generateVerificationToken,
  getMarketplaceSnapshot,
  parseOwnedRfqCookie,
  RFQ_COOKIE_NAME,
  sendMarketplaceNotification,
  sendMarketplaceVerificationEmail,
  VENDOR_COOKIE_NAME,
} from "@/lib/marketplace/store";
import { matchProvidersForInquiry } from "@/lib/marketplace/matching";
import { absoluteUrl } from "@/lib/seo";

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
    "CUSTOMS_CLEARANCE",
    "WAREHOUSING",
    "DOOR_TO_DOOR",
    "ECOMMERCE_FULFILLMENT",
  ]),
  cargoType: z.string().trim().min(2, "Cargo type is required.").max(80),
  originCountry: z.string().trim().min(2, "Origin country is required.").max(60),
  originCity: z.string().trim().min(2, "Origin city is required.").max(60),
  originPostalCode: z.string().trim().max(24).optional().default(""),
  destinationCountry: z
    .string()
    .trim()
    .min(2, "Destination country is required.")
    .max(60),
  destinationCity: z.string().trim().min(2, "Destination city is required.").max(60),
  destinationPostalCode: z.string().trim().max(24).optional().default(""),
  pickupRequired: z.boolean().optional().default(true),
  deliveryRequired: z.boolean().optional().default(true),
  weightKg: z.coerce
    .number()
    .positive("Weight must be greater than 0.")
    .max(500000),
  lengthCm: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? undefined : Number(v)),
    z.number().nonnegative().max(5000).optional()
  ),
  widthCm: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? undefined : Number(v)),
    z.number().nonnegative().max(5000).optional()
  ),
  heightCm: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? undefined : Number(v)),
    z.number().nonnegative().max(5000).optional()
  ),
  volumeCbm: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? undefined : Number(v)),
    z.number().nonnegative().max(10000).optional()
  ),
  pieces: z.coerce.number().int().min(1).max(100000).default(1),
  incoterm: z
    .enum(["DDP", "DAP", "CIF", "FOB", "EXW", "FCA", "CPT", "CIP"])
    .default("DDP"),
  targetDate: z.string().trim().max(30).optional().default(""),
  preferredDeliveryTime: z.string().trim().max(60).optional().default(""),
  expiresAt: z.string().trim().max(30).optional().default(""),
  visibility: z.enum(["PUBLIC", "PRIVATE", "INVITE_ONLY"]).optional().default("PUBLIC"),
  invitedVendorIds: z.array(z.coerce.number().int().positive()).max(20).optional().default([]),
  insuranceRequired: z.boolean().optional().default(false),
  customsRequired: z.boolean().optional().default(false),
  specialHandling: z.string().trim().max(400).optional().default(""),
  attachments: z
    .array(
      z.object({
        name: z.string().trim().max(160),
        size: z.number().nonnegative().max(5 * 1024 * 1024),
        type: z.string().trim().max(120),
        dataUrl: z.string().max(1500000).optional(),
      })
    )
    .max(5)
    .optional()
    .default([]),
  saveAsDraft: z.boolean().optional().default(false),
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
    const dimVolWeight =
      input.lengthCm && input.widthCm && input.heightCm
        ? Number((((input.lengthCm * input.widthCm * input.heightCm) / 5000) * input.pieces).toFixed(2))
        : null;
    const computedChargeableWeight =
      dimVolWeight !== null ? Math.max(input.weightKg, dimVolWeight) : input.weightKg;
    const computedCbm =
      input.volumeCbm ??
      (input.lengthCm && input.widthCm && input.heightCm
        ? Number((((input.lengthCm * input.widthCm * input.heightCm) / 1000000) * input.pieces).toFixed(4))
        : null);

    const invitedVendors =
      input.invitedVendorIds.length > 0
        ? await prisma.marketplaceVendor.findMany({
            where: { id: { in: input.invitedVendorIds }, isActive: true, emailVerified: true },
            select: { contactEmail: true },
          })
        : [];
    const invitedVendorEmails = invitedVendors.map((v) => v.contactEmail.trim().toLowerCase());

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
            originPostalCode: input.originPostalCode || null,
            destinationCountry: input.destinationCountry,
            destinationCity: input.destinationCity,
            destinationPostalCode: input.destinationPostalCode || null,
            pickupRequired: input.pickupRequired,
            deliveryRequired: input.deliveryRequired,
            weightKg: input.weightKg,
            lengthCm: input.lengthCm ?? null,
            widthCm: input.widthCm ?? null,
            heightCm: input.heightCm ?? null,
            chargeableWeightKg: computedChargeableWeight,
            volumeCbm: computedCbm,
            pieces: input.pieces,
            incoterm: input.incoterm,
            targetDate: input.targetDate || null,
            preferredDeliveryTime: input.preferredDeliveryTime || null,
            expiresAt: input.expiresAt || null,
            visibility: input.visibility,
            invitedVendorEmails: invitedVendorEmails.length > 0 ? invitedVendorEmails : undefined,
            insuranceRequired: input.insuranceRequired,
            customsRequired: input.customsRequired,
            specialHandling: input.specialHandling || null,
            attachments: input.attachments.length > 0 ? input.attachments : undefined,
            budgetMax: input.budgetMax ?? null,
            currency: input.currency,
            notes: input.notes,
            status: input.saveAsDraft
              ? "DRAFT"
              : isRegisteredSaasUser
                ? "OPEN"
                : "PENDING_VERIFICATION",
            emailVerified: isRegisteredSaasUser || input.saveAsDraft,
            emailVerificationCode: input.saveAsDraft ? null : verificationCode,
            emailVerificationToken: input.saveAsDraft ? null : verificationToken,
            emailVerificationExpires: input.saveAsDraft ? null : verificationExpires,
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
      sessionEmail: session?.email ?? null,
      vendorCookieId,
    });

    if (createdInquiry.status === "OPEN") {
      const matched = matchProvidersForInquiry(
        {
          originCountry: createdInquiry.originCountry,
          destinationCountry: createdInquiry.destinationCountry,
          serviceMode: createdInquiry.serviceMode,
          cargoType: createdInquiry.cargoType,
          customsRequired: createdInquiry.customsRequired,
          insuranceRequired: createdInquiry.insuranceRequired,
          budgetMax: createdInquiry.budgetMax,
          preferredDeliveryTime: createdInquiry.preferredDeliveryTime,
        },
        snapshot.vendors,
        invitedVendorEmails
      ).slice(0, 5);

      const rfqUrl = absoluteUrl(`/marketplace?rfqId=${createdInquiry.id}`);
      await Promise.all([
        audit(
          session?.userId
            ? {
                userId: session.userId,
                email: session.email,
                organizationId: session.organizationId ?? null,
              }
            : null,
          req,
          "marketplace.inquiry.created",
          "MarketplaceInquiry",
          createdInquiry.id,
          {
            referenceCode: createdInquiry.referenceCode,
            matchedProviders: matched.map((m) => ({ id: m.vendor.id, score: m.score })),
          }
        ),
        ...matched.map((m) =>
          sendMarketplaceNotification({
            to: m.vendor.contactEmail,
            subject: `${m.isInvited ? "Invited RFQ" : "Matched RFQ"} (${m.score}% Match): ${createdInquiry.referenceCode}`,
            html: `<p>Hello <strong>${escapeHtml(m.vendor.companyName)}</strong>, inquiry <strong>${escapeHtml(createdInquiry.referenceCode)}</strong> (${escapeHtml(createdInquiry.originCity)} → ${escapeHtml(createdInquiry.destinationCity)}) is a <strong>${m.score}% match</strong> for your capabilities. <a href="${rfqUrl}">Submit Quotation</a>.</p>`,
            text: `Matched RFQ ${createdInquiry.referenceCode} (${m.score}% match). Quote at ${rfqUrl}`,
          })
        ),
      ]);
    }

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
