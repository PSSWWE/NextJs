import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth/session";
import {
  ensureMarketplaceReady,
  getMarketplaceSnapshot,
  parseOwnedRfqCookie,
  RFQ_COOKIE_NAME,
  VENDOR_COOKIE_NAME,
} from "@/lib/marketplace/store";

const awardSchema = z.object({
  quoteId: z.coerce.number().int().positive(),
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
        include: { quotes: true },
      }),
    ]);

    if (!inquiry) {
      return NextResponse.json({ error: "Inquiry not found." }, { status: 404 });
    }

    const ownedTokens = parseOwnedRfqCookie(
      cookieStore.get(RFQ_COOKIE_NAME)?.value
    );
    const isOwner =
      (session?.userId && inquiry.customerUserId === session.userId) ||
      (ownedTokens[inquiry.id] && ownedTokens[inquiry.id] === inquiry.accessToken);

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
        data: { status: "AWARDED", awardedQuoteId: targetQuote.id },
      }),
    ]);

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

    return NextResponse.json({ success: true, snapshot });
  } catch (error) {
    console.error("POST /api/marketplace/inquiries/[id]/award error:", error);
    return NextResponse.json(
      { error: "Unable to award quote right now." },
      { status: 500 }
    );
  }
}
