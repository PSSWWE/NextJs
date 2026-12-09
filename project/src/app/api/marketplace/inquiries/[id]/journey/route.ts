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
import { getShipmentStageLabel, type JourneyEvent } from "@/lib/marketplace/types";
import { absoluteUrl } from "@/lib/seo";

const journeySchema = z.object({
  shipmentStage: z.enum([
    "AWARDED",
    "BOOKING_CONFIRMED",
    "PICKED_UP",
    "CUSTOMS_EXPORT",
    "IN_TRANSIT",
    "CUSTOMS_IMPORT",
    "OUT_FOR_DELIVERY",
    "DELIVERED",
  ]),
  trackingReference: z.string().trim().max(80).optional().default(""),
  location: z.string().trim().max(120).optional().default(""),
  note: z.string().trim().min(2, "Please include a milestone note.").max(500),
});

export async function PATCH(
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
    const parsed = journeySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid shipment milestone." },
        { status: 400 }
      );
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
    if (inquiry.status !== "AWARDED" || !inquiry.awardedQuoteId) {
      return NextResponse.json(
        { error: "Shipment journey tracking starts once a quote is awarded." },
        { status: 409 }
      );
    }

    const winningQuote = inquiry.quotes.find(
      (q) => q.id === inquiry.awardedQuoteId || q.status === "ACCEPTED"
    );

    const vendorCookieRaw = cookieStore.get(VENDOR_COOKIE_NAME)?.value;
    const vendorCookieId =
      vendorCookieRaw && !Number.isNaN(Number(vendorCookieRaw))
        ? Number(vendorCookieRaw)
        : null;

    const activeVendor = await findActiveVendorForSession({
      sessionOrgId: session?.organizationId ?? null,
      sessionUserId: session?.userId ?? null,
      sessionEmail: session?.email ?? null,
      vendorCookieId,
    });

    const isWinningVendor = Boolean(
      activeVendor && winningQuote && activeVendor.id === winningQuote.vendorId
    );
    const isSuperAdmin = session?.platformRole === "SUPER_ADMIN";

    if (!isWinningVendor && !isSuperAdmin) {
      return NextResponse.json(
        { error: "Only the awarded logistics provider can update shipment milestones." },
        { status: 403 }
      );
    }

    const existingEvents = Array.isArray(inquiry.journeyEvents)
      ? (inquiry.journeyEvents as unknown as JourneyEvent[])
      : [];

    const actorName = isWinningVendor
      ? winningQuote!.vendor.companyName
      : session?.name || "PSS Operations";

    const newEvent: JourneyEvent = {
      stage: parsed.data.shipmentStage,
      location: parsed.data.location || null,
      note: parsed.data.note,
      actorName,
      createdAt: new Date().toISOString(),
    };

    const nextEvents = [...existingEvents, newEvent];
    const nextTrackingRef = parsed.data.trackingReference || inquiry.trackingReference || null;

    await prisma.marketplaceInquiry.update({
      where: { id: inquiryId },
      data: {
        shipmentStage: parsed.data.shipmentStage,
        trackingReference: nextTrackingRef,
        journeyEvents: nextEvents,
      },
    });

    const stageLabel = getShipmentStageLabel(parsed.data.shipmentStage);
    const manageUrl = `${absoluteUrl("/marketplace")}?rfqId=${inquiry.id}&rfqToken=${encodeURIComponent(inquiry.accessToken)}`;

    await sendMarketplaceNotification({
      to: inquiry.customerEmail,
      subject: `Shipment Update (${inquiry.referenceCode}): ${stageLabel}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #0B1F3A;">Shipment Milestone Updated: ${escapeHtml(stageLabel)}</h2>
          <p><strong>${escapeHtml(actorName)}</strong> posted a new update for <strong>${escapeHtml(inquiry.referenceCode)}</strong> (${escapeHtml(inquiry.originCity)} to ${escapeHtml(inquiry.destinationCity)}).</p>
          <div style="background: #F5F9FF; border: 1px solid #BFDBFE; border-radius: 8px; padding: 16px; margin: 16px 0;">
            <p style="margin: 0 0 6px;"><strong>Stage:</strong> ${escapeHtml(stageLabel)}</p>
            ${parsed.data.location ? `<p style="margin: 0 0 6px;"><strong>Location:</strong> ${escapeHtml(parsed.data.location)}</p>` : ""}
            ${nextTrackingRef ? `<p style="margin: 0 0 6px;"><strong>AWB / BL / Tracking Ref:</strong> ${escapeHtml(nextTrackingRef)}</p>` : ""}
            <p style="margin: 0;"><strong>Update:</strong> ${escapeHtml(parsed.data.note)}</p>
          </div>
          <p><a href="${manageUrl}" style="display:inline-block;background:#0057FF;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none;font-weight:bold;">Track Full Journey on PSS Marketplace</a></p>
        </div>
      `,
      text: `Shipment ${inquiry.referenceCode} is now ${stageLabel}. ${parsed.data.note}${nextTrackingRef ? ` Ref: ${nextTrackingRef}` : ""}. Track at ${manageUrl}`,
    });

    const ownedTokens = parseOwnedRfqCookie(cookieStore.get(RFQ_COOKIE_NAME)?.value);
    const snapshot = await getMarketplaceSnapshot({
      ownedTokens,
      sessionUserId: session?.userId ?? null,
      sessionOrgId: session?.organizationId ?? null,
      sessionEmail: session?.email ?? null,
      vendorCookieId,
    });

    return NextResponse.json({ success: true, snapshot });
  } catch (error) {
    console.error("PATCH /api/marketplace/inquiries/[id]/journey error:", error);
    return NextResponse.json(
      { error: "Unable to update shipment journey right now." },
      { status: 500 }
    );
  }
}
