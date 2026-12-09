import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth/session";
import { getClientIp, rateLimit, rateLimitResponse } from "@/lib/rateLimit";
import {
  ensureMarketplaceReady,
  escapeHtml,
  findActiveVendorForSession,
  getMarketplaceSnapshot,
  parseOwnedRfqCookie,
  RFQ_COOKIE_NAME,
  VENDOR_COOKIE_NAME,
} from "@/lib/marketplace/store";
import { dispatchMarketplaceNotification } from "@/lib/marketplace/notifications";
import { absoluteUrl } from "@/lib/seo";

const createQuoteSchema = z
  .object({
    inquiryId: z.coerce.number().int().positive(),
    price: z.coerce.number().positive("Quote price must be greater than 0.").max(10000000),
    currency: z
      .enum(["USD", "EUR", "GBP", "AED", "SAR", "PKR", "CNY", "SGD", "CAD", "AUD", "TRY", "INR"])
      .default("USD"),
    transitDaysMin: z.coerce.number().int().min(1).max(180),
    transitDaysMax: z.coerce.number().int().min(1).max(180),
    validUntil: z.string().trim().max(30).optional().default(""),
    serviceIncluded: z
      .string()
      .trim()
      .min(3, "Describe service scope (e.g. Door-to-Door DDP).")
      .max(120),
    customsIncluded: z.boolean().default(false),
    insuranceIncluded: z.boolean().default(false),
    notes: z
      .string()
      .trim()
      .min(8, "Please include routing or handling notes (at least 8 characters).")
      .max(800),
  })
  .refine((d) => d.transitDaysMax >= d.transitDaysMin, {
    message: "Max transit days must be greater than or equal to min transit days.",
    path: ["transitDaysMax"],
  });

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const limit = rateLimit(`mkt-quote:${ip}`, 20, 60 * 60 * 1000);
    if (!limit.allowed) return rateLimitResponse(limit);

    await ensureMarketplaceReady();

    const body = await req.json();
    const parsed = createQuoteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid quotation data." },
        { status: 400 }
      );
    }

    const [session, cookieStore] = await Promise.all([
      getSession(req).catch(() => null),
      cookies(),
    ]);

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

    if (!vendor) {
      return NextResponse.json(
        {
          error:
            "Please register and verify your logistics provider profile in the Marketplace before submitting a quote.",
        },
        { status: 403 }
      );
    }

    const input = parsed.data;
    const inquiry = await prisma.marketplaceInquiry.findFirst({
      where: { id: input.inquiryId, emailVerified: true },
    });

    if (!inquiry) {
      return NextResponse.json({ error: "Shipping inquiry not found." }, { status: 404 });
    }
    if (inquiry.status === "AWARDED" || inquiry.status === "CLOSED") {
      return NextResponse.json(
        { error: "This inquiry is already awarded or closed to new quotations." },
        { status: 409 }
      );
    }

    const vendorPlan = await prisma.marketplacePlanConfig.findUnique({
      where: { tier: vendor.subscriptionTier || "FREE" },
    });
    const isPriorityQuote = Boolean(vendorPlan?.priorityQuotation);
    const commissionPct = vendorPlan?.commissionPct ?? 0;

    const [savedQuote] = await prisma.$transaction([
      prisma.marketplaceQuote.upsert({
        where: {
          inquiryId_vendorId: {
            inquiryId: inquiry.id,
            vendorId: vendor.id,
          },
        },
        update: {
          price: input.price,
          currency: input.currency,
          transitDaysMin: input.transitDaysMin,
          transitDaysMax: input.transitDaysMax,
          validUntil: input.validUntil || null,
          serviceIncluded: input.serviceIncluded,
          customsIncluded: input.customsIncluded,
          insuranceIncluded: input.insuranceIncluded,
          notes: input.notes,
          status: "SUBMITTED",
          isPriority: isPriorityQuote,
          commissionPct,
        },
        create: {
          inquiryId: inquiry.id,
          vendorId: vendor.id,
          price: input.price,
          currency: input.currency,
          transitDaysMin: input.transitDaysMin,
          transitDaysMax: input.transitDaysMax,
          validUntil: input.validUntil || null,
          serviceIncluded: input.serviceIncluded,
          customsIncluded: input.customsIncluded,
          insuranceIncluded: input.insuranceIncluded,
          notes: input.notes,
          status: "SUBMITTED",
          isPriority: isPriorityQuote,
          commissionPct,
        },
      }),
      ...(inquiry.status === "OPEN"
        ? [
            prisma.marketplaceInquiry.update({
              where: { id: inquiry.id },
              data: { status: "QUOTED" },
            }),
          ]
        : []),
    ]);

    const ownedTokens = parseOwnedRfqCookie(
      cookieStore.get(RFQ_COOKIE_NAME)?.value
    );

    const snapshot = await getMarketplaceSnapshot({
      ownedTokens,
      sessionUserId: session?.userId ?? null,
      sessionOrgId: session?.organizationId ?? null,
      sessionEmail: session?.email ?? null,
      vendorCookieId: vendor.id,
    });

    const manageUrl = `${absoluteUrl("/marketplace")}?rfqId=${inquiry.id}&rfqToken=${encodeURIComponent(inquiry.accessToken)}`;
    const acceptUrl = `${manageUrl}&acceptQuoteId=${savedQuote.id}`;
    await dispatchMarketplaceNotification({
      recipientEmail: inquiry.customerEmail,
      recipientPhone: inquiry.customerPhone,
      inquiryId: inquiry.id,
      vendorId: vendor.id,
      quoteId: savedQuote.id,
      category: "QUOTE",
      title: `New Quote: ${input.currency} ${input.price.toLocaleString()} for ${inquiry.referenceCode}`,
      body: `${vendor.companyName} quoted ${input.currency} ${input.price.toLocaleString()} (${input.transitDaysMin}–${input.transitDaysMax} days). Accept: ${acceptUrl}`,
      emailSubject: `New quote received for ${inquiry.referenceCode} (${vendor.companyName})`,
      emailHtml: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #0B1F3A;">New Competitive Quotation Received</h2>
          <p><strong>${escapeHtml(vendor.companyName)}</strong> (${escapeHtml(vendor.city)}, ${escapeHtml(vendor.country)}) submitted a quote for your inquiry <strong>${escapeHtml(inquiry.referenceCode)}</strong> (${escapeHtml(inquiry.originCity)} to ${escapeHtml(inquiry.destinationCity)}).</p>
          <div style="background: #F5F9FF; border: 1px solid #BFDBFE; border-radius: 8px; padding: 16px; margin: 16px 0;">
            <p style="margin: 0 0 6px;"><strong>Quoted Price:</strong> ${escapeHtml(input.currency)} ${input.price.toLocaleString()}</p>
            <p style="margin: 0 0 6px;"><strong>Estimated Transit:</strong> ${input.transitDaysMin}–${input.transitDaysMax} days</p>
            <p style="margin: 0 0 6px;"><strong>Scope:</strong> ${escapeHtml(input.serviceIncluded)}</p>
            <p style="margin: 0;"><strong>Notes:</strong> ${escapeHtml(input.notes)}</p>
          </div>
          <p style="margin: 16px 0;">
            <a href="${acceptUrl}" style="display:inline-block;background:#059669;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none;font-weight:bold;margin-right:8px;">Accept This Quote</a>
            <a href="${manageUrl}" style="display:inline-block;background:#0057FF;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none;font-weight:bold;">Compare All Quotes</a>
          </p>
        </div>
      `,
      actionUrl: acceptUrl,
    });

    return NextResponse.json({ success: true, snapshot });
  } catch (error) {
    console.error("POST /api/marketplace/quotes error:", error);
    return NextResponse.json(
      { error: "Unable to submit quotation right now." },
      { status: 500 }
    );
  }
}
