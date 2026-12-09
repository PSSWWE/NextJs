import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import {
  ensureMarketplaceReady,
  escapeHtml,
  getMarketplaceSnapshot,
  parseOwnedRfqCookie,
  RFQ_COOKIE_NAME,
  sendMarketplaceNotification,
  VENDOR_COOKIE_NAME,
} from "@/lib/marketplace/store";
import { absoluteUrl } from "@/lib/seo";

const inviteSchema = z.object({
  vendorIds: z.array(z.coerce.number().int().positive()).min(1).max(20),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureMarketplaceReady();

    const { id } = await context.params;
    const inquiryId = Number(id);
    if (!Number.isInteger(inquiryId) || inquiryId <= 0) {
      return NextResponse.json({ error: "Invalid inquiry ID." }, { status: 400 });
    }

    const body = await req.json();
    const parsed = inviteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Select at least one provider." },
        { status: 400 }
      );
    }

    const [session, cookieStore, inquiry] = await Promise.all([
      getSession(req).catch(() => null),
      cookies(),
      prisma.marketplaceInquiry.findUnique({ where: { id: inquiryId } }),
    ]);

    if (!inquiry) {
      return NextResponse.json({ error: "Inquiry not found." }, { status: 404 });
    }

    const ownedTokens = parseOwnedRfqCookie(cookieStore.get(RFQ_COOKIE_NAME)?.value);
    const isSuperAdmin = session?.platformRole === "SUPER_ADMIN";
    const isOwner =
      (session?.userId !== undefined && inquiry.customerUserId === session.userId) ||
      (Boolean(session?.email) &&
        inquiry.customerEmail.toLowerCase() === session!.email.trim().toLowerCase()) ||
      (Boolean(ownedTokens[inquiry.id]) && ownedTokens[inquiry.id] === inquiry.accessToken);

    if (!isOwner && !isSuperAdmin) {
      return NextResponse.json(
        { error: "Only the inquiry owner can invite specific providers." },
        { status: 403 }
      );
    }

    const vendorsToInvite = await prisma.marketplaceVendor.findMany({
      where: {
        id: { in: parsed.data.vendorIds },
        isActive: true,
        emailVerified: true,
      },
    });

    if (vendorsToInvite.length === 0) {
      return NextResponse.json({ error: "No matching active providers found." }, { status: 404 });
    }

    const existingInvited = Array.isArray(inquiry.invitedVendorEmails)
      ? inquiry.invitedVendorEmails.map((e) => String(e).toLowerCase())
      : [];
    const mergedInvited = Array.from(
      new Set([
        ...existingInvited,
        ...vendorsToInvite.map((v) => v.contactEmail.trim().toLowerCase()),
      ])
    );

    await prisma.marketplaceInquiry.update({
      where: { id: inquiry.id },
      data: { invitedVendorEmails: mergedInvited },
    });

    const marketplaceUrl = absoluteUrl(`/marketplace?rfqId=${inquiry.id}`);
    await Promise.all(
      vendorsToInvite.map((vendor) =>
        sendMarketplaceNotification({
          to: vendor.contactEmail,
          subject: `Invitation to Quote: ${inquiry.referenceCode} (${inquiry.originCity} → ${inquiry.destinationCity})`,
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
              <h2 style="color: #0B1F3A;">You Have Been Invited to Quote</h2>
              <p>Hello <strong>${escapeHtml(vendor.companyName)}</strong>, a shipper invited you to submit a competitive quote for <strong>${escapeHtml(inquiry.referenceCode)}</strong>.</p>
              <div style="background: #F5F9FF; border: 1px solid #BFDBFE; border-radius: 8px; padding: 14px; margin: 14px 0;">
                <p style="margin: 0 0 6px;"><strong>Corridor:</strong> ${escapeHtml(inquiry.originCity)}, ${escapeHtml(inquiry.originCountry)} → ${escapeHtml(inquiry.destinationCity)}, ${escapeHtml(inquiry.destinationCountry)}</p>
                <p style="margin: 0 0 6px;"><strong>Cargo:</strong> ${escapeHtml(inquiry.cargoType)} · ${inquiry.weightKg} kg · ${inquiry.pieces} pcs</p>
                <p style="margin: 0;"><strong>Incoterm:</strong> ${escapeHtml(inquiry.incoterm)}</p>
              </div>
              <p><a href="${marketplaceUrl}" style="display:inline-block;background:#0057FF;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none;font-weight:bold;">Submit Your Quotation</a></p>
            </div>
          `,
          text: `Invitation to quote on ${inquiry.referenceCode} (${inquiry.originCity} -> ${inquiry.destinationCity}). Submit quote at ${marketplaceUrl}`,
        })
      )
    );

    await audit(
      session?.userId
        ? {
            userId: session.userId,
            email: session.email,
            organizationId: session.organizationId ?? null,
          }
        : null,
      req,
      "marketplace.inquiry.invited",
      "MarketplaceInquiry",
      inquiry.id,
      {
        referenceCode: inquiry.referenceCode,
        invitedVendorIds: vendorsToInvite.map((v) => v.id),
      }
    );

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

    return NextResponse.json({
      success: true,
      invitedCount: vendorsToInvite.length,
      snapshot,
    });
  } catch (error) {
    console.error("POST /api/marketplace/inquiries/[id]/invite error:", error);
    return NextResponse.json(
      { error: "Unable to send provider invitations." },
      { status: 500 }
    );
  }
}
