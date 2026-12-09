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
  RFQ_COOKIE_NAME,
  sendMarketplaceVerificationEmail,
  VENDOR_COOKIE_NAME,
} from "@/lib/marketplace/store";
import { notifyMatchedProvidersForInquiry } from "@/lib/marketplace/notifications";

const verifySchema = z.object({
  action: z.enum(["verify", "resend"]).default("verify"),
  type: z.enum(["inquiry", "vendor"]),
  id: z.coerce.number().int().positive().optional(),
  email: z.string().trim().email().optional(),
  code: z.string().trim().max(12).optional(),
  token: z.string().trim().max(120).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const limit = rateLimit(`mkt-verify:${ip}`, 25, 60 * 60 * 1000);
    if (!limit.allowed) return rateLimitResponse(limit);

    await ensureMarketplaceReady();

    const body = await req.json();
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid verification request." },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const [session, cookieStore] = await Promise.all([
      getSession(req).catch(() => null),
      cookies(),
    ]);

    const ownedTokens = parseOwnedRfqCookie(
      cookieStore.get(RFQ_COOKIE_NAME)?.value
    );
    const vendorCookieRaw = cookieStore.get(VENDOR_COOKIE_NAME)?.value;
    let vendorCookieId =
      vendorCookieRaw && !Number.isNaN(Number(vendorCookieRaw))
        ? Number(vendorCookieRaw)
        : null;

    if (input.action === "resend") {
      const resendLimit = rateLimit(`mkt-resend:${ip}:${input.type}`, 5, 60 * 60 * 1000);
      if (!resendLimit.allowed) return rateLimitResponse(resendLimit);

      if (!input.id || !input.email) {
        return NextResponse.json(
          { error: "Record ID and email are required to resend verification." },
          { status: 400 }
        );
      }

      const freshCode = generateVerificationCode();
      const freshToken = generateVerificationToken();
      const freshExpires = new Date(Date.now() + 30 * 60 * 1000);

      if (input.type === "inquiry") {
        const inquiry = await prisma.marketplaceInquiry.findFirst({
          where: { id: input.id, customerEmail: input.email },
        });
        if (!inquiry) {
          return NextResponse.json({ error: "Pending inquiry not found." }, { status: 404 });
        }
        if (inquiry.emailVerified) {
          return NextResponse.json({
            success: true,
            alreadyVerified: true,
            target: "inquiry",
            referenceCode: inquiry.referenceCode,
          });
        }
        await prisma.marketplaceInquiry.update({
          where: { id: inquiry.id },
          data: {
            emailVerificationCode: freshCode,
            emailVerificationToken: freshToken,
            emailVerificationExpires: freshExpires,
          },
        });
        await sendMarketplaceVerificationEmail({
          to: inquiry.customerEmail,
          target: "inquiry",
          label: `${inquiry.referenceCode} (${inquiry.originCity} -> ${inquiry.destinationCity})`,
          code: freshCode,
          token: freshToken,
        });
      } else {
        const vendor = await prisma.marketplaceVendor.findFirst({
          where: { id: input.id, contactEmail: input.email },
        });
        if (!vendor) {
          return NextResponse.json({ error: "Pending provider profile not found." }, { status: 404 });
        }
        if (vendor.emailVerified && vendor.isActive && vendor.verified) {
          return NextResponse.json({
            success: true,
            alreadyVerified: true,
            target: "vendor",
            companyName: vendor.companyName,
          });
        }
        await prisma.marketplaceVendor.update({
          where: { id: vendor.id },
          data: {
            emailVerificationCode: freshCode,
            emailVerificationToken: freshToken,
            emailVerificationExpires: freshExpires,
          },
        });
        await sendMarketplaceVerificationEmail({
          to: vendor.contactEmail,
          target: "vendor",
          label: vendor.companyName,
          code: freshCode,
          token: freshToken,
        });
      }

      return NextResponse.json({
        success: true,
        resent: true,
        message: "A fresh 6-digit verification code has been sent to your email.",
      });
    }

    // Verify mode (by token or by 6-digit code)
    if (!input.token && !input.code) {
      return NextResponse.json(
        { error: "Enter the 6-digit verification code sent to your email." },
        { status: 400 }
      );
    }

    const now = new Date();
    let verifiedInquiryId: number | null = null;
    let verifiedReferenceCode: string | null = null;
    let verifiedVendorId: number | null = null;
    let verifiedCompanyName: string | null = null;

    if (input.type === "inquiry") {
      const inquiry = input.token
        ? await prisma.marketplaceInquiry.findFirst({
            where: { emailVerificationToken: input.token },
          })
        : await prisma.marketplaceInquiry.findFirst({
            where: {
              ...(input.id ? { id: input.id } : {}),
              ...(input.email ? { customerEmail: input.email } : {}),
              emailVerificationCode: input.code,
            },
          });

      if (!inquiry) {
        return NextResponse.json(
          { error: "Invalid verification code or link. Please double-check and try again." },
          { status: 400 }
        );
      }

      if (!inquiry.emailVerified) {
        if (
          inquiry.emailVerificationExpires &&
          inquiry.emailVerificationExpires < now
        ) {
          return NextResponse.json(
            { error: "Verification code expired. Click Resend Code to get a new one." },
            { status: 410 }
          );
        }

        await prisma.marketplaceInquiry.update({
          where: { id: inquiry.id },
          data: {
            emailVerified: true,
            status: inquiry.status === "PENDING_VERIFICATION" ? "OPEN" : inquiry.status,
            emailVerificationCode: null,
            emailVerificationToken: null,
            emailVerificationExpires: null,
          },
        });
      }

      verifiedInquiryId = inquiry.id;
      verifiedReferenceCode = inquiry.referenceCode;
      ownedTokens[inquiry.id] = inquiry.accessToken;

      const snapForMatch = await getMarketplaceSnapshot({
        ownedTokens,
        sessionUserId: session?.userId ?? null,
        sessionOrgId: session?.organizationId ?? null,
        sessionEmail: session?.email ?? null,
        vendorCookieId,
      });
      await notifyMatchedProvidersForInquiry(
        inquiry,
        snapForMatch.vendors,
        Array.isArray(inquiry.invitedVendorEmails)
          ? inquiry.invitedVendorEmails.map(String)
          : []
      );
    } else {
      const vendor = input.token
        ? await prisma.marketplaceVendor.findFirst({
            where: { emailVerificationToken: input.token },
          })
        : await prisma.marketplaceVendor.findFirst({
            where: {
              ...(input.id ? { id: input.id } : {}),
              ...(input.email ? { contactEmail: input.email } : {}),
              emailVerificationCode: input.code,
            },
          });

      if (!vendor) {
        return NextResponse.json(
          { error: "Invalid verification code or link. Please double-check and try again." },
          { status: 400 }
        );
      }

      if (!vendor.emailVerified || !vendor.isActive || !vendor.verified) {
        if (
          vendor.emailVerificationExpires &&
          vendor.emailVerificationExpires < now
        ) {
          return NextResponse.json(
            { error: "Verification code expired. Click Resend Code to get a new one." },
            { status: 410 }
          );
        }

        await prisma.marketplaceVendor.update({
          where: { id: vendor.id },
          data: {
            verified: true,
            emailVerified: true,
            isActive: true,
            emailVerificationCode: null,
            emailVerificationToken: null,
            emailVerificationExpires: null,
          },
        });
      }

      verifiedVendorId = vendor.id;
      verifiedCompanyName = vendor.companyName;
      vendorCookieId = vendor.id;
    }

    const snapshot = await getMarketplaceSnapshot({
      ownedTokens,
      sessionUserId: session?.userId ?? null,
      sessionOrgId: session?.organizationId ?? null,
      vendorCookieId,
    });

    const res = NextResponse.json({
      success: true,
      verified: true,
      target: input.type,
      inquiryId: verifiedInquiryId,
      referenceCode: verifiedReferenceCode,
      vendorId: verifiedVendorId,
      companyName: verifiedCompanyName,
      snapshot,
    });

    if (input.type === "inquiry") {
      res.cookies.set(RFQ_COOKIE_NAME, JSON.stringify(ownedTokens), {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      });
    } else if (verifiedVendorId) {
      res.cookies.set(VENDOR_COOKIE_NAME, String(verifiedVendorId), {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      });
    }

    return res;
  } catch (error) {
    console.error("POST /api/marketplace/verify error:", error);
    return NextResponse.json(
      { error: "Verification failed. Please try again." },
      { status: 500 }
    );
  }
}
