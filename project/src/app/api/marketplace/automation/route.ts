import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/auth/requireSuperAdmin";
import { audit } from "@/lib/audit";
import {
  ensureMarketplaceReady,
  escapeHtml,
  sendMarketplaceNotification,
} from "@/lib/marketplace/store";
import {
  getMarketplaceBotStatus,
  runMarketplaceInquiryBot,
  setMarketplaceBotEnabled,
} from "@/lib/marketplace/bot";
import { absoluteUrl } from "@/lib/seo";

export async function GET(req: NextRequest) {
  const auth = await requireSuperAdmin(req);
  if (auth.error) return auth.error;

  try {
    await ensureMarketplaceReady();
    const todayStr = new Date().toISOString().slice(0, 10);

    const [logs, openNoQuotes, expiringSoon, inactiveVendors, botStatus] = await Promise.all([
      prisma.auditLog.findMany({
        where: { action: { startsWith: "marketplace." } },
        orderBy: { createdAt: "desc" },
        take: 25,
      }),
      prisma.marketplaceInquiry.count({
        where: { emailVerified: true, status: "OPEN", quotes: { none: {} } },
      }),
      prisma.marketplaceInquiry.count({
        where: {
          emailVerified: true,
          status: { in: ["OPEN", "QUOTED"] },
          expiresAt: { lte: todayStr },
        },
      }),
      prisma.marketplaceVendor.findMany({
        where: { isActive: true, quotes: { none: {} } },
        take: 20,
        select: {
          id: true,
          companyName: true,
          country: true,
          contactEmail: true,
          createdAt: true,
        },
      }),
      getMarketplaceBotStatus(),
    ]);

    return NextResponse.json({
      success: true,
      botStatus,
      summary: {
        openNoQuotes,
        expiringSoon,
        inactiveVendorCount: inactiveVendors.length,
      },
      inactiveVendors,
      logs: logs.map((l) => ({
        id: String(l.id),
        action: l.action,
        actorEmail: l.actorEmail,
        entityType: l.entityType,
        entityId: l.entityId,
        metadata: l.metadata,
        createdAt: l.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    console.error("GET /api/marketplace/automation error:", error);
    return NextResponse.json(
      { error: "Unable to load automation status." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireSuperAdmin(req);
  if (auth.error) return auth.error;

  try {
    await ensureMarketplaceReady();
    const body = (await req.json().catch(() => ({}))) as {
      action?: string;
      enabled?: boolean;
    };

    if (body.action === "toggle_bot") {
      const botStatus = await setMarketplaceBotEnabled(Boolean(body.enabled));
      await audit(
        {
          userId: auth.session.userId,
          email: auth.session.email,
          organizationId: auth.session.organizationId ?? null,
        },
        req,
        "marketplace.bot.toggle",
        "Marketplace",
        null,
        { enabled: botStatus.enabled }
      );
      return NextResponse.json({ success: true, botStatus });
    }

    if (body.action === "run_bot") {
      const result = await runMarketplaceInquiryBot({ force: true });
      const botStatus = await getMarketplaceBotStatus();
      await audit(
        {
          userId: auth.session.userId,
          email: auth.session.email,
          organizationId: auth.session.organizationId ?? null,
        },
        req,
        "marketplace.bot.run",
        "Marketplace",
        null,
        result
      );
      return NextResponse.json({ success: true, ...result, botStatus });
    }

    const todayStr = new Date().toISOString().slice(0, 10);
    const marketplaceUrl = absoluteUrl("/marketplace");

    // 1. Auto-expire RFQs past expiresAt and notify shippers
    const expiredCandidates = await prisma.marketplaceInquiry.findMany({
      where: {
        emailVerified: true,
        status: { in: ["OPEN", "QUOTED"] },
        expiresAt: { lt: todayStr, not: "" },
      },
      take: 25,
    });

    for (const inq of expiredCandidates) {
      await prisma.marketplaceInquiry.update({
        where: { id: inq.id },
        data: { status: "EXPIRED" },
      });
      await sendMarketplaceNotification({
        to: inq.customerEmail,
        subject: `RFQ Expired: ${inq.referenceCode}`,
        html: `<p>Your shipping inquiry <strong>${escapeHtml(inq.referenceCode)}</strong> reached its expiry date (${escapeHtml(inq.expiresAt || "")}). <a href="${marketplaceUrl}">Duplicate or republish on PSS Marketplace</a>.</p>`,
        text: `RFQ ${inq.referenceCode} expired on ${inq.expiresAt}. Republish at ${marketplaceUrl}`,
      });
    }

    // 2. Follow-up reminders for QUOTED RFQs awaiting customer decision
    const quotedPending = await prisma.marketplaceInquiry.findMany({
      where: { emailVerified: true, status: "QUOTED" },
      include: { _count: { select: { quotes: true } } },
      take: 10,
    });

    for (const inq of quotedPending) {
      await sendMarketplaceNotification({
        to: inq.customerEmail,
        subject: `Reminder: ${inq._count.quotes} quote(s) waiting for ${inq.referenceCode}`,
        html: `<p>You have <strong>${inq._count.quotes}</strong> competitive quote(s) for <strong>${escapeHtml(inq.referenceCode)}</strong> (${escapeHtml(inq.originCity)} → ${escapeHtml(inq.destinationCity)}). <a href="${marketplaceUrl}?rfqId=${inq.id}&rfqToken=${encodeURIComponent(inq.accessToken)}">Compare &amp; Accept Quote</a>.</p>`,
        text: `Reminder: ${inq._count.quotes} quotes waiting on ${inq.referenceCode}. Review at ${marketplaceUrl}`,
      });
    }

    // 3. Inactive provider detection (active providers with 0 submitted quotes)
    const inactiveVendors = await prisma.marketplaceVendor.findMany({
      where: { isActive: true, quotes: { none: {} } },
      take: 15,
      select: { id: true, companyName: true, contactEmail: true },
    });

    await audit(
      {
        userId: auth.session.userId,
        email: auth.session.email,
        organizationId: auth.session.organizationId ?? null,
      },
      req,
      "marketplace.automation.run",
      "Marketplace",
      null,
      {
        expiredUpdated: expiredCandidates.length,
        followUpRemindersSent: quotedPending.length,
        inactiveVendorsDetected: inactiveVendors.length,
      }
    );

    return NextResponse.json({
      success: true,
      expiredUpdated: expiredCandidates.length,
      followUpRemindersSent: quotedPending.length,
      inactiveVendorsDetected: inactiveVendors.length,
    });
  } catch (error) {
    console.error("POST /api/marketplace/automation error:", error);
    return NextResponse.json(
      { error: "Automation sweep failed." },
      { status: 500 }
    );
  }
}
