import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth/session";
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

const awardSchema = z.object({
  quoteId: z.coerce.number().int().positive(),
  rfqToken: z.string().trim().optional(),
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
    const parsed = awardSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid quote selection." }, { status: 400 });
    }

    const [session, cookieStore, inquiry] = await Promise.all([
      getSession(req).catch(() => null),
      cookies(),
      prisma.marketplaceInquiry.findUnique({
        where: { id: inquiryId },
        include: { quotes: { include: { vendor: true } } },
      }),
    ]);

    if (!inquiry) {
      return NextResponse.json({ error: "Inquiry not found." }, { status: 404 });
    }

    const ownedTokens = parseOwnedRfqCookie(
      cookieStore.get(RFQ_COOKIE_NAME)?.value
    );
    const hasValidBodyToken =
      Boolean(parsed.data.rfqToken) && parsed.data.rfqToken === inquiry.accessToken;
    const isOwner =
      (session?.userId && inquiry.customerUserId === session.userId) ||
      (Boolean(session?.email) &&
        inquiry.customerEmail.toLowerCase() === session!.email.trim().toLowerCase()) ||
      (Boolean(ownedTokens[inquiry.id]) && ownedTokens[inquiry.id] === inquiry.accessToken) ||
      hasValidBodyToken;

    if (!isOwner) {
      return NextResponse.json(
        {
          error:
            "Only the customer who posted this shipping inquiry can award a quote.",
        },
        { status: 403 }
      );
    }

    const targetQuote = inquiry.quotes.find(
      (q) => q.id === parsed.data.quoteId
    );
    if (!targetQuote) {
      return NextResponse.json(
        { error: "Selected quote does not belong to this inquiry." },
        { status: 404 }
      );
    }

    await prisma.$transaction([
      prisma.marketplaceQuote.updateMany({
        where: { inquiryId, id: { not: targetQuote.id } },
        data: { status: "DECLINED" },
      }),
      prisma.marketplaceQuote.update({
        where: { id: targetQuote.id },
        data: { status: "ACCEPTED" },
      }),
      prisma.marketplaceInquiry.update({
        where: { id: inquiryId },
        data: {
          status: "AWARDED",
          awardedQuoteId: targetQuote.id,
          shipmentStage: "AWARDED",
          journeyEvents: [
            {
              stage: "AWARDED",
              location: `${inquiry.originCity}, ${inquiry.originCountry}`,
              note: `Shipment awarded to ${targetQuote.vendor.companyName} (${targetQuote.currency} ${targetQuote.price.toLocaleString()}).`,
              actorName: inquiry.companyName || inquiry.customerName,
              createdAt: new Date().toISOString(),
            },
          ],
        },
      }),
    ]);

    const vendorCookieRaw = cookieStore.get(VENDOR_COOKIE_NAME)?.value;
    const vendorCookieId =
      vendorCookieRaw && !Number.isNaN(Number(vendorCookieRaw))
        ? Number(vendorCookieRaw)
        : null;

    const effectiveOwnedTokens = hasValidBodyToken
      ? { ...ownedTokens, [inquiry.id]: inquiry.accessToken }
      : ownedTokens;

    const snapshot = await getMarketplaceSnapshot({
      ownedTokens: effectiveOwnedTokens,
      sessionUserId: session?.userId ?? null,
      sessionOrgId: session?.organizationId ?? null,
      sessionEmail: session?.email ?? null,
      vendorCookieId,
    });

    const marketplaceUrl = absoluteUrl("/marketplace");
    const winningVendor = targetQuote.vendor;

    await Promise.all([
      sendMarketplaceNotification({
        to: winningVendor.contactEmail,
        subject: `Quote Accepted: ${inquiry.referenceCode} (${inquiry.originCity} to ${inquiry.destinationCity})`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #059669;">Congratulations — Your Quotation Was Accepted!</h2>
            <p>Your quote of <strong>${escapeHtml(targetQuote.currency)} ${targetQuote.price.toLocaleString()}</strong> for <strong>${escapeHtml(inquiry.referenceCode)}</strong> (${escapeHtml(inquiry.originCity)}, ${escapeHtml(inquiry.originCountry)} to ${escapeHtml(inquiry.destinationCity)}, ${escapeHtml(inquiry.destinationCountry)}) has been awarded.</p>
            <div style="background: #ECFDF5; border: 1px solid #A7F3D0; border-radius: 8px; padding: 16px; margin: 16px 0;">
              <p style="margin: 0 0 6px;"><strong>Customer:</strong> ${escapeHtml(inquiry.customerName)}${inquiry.companyName ? ` (${escapeHtml(inquiry.companyName)})` : ""}</p>
              <p style="margin: 0 0 6px;"><strong>Email:</strong> ${escapeHtml(inquiry.customerEmail)}</p>
              ${inquiry.customerPhone ? `<p style="margin: 0;"><strong>Phone / WhatsApp:</strong> ${escapeHtml(inquiry.customerPhone)}</p>` : ""}
            </div>
            <p><a href="${marketplaceUrl}" style="display:inline-block;background:#0057FF;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none;font-weight:bold;">Open PSS Marketplace</a></p>
          </div>
        `,
        text: `Your quote for ${inquiry.referenceCode} (${targetQuote.currency} ${targetQuote.price}) was accepted by ${inquiry.customerName}. Contact: ${inquiry.customerEmail}${inquiry.customerPhone ? ` / ${inquiry.customerPhone}` : ""}.`,
      }),
      sendMarketplaceNotification({
        to: inquiry.customerEmail,
        subject: `Provider Contact Unlocked: ${winningVendor.companyName} (${inquiry.referenceCode})`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #0B1F3A;">Winning Provider Contact Details</h2>
            <p>You accepted the quote from <strong>${escapeHtml(winningVendor.companyName)}</strong> (${escapeHtml(targetQuote.currency)} ${targetQuote.price.toLocaleString()}) for <strong>${escapeHtml(inquiry.referenceCode)}</strong>.</p>
            <div style="background: #F5F9FF; border: 1px solid #BFDBFE; border-radius: 8px; padding: 16px; margin: 16px 0;">
              <p style="margin: 0 0 6px;"><strong>Provider:</strong> ${escapeHtml(winningVendor.companyName)} (${escapeHtml(winningVendor.city)}, ${escapeHtml(winningVendor.country)})</p>
              <p style="margin: 0 0 6px;"><strong>Email:</strong> ${escapeHtml(winningVendor.contactEmail)}</p>
              ${winningVendor.contactPhone ? `<p style="margin: 0 0 6px;"><strong>Phone / WhatsApp:</strong> ${escapeHtml(winningVendor.contactPhone)}</p>` : ""}
              ${winningVendor.website ? `<p style="margin: 0;"><strong>Website:</strong> ${escapeHtml(winningVendor.website)}</p>` : ""}
            </div>
            <p><a href="${marketplaceUrl}" style="display:inline-block;background:#0057FF;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none;font-weight:bold;">View Inquiry on PSS Marketplace</a></p>
          </div>
        `,
        text: `You accepted ${winningVendor.companyName} for ${inquiry.referenceCode}. Contact: ${winningVendor.contactEmail}${winningVendor.contactPhone ? ` / ${winningVendor.contactPhone}` : ""}.`,
      }),
    ]);

    const res = NextResponse.json({ success: true, snapshot });
    if (hasValidBodyToken) {
      res.cookies.set(RFQ_COOKIE_NAME, JSON.stringify(effectiveOwnedTokens), {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      });
    }
    return res;
  } catch (error) {
    console.error("POST /api/marketplace/inquiries/[id]/award error:", error);
    return NextResponse.json(
      { error: "Unable to award quote right now." },
      { status: 500 }
    );
  }
}
