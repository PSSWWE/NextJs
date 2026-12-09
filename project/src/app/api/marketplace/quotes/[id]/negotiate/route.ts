import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth/session";
import {
  ensureMarketplaceReady,
  escapeHtml,
  findActiveVendorForSession,
  getMarketplaceSnapshot,
  parseOwnedRfqCookie,
  RFQ_COOKIE_NAME,
  sendMarketplaceNotification,
  VENDOR_COOKIE_NAME,
} from "@/lib/marketplace/store";
import { absoluteUrl } from "@/lib/seo";

const negotiateSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("CUSTOMER_COUNTER"),
    counterPrice: z.coerce.number().positive("Counter-offer price must be greater than 0.").max(10000000),
    counterNote: z.string().trim().max(600).optional().default(""),
    rfqToken: z.string().trim().optional(),
  }),
  z.object({
    action: z.literal("VENDOR_REVISE"),
    revisedPrice: z.coerce.number().positive("Revised price must be greater than 0.").max(10000000),
    revisedNote: z.string().trim().max(600).optional().default(""),
  }),
]);

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureMarketplaceReady();

    const { id } = await context.params;
    const quoteId = Number(id);
    if (!Number.isInteger(quoteId) || quoteId <= 0) {
      return NextResponse.json({ error: "Invalid quote ID." }, { status: 400 });
    }

    const body = await req.json();
    const parsed = negotiateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid negotiation request." },
        { status: 400 }
      );
    }

    const [session, cookieStore, quote] = await Promise.all([
      getSession(req).catch(() => null),
      cookies(),
      prisma.marketplaceQuote.findUnique({
        where: { id: quoteId },
        include: { inquiry: true, vendor: true },
      }),
    ]);

    if (!quote) {
      return NextResponse.json({ error: "Quotation not found." }, { status: 404 });
    }
    if (quote.inquiry.status === "AWARDED" || quote.inquiry.status === "CLOSED") {
      return NextResponse.json(
        { error: "This inquiry is already awarded or closed." },
        { status: 409 }
      );
    }

    const ownedTokens = parseOwnedRfqCookie(cookieStore.get(RFQ_COOKIE_NAME)?.value);
    const vendorCookieRaw = cookieStore.get(VENDOR_COOKIE_NAME)?.value;
    const vendorCookieId =
      vendorCookieRaw && !Number.isNaN(Number(vendorCookieRaw))
        ? Number(vendorCookieRaw)
        : null;

    if (parsed.data.action === "CUSTOMER_COUNTER") {
      const hasValidToken =
        Boolean(parsed.data.rfqToken) && parsed.data.rfqToken === quote.inquiry.accessToken;
      const isCustomer =
        (session?.userId && quote.inquiry.customerUserId === session.userId) ||
        (Boolean(session?.email) &&
          quote.inquiry.customerEmail.toLowerCase() === session!.email.trim().toLowerCase()) ||
        (Boolean(ownedTokens[quote.inquiryId]) &&
          ownedTokens[quote.inquiryId] === quote.inquiry.accessToken) ||
        hasValidToken;

      if (!isCustomer) {
        return NextResponse.json(
          { error: "Only the inquiry owner can propose a counter-offer." },
          { status: 403 }
        );
      }

      const noteText =
        parsed.data.counterNote ||
        `Proposed counter-offer of ${quote.currency} ${parsed.data.counterPrice.toLocaleString()}`;

      await prisma.$transaction([
        prisma.marketplaceQuote.update({
          where: { id: quote.id },
          data: {
            counterPrice: parsed.data.counterPrice,
            counterNote: parsed.data.counterNote || null,
            negotiationStatus: "CUSTOMER_COUNTERED",
            status: "NEGOTIATING",
          },
        }),
        prisma.marketplaceMessage.create({
          data: {
            inquiryId: quote.inquiryId,
            senderType: "CUSTOMER",
            senderName: quote.inquiry.companyName || quote.inquiry.customerName,
            message: `[Counter-Offer to ${quote.vendor.companyName}: ${quote.currency} ${parsed.data.counterPrice.toLocaleString()}] ${noteText}`,
          },
        }),
      ]);

      const marketplaceUrl = absoluteUrl("/marketplace");
      await sendMarketplaceNotification({
        to: quote.vendor.contactEmail,
        subject: `Counter-offer received for ${quote.inquiry.referenceCode} (${quote.currency} ${parsed.data.counterPrice.toLocaleString()})`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #0B1F3A;">Customer Counter-Offer Received</h2>
            <p>The customer on <strong>${escapeHtml(quote.inquiry.referenceCode)}</strong> proposed a counter-offer of <strong>${escapeHtml(quote.currency)} ${parsed.data.counterPrice.toLocaleString()}</strong> against your quote of ${escapeHtml(quote.currency)} ${quote.price.toLocaleString()}.</p>
            ${parsed.data.counterNote ? `<p><strong>Note:</strong> ${escapeHtml(parsed.data.counterNote)}</p>` : ""}
            <p><a href="${marketplaceUrl}" style="display:inline-block;background:#0057FF;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none;font-weight:bold;">Respond or Revise Quote</a></p>
          </div>
        `,
        text: `Counter-offer on ${quote.inquiry.referenceCode}: ${quote.currency} ${parsed.data.counterPrice}. Respond at ${marketplaceUrl}`,
      });
    } else {
      const activeVendor = await findActiveVendorForSession({
        sessionOrgId: session?.organizationId ?? null,
        sessionUserId: session?.userId ?? null,
        sessionEmail: session?.email ?? null,
        vendorCookieId,
      });

      if (!activeVendor || activeVendor.id !== quote.vendorId) {
        return NextResponse.json(
          { error: "Only the quoting provider can revise this quotation." },
          { status: 403 }
        );
      }

      const revisedNote =
        parsed.data.revisedNote ||
        `Revised quotation to ${quote.currency} ${parsed.data.revisedPrice.toLocaleString()}`;

      await prisma.$transaction([
        prisma.marketplaceQuote.update({
          where: { id: quote.id },
          data: {
            price: parsed.data.revisedPrice,
            counterPrice: null,
            counterNote: parsed.data.revisedNote || quote.counterNote,
            negotiationStatus: "VENDOR_REVISED",
            status: "SUBMITTED",
            revisedAt: new Date(),
          },
        }),
        prisma.marketplaceMessage.create({
          data: {
            inquiryId: quote.inquiryId,
            senderType: "VENDOR",
            senderName: quote.vendor.companyName,
            vendorId: quote.vendorId,
            message: `[Revised Quote: ${quote.currency} ${parsed.data.revisedPrice.toLocaleString()}] ${revisedNote}`,
          },
        }),
      ]);

      const manageUrl = `${absoluteUrl("/marketplace")}?rfqId=${quote.inquiryId}&rfqToken=${encodeURIComponent(quote.inquiry.accessToken)}&acceptQuoteId=${quote.id}`;
      await sendMarketplaceNotification({
        to: quote.inquiry.customerEmail,
        subject: `Revised quote for ${quote.inquiry.referenceCode} from ${quote.vendor.companyName}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #0B1F3A;">Provider Submitted a Revised Quotation</h2>
            <p><strong>${escapeHtml(quote.vendor.companyName)}</strong> updated their quote for <strong>${escapeHtml(quote.inquiry.referenceCode)}</strong> to <strong>${escapeHtml(quote.currency)} ${parsed.data.revisedPrice.toLocaleString()}</strong>.</p>
            ${parsed.data.revisedNote ? `<p><strong>Provider Note:</strong> ${escapeHtml(parsed.data.revisedNote)}</p>` : ""}
            <p><a href="${manageUrl}" style="display:inline-block;background:#059669;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none;font-weight:bold;">Review &amp; Accept Revised Quote</a></p>
          </div>
        `,
        text: `${quote.vendor.companyName} revised quote for ${quote.inquiry.referenceCode} to ${quote.currency} ${parsed.data.revisedPrice}. Review at ${manageUrl}`,
      });
    }

    const snapshot = await getMarketplaceSnapshot({
      ownedTokens,
      sessionUserId: session?.userId ?? null,
      sessionOrgId: session?.organizationId ?? null,
      sessionEmail: session?.email ?? null,
      vendorCookieId,
    });

    return NextResponse.json({ success: true, snapshot });
  } catch (error) {
    console.error("POST /api/marketplace/quotes/[id]/negotiate error:", error);
    return NextResponse.json(
      { error: "Unable to process price negotiation right now." },
      { status: 500 }
    );
  }
}
