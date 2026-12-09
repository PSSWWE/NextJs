import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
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

    const emailLower = session.email.trim().toLowerCase();
    const [inAppNotifications, preference] = await Promise.all([
      prisma.marketplaceNotification.findMany({
        where: { recipientEmail: emailLower },
        orderBy: { createdAt: "desc" },
        take: 15,
      }),
      prisma.marketplaceNotificationPreference.findUnique({
        where: { email: emailLower },
      }),
    ]);

    const inAppUnreadCount = inAppNotifications.filter((n) => !n.isRead).length;

    return NextResponse.json({
      unreadCount: openInquiriesCount,
      inAppUnreadCount,
      openInquiriesCount,
      quotesReceivedCount: recentQuotesOnMine.length,
      items,
      inAppNotifications: inAppNotifications.map((n) => ({
        id: n.id,
        inquiryId: n.inquiryId,
        vendorId: n.vendorId,
        quoteId: n.quoteId,
        category: n.category,
        title: n.title,
        body: n.body,
        actionUrl: n.actionUrl,
        isRead: n.isRead,
        createdAt: n.createdAt.toISOString(),
      })),
      preferences: preference
        ? {
            email: preference.email,
            whatsappNumber: preference.whatsappNumber,
            emailEnabled: preference.emailEnabled,
            whatsappEnabled: preference.whatsappEnabled,
            inAppEnabled: preference.inAppEnabled,
            rfqUpdates: preference.rfqUpdates,
            quoteUpdates: preference.quoteUpdates,
            messageUpdates: preference.messageUpdates,
          }
        : {
            email: emailLower,
            whatsappNumber: null,
            emailEnabled: true,
            whatsappEnabled: true,
            inAppEnabled: true,
            rfqUpdates: true,
            quoteUpdates: true,
            messageUpdates: true,
          },
    });
  } catch (error) {
    console.error("GET /api/marketplace/notifications error:", error);
    return NextResponse.json({
      unreadCount: 0,
      inAppUnreadCount: 0,
      openInquiriesCount: 0,
      quotesReceivedCount: 0,
      items: [],
      inAppNotifications: [],
      preferences: null,
    });
  }
}

const patchNotificationSchema = z.object({
  markAllRead: z.boolean().optional(),
  notificationId: z.coerce.number().int().positive().optional(),
  preferences: z
    .object({
      whatsappNumber: z.string().trim().max(40).nullable().optional(),
      emailEnabled: z.boolean().optional(),
      whatsappEnabled: z.boolean().optional(),
      inAppEnabled: z.boolean().optional(),
      rfqUpdates: z.boolean().optional(),
      quoteUpdates: z.boolean().optional(),
      messageUpdates: z.boolean().optional(),
    })
    .optional(),
});

export async function PATCH(req: NextRequest) {
  try {
    const session = await getSession(req).catch(() => null);
    if (!session?.userId || !session.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await ensureMarketplaceReady();
    const body = await req.json();
    const parsed = patchNotificationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid notification request." }, { status: 400 });
    }

    const emailLower = session.email.trim().toLowerCase();

    if (parsed.data.markAllRead) {
      await prisma.marketplaceNotification.updateMany({
        where: { recipientEmail: emailLower, isRead: false },
        data: { isRead: true },
      });
    } else if (parsed.data.notificationId) {
      await prisma.marketplaceNotification.updateMany({
        where: { id: parsed.data.notificationId, recipientEmail: emailLower },
        data: { isRead: true },
      });
    }

    if (parsed.data.preferences) {
      const p = parsed.data.preferences;
      await prisma.marketplaceNotificationPreference.upsert({
        where: { email: emailLower },
        update: {
          ...(p.whatsappNumber !== undefined && { whatsappNumber: p.whatsappNumber || null }),
          ...(p.emailEnabled !== undefined && { emailEnabled: p.emailEnabled }),
          ...(p.whatsappEnabled !== undefined && { whatsappEnabled: p.whatsappEnabled }),
          ...(p.inAppEnabled !== undefined && { inAppEnabled: p.inAppEnabled }),
          ...(p.rfqUpdates !== undefined && { rfqUpdates: p.rfqUpdates }),
          ...(p.quoteUpdates !== undefined && { quoteUpdates: p.quoteUpdates }),
          ...(p.messageUpdates !== undefined && { messageUpdates: p.messageUpdates }),
        },
        create: {
          email: emailLower,
          whatsappNumber: p.whatsappNumber || null,
          emailEnabled: p.emailEnabled ?? true,
          whatsappEnabled: p.whatsappEnabled ?? true,
          inAppEnabled: p.inAppEnabled ?? true,
          rfqUpdates: p.rfqUpdates ?? true,
          quoteUpdates: p.quoteUpdates ?? true,
          messageUpdates: p.messageUpdates ?? true,
        },
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("PATCH /api/marketplace/notifications error:", error);
    return NextResponse.json(
      { error: "Unable to update notification settings." },
      { status: 500 }
    );
  }
}
