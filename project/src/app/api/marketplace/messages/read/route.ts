import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth/session";
import {
  ensureMarketplaceReady,
  findActiveVendorForSession,
  getMarketplaceSnapshot,
  parseOwnedRfqCookie,
  RFQ_COOKIE_NAME,
  VENDOR_COOKIE_NAME,
} from "@/lib/marketplace/store";

const readSchema = z.object({
  inquiryId: z.coerce.number().int().positive(),
});

export async function POST(req: NextRequest) {
  try {
    await ensureMarketplaceReady();
    const body = await req.json();
    const parsed = readSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid inquiry ID." }, { status: 400 });
    }

    const [session, cookieStore, inquiry] = await Promise.all([
      getSession(req).catch(() => null),
      cookies(),
      prisma.marketplaceInquiry.findUnique({ where: { id: parsed.data.inquiryId } }),
    ]);

    if (!inquiry) {
      return NextResponse.json({ error: "Inquiry not found." }, { status: 404 });
    }

    const ownedTokens = parseOwnedRfqCookie(cookieStore.get(RFQ_COOKIE_NAME)?.value);
    const vendorCookieRaw = cookieStore.get(VENDOR_COOKIE_NAME)?.value;
    const vendorCookieId =
      vendorCookieRaw && !Number.isNaN(Number(vendorCookieRaw))
        ? Number(vendorCookieRaw)
        : null;

    const vendor = await findActiveVendorForSession({
      sessionOrgId: session?.organizationId ?? null,
      sessionUserId: session?.userId ?? null,
      sessionEmail: session?.email ?? null,
      vendorCookieId,
    });

    const isCustomerOwner =
      (session?.userId && inquiry.customerUserId === session.userId) ||
      (Boolean(session?.email) &&
        inquiry.customerEmail.toLowerCase() === session!.email.trim().toLowerCase()) ||
      (Boolean(ownedTokens[inquiry.id]) && ownedTokens[inquiry.id] === inquiry.accessToken);

    if (!isCustomerOwner && !vendor) {
      return NextResponse.json({ success: true });
    }

    // Mark messages from the opposite party as read
    const otherSenderType = isCustomerOwner ? "VENDOR" : "CUSTOMER";
    await prisma.marketplaceMessage.updateMany({
      where: {
        inquiryId: inquiry.id,
        senderType: otherSenderType,
        isRead: false,
      },
      data: {
        isRead: true,
        readAt: new Date(),
      },
    });

    const snapshot = await getMarketplaceSnapshot({
      ownedTokens,
      sessionUserId: session?.userId ?? null,
      sessionOrgId: session?.organizationId ?? null,
      sessionEmail: session?.email ?? null,
      vendorCookieId: vendor?.id ?? vendorCookieId,
    });

    return NextResponse.json({ success: true, snapshot });
  } catch (error) {
    console.error("POST /api/marketplace/messages/read error:", error);
    return NextResponse.json(
      { error: "Unable to mark messages as read." },
      { status: 500 }
    );
  }
}
