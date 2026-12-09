import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth/session";
import { getClientIp, rateLimit, rateLimitResponse } from "@/lib/rateLimit";
import {
  ensureMarketplaceReady,
  generateVerificationCode,
  generateVerificationToken,
  getMarketplaceSnapshot,
  parseOwnedRfqCookie,
  queryPaginatedVendors,
  RFQ_COOKIE_NAME,
  sendMarketplaceVerificationEmail,
  VENDOR_COOKIE_NAME,
} from "@/lib/marketplace/store";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const result = await queryPaginatedVendors({
      page: Number(sp.get("page") || "1"),
      pageSize: Number(sp.get("pageSize") || "12"),
      q: sp.get("q") || "",
      providerType: sp.get("providerType") || "ALL",
      region: sp.get("region") || "ALL",
      country: sp.get("country") || "ALL",
    });
    return NextResponse.json(result);
  } catch (error) {
    console.error("GET /api/marketplace/vendors error:", error);
    return NextResponse.json(
      { error: "Unable to load global providers." },
      { status: 500 }
    );
  }
}

const registerVendorSchema = z.object({
  companyName: z.string().trim().min(2, "Company name is required.").max(100),
  providerType: z.enum([
    "COURIER",
    "FREIGHT_FORWARDER",
    "CARGO_AGENT",
    "AIRLINE",
    "SHIPPING_LINE",
    "TRANSPORT_OPERATOR",
    "LOGISTICS_3PL",
    "CUSTOMS_BROKER",
  ]),
  country: z.string().trim().min(2, "Country is required.").max(60),
  countryCode: z.string().trim().max(4).optional().default(""),
  city: z.string().trim().min(2, "City is required.").max(60),
  serviceModes: z
    .array(
      z.enum([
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
    )
    .min(1, "Select at least one shipping service mode."),
  regionsServed: z
    .array(z.string().trim().min(2).max(50))
    .min(1, "Select at least one operating region."),
  operatingCountries: z.array(z.string().trim().min(2).max(60)).optional().default([]),
  headquarters: z.string().trim().max(120).optional().default(""),
  logoUrl: z.string().trim().max(500).optional().default(""),
  registrationNumber: z.string().trim().max(80).optional().default(""),
  yearsInOperation: z.coerce.number().int().min(1).max(200).optional().default(5),
  serviceAvailability: z.string().trim().max(80).optional().default("24/7 Global Desk"),
  priceRangeTier: z.enum(["ECONOMY", "MID_MARKET", "PREMIUM"]).optional().default("MID_MARKET"),
  typicalDeliveryDays: z.string().trim().max(60).optional().default("2-5 Days"),
  contactEmail: z.string().trim().email("Valid business email is required.").max(120),
  contactPhone: z.string().trim().max(40).optional().default(""),
  website: z.string().trim().max(160).optional().default(""),
  description: z
    .string()
    .trim()
    .min(15, "Provide a brief summary of your logistics capabilities (15+ chars).")
    .max(800),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const limit = rateLimit(`mkt-vendor:${ip}`, 15, 60 * 60 * 1000);
    if (!limit.allowed) return rateLimitResponse(limit);

    await ensureMarketplaceReady();

    const body = await req.json();
    const parsed = registerVendorSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid provider profile." },
        { status: 400 }
      );
    }

    const [session, cookieStore] = await Promise.all([
      getSession(req).catch(() => null),
      cookies(),
    ]);

    const input = parsed.data;
    const isRegisteredSaasUser = Boolean(session?.userId);
    const normalizedWebsite = input.website
      ? /^https?:\/\//i.test(input.website)
        ? input.website
        : `https://${input.website}`
      : null;

    const vendorCookieRaw = cookieStore.get(VENDOR_COOKIE_NAME)?.value;
    const vendorCookieId =
      vendorCookieRaw && !Number.isNaN(Number(vendorCookieRaw))
        ? Number(vendorCookieRaw)
        : null;

    let vendor = null;
    if (session?.organizationId) {
      vendor = await prisma.marketplaceVendor.findFirst({
        where: { organizationId: session.organizationId },
      });
    }
    if (!vendor && vendorCookieId) {
      vendor = await prisma.marketplaceVendor.findUnique({
        where: { id: vendorCookieId },
      });
    }
    if (!vendor) {
      const existingByEmail = await prisma.marketplaceVendor.findFirst({
        where: { contactEmail: input.contactEmail },
      });
      if (existingByEmail) {
        if (
          !isRegisteredSaasUser &&
          existingByEmail.emailVerified &&
          existingByEmail.isActive &&
          existingByEmail.verified
        ) {
          return NextResponse.json(
            {
              error:
                "A verified provider profile with this email already exists. Sign in with your PSS SaaS account to manage it, or use a different business email.",
            },
            { status: 409 }
          );
        }
        vendor = existingByEmail;
      }
    }

    const emailChanged = Boolean(
      vendor && vendor.contactEmail.toLowerCase() !== input.contactEmail.toLowerCase()
    );
    const needsEmailVerification =
      !isRegisteredSaasUser &&
      (!vendor || !vendor.emailVerified || !vendor.verified || emailChanged);

    const verificationCode = needsEmailVerification ? generateVerificationCode() : null;
    const verificationToken = needsEmailVerification ? generateVerificationToken() : null;
    const verificationExpires = needsEmailVerification
      ? new Date(Date.now() + 30 * 60 * 1000)
      : null;

    const createdFreshPendingVendor = !vendor && !isRegisteredSaasUser;

    if (vendor) {
      const nextVerified = isRegisteredSaasUser
        ? true
        : emailChanged
          ? false
          : vendor.verified;
      const nextEmailVerified = isRegisteredSaasUser
        ? true
        : emailChanged
          ? false
          : vendor.emailVerified;
      const nextIsActive = isRegisteredSaasUser
        ? true
        : vendor.isActive && !emailChanged;

      vendor = await prisma.marketplaceVendor.update({
        where: { id: vendor.id },
        data: {
          companyName: input.companyName,
          providerType: input.providerType,
          country: input.country,
          countryCode: input.countryCode.toUpperCase(),
          city: input.city,
          serviceModes: input.serviceModes,
          regionsServed: input.regionsServed,
          contactEmail: input.contactEmail,
          contactPhone: input.contactPhone || null,
          website: normalizedWebsite,
          logoUrl: input.logoUrl || null,
          headquarters: input.headquarters || `${input.city}, ${input.country}`,
          operatingCountries:
            input.operatingCountries.length > 0 ? input.operatingCountries : [input.country],
          registrationNumber: input.registrationNumber || null,
          yearsInOperation: input.yearsInOperation,
          serviceAvailability: input.serviceAvailability,
          priceRangeTier: input.priceRangeTier,
          typicalDeliveryDays: input.typicalDeliveryDays,
          description: input.description,
          verified: nextVerified,
          emailVerified: nextEmailVerified,
          isActive: nextIsActive,
          emailVerificationCode: verificationCode,
          emailVerificationToken: verificationToken,
          emailVerificationExpires: verificationExpires,
        },
      });
    } else {
      vendor = await prisma.marketplaceVendor.create({
        data: {
          organizationId: session?.organizationId ?? null,
          userId: session?.userId ?? null,
          companyName: input.companyName,
          providerType: input.providerType,
          country: input.country,
          countryCode: input.countryCode.toUpperCase(),
          city: input.city,
          serviceModes: input.serviceModes,
          regionsServed: input.regionsServed,
          contactEmail: input.contactEmail,
          contactPhone: input.contactPhone || null,
          website: normalizedWebsite,
          logoUrl: input.logoUrl || null,
          headquarters: input.headquarters || `${input.city}, ${input.country}`,
          operatingCountries:
            input.operatingCountries.length > 0 ? input.operatingCountries : [input.country],
          registrationNumber: input.registrationNumber || null,
          yearsInOperation: input.yearsInOperation,
          serviceAvailability: input.serviceAvailability,
          priceRangeTier: input.priceRangeTier,
          typicalDeliveryDays: input.typicalDeliveryDays,
          description: input.description,
          verified: isRegisteredSaasUser,
          emailVerified: isRegisteredSaasUser,
          isActive: isRegisteredSaasUser,
          emailVerificationCode: verificationCode,
          emailVerificationToken: verificationToken,
          emailVerificationExpires: verificationExpires,
          rating: 4.8,
          completedShipments: 0,
        },
      });
    }

    if (needsEmailVerification && verificationCode && verificationToken) {
      try {
        await sendMarketplaceVerificationEmail({
          to: input.contactEmail,
          target: "vendor",
          label: input.companyName,
          code: verificationCode,
          token: verificationToken,
        });
      } catch (emailError) {
        console.error("Vendor verification email failed:", emailError);
        if (createdFreshPendingVendor) {
          await prisma.marketplaceVendor.delete({ where: { id: vendor.id } }).catch(() => null);
        }
        return NextResponse.json(
          {
            error:
              "We could not send the verification email to that address. Please check the email and try again.",
          },
          { status: 502 }
        );
      }

      return NextResponse.json(
        {
          success: true,
          requiresVerification: true,
          verificationTarget: "vendor",
          id: vendor.id,
          companyName: vendor.companyName,
          email: input.contactEmail,
        },
        { status: 202 }
      );
    }

    const ownedTokens = parseOwnedRfqCookie(
      cookieStore.get(RFQ_COOKIE_NAME)?.value
    );

    const snapshot = await getMarketplaceSnapshot({
      ownedTokens,
      sessionUserId: session?.userId ?? null,
      sessionOrgId: session?.organizationId ?? null,
      vendorCookieId: vendor.id,
    });

    const res = NextResponse.json({
      success: true,
      requiresVerification: false,
      vendorId: vendor.id,
      snapshot,
    });

    res.cookies.set(VENDOR_COOKIE_NAME, String(vendor.id), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });

    return res;
  } catch (error) {
    console.error("POST /api/marketplace/vendors error:", error);
    return NextResponse.json(
      { error: "Unable to register logistics provider right now." },
      { status: 500 }
    );
  }
}
