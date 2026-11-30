import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth/session";
import { ensureMarketplaceReady } from "@/lib/marketplace/store";

export type MarketplaceNotificationItem = {
  id: string;
  kind: "rfq" | "quote" | "message";
  title: string;
  subtitle: string;
  createdAt: string;
  href: string;
};

export async function GET(req: NextRequest) {
  try {
    const session = await getSession(req).catch(() => null);
    if (!session?.userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await ensureMarketplaceReady();

    const [openInquiriesCount, recentInquiries, recentQuotesOnMine, recentMessages] =
      await Promise.all([
        prisma.marketplaceInquiry.count({
          where: { emailVerified: true, status: { in: ["OPEN", "QUOTED"] } },
        }),
        prisma.marketplaceInquiry.findMany({
          where: { emailVerified: true, status: { in: ["OPEN", "QUOTED"] } },
          orderBy: { createdAt: "desc" },
          take: 4,
          select: {
            id: true,
            referenceCode: true,
            originCity: true,
            originCountry: true,
            destinationCity: true,
            destinationCountry: true,
            serviceMode: true,
            createdAt: true,
          },
        }),
        prisma.marketplaceQuote.findMany({
          where: {
            inquiry: {
              emailVerified: true,
              customerUserId: session.userId,
            },
          },
          orderBy: { createdAt: "desc" },
          take: 4,
          include: {
            vendor: { select: { companyName: true } },
            inquiry: { select: { id: true, referenceCode: true } },
          },
        }),
        prisma.marketplaceMessage.findMany({
          where: {
            inquiry: { emailVerified: true },
          },
          orderBy: { createdAt: "desc" },
          take: 3,
          include: {
            inquiry: { select: { id: true, referenceCode: true } },
          },
        }),
      ]);

    const items: MarketplaceNotificationItem[] = [
      ...recentQuotesOnMine.map((q) => ({
        id: `quote-${q.id}`,
        kind: "quote" as const,
        title: `New Quote: ${q.currency} ${q.price.toLocaleString()}`,
        subtitle: `${q.vendor.companyName} quoted on ${q.inquiry.referenceCode}`,
        createdAt: q.createdAt.toISOString(),
        href: `/marketplace?inquiryId=${q.inquiry.id}`,
      })),
      ...recentMessages.map((m) => ({
        id: `msg-${m.id}`,
        kind: "message" as const,
        title: `${m.senderName} posted on ${m.inquiry.referenceCode}`,
        subtitle:
          m.message.length > 72 ? `${m.message.slice(0, 69)}...` : m.message,
        createdAt: m.createdAt.toISOString(),
        href: `/marketplace?inquiryId=${m.inquiry.id}`,
      })),
      ...recentInquiries.map((inq) => ({
        id: `rfq-${inq.id}`,
        kind: "rfq" as const,
        title: `${inq.referenceCode}: ${inq.originCity} → ${inq.destinationCity}`,
        subtitle: `${inq.originCountry} to ${inq.destinationCountry} (${inq.serviceMode.replace(/_/g, " ")})`,
        createdAt: inq.createdAt.toISOString(),
        href: `/marketplace?inquiryId=${inq.id}`,
      })),
    ]
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      )
      .slice(0, 6);

    return NextResponse.json({
      unreadCount: openInquiriesCount,
      openInquiriesCount,
      quotesReceivedCount: recentQuotesOnMine.length,
      items,
    });
  } catch (error) {
    console.error("GET /api/marketplace/notifications error:", error);
    return NextResponse.json({
      unreadCount: 0,
      openInquiriesCount: 0,
      quotesReceivedCount: 0,
      items: [],
    });
  }
}
