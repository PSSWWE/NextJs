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

const messageSchema = z.object({
  message: z
    .string()
    .trim()
    .min(2, "Please enter a message.")
    .max(600, "Message must be 600 characters or fewer."),
  quoteId: z.coerce.number().int().positive().optional(),
  attachments: z
    .array(
      z.object({
        name: z.string().trim().max(160),
        size: z.number().nonnegative().max(2 * 1024 * 1024),
        type: z.string().trim().max(120),
        dataUrl: z.string().max(1500000).optional(),
      })
    )
    .max(5)
    .optional()
    .default([]),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ip = getClientIp(req);
    const limit = rateLimit(`mkt-msg:${ip}`, 30, 60 * 60 * 1000);
    if (!limit.allowed) return rateLimitResponse(limit);

    await ensureMarketplaceReady();

    const { id } = await context.params;
    const inquiryId = Number(id);
    if (!Number.isInteger(inquiryId) || inquiryId <= 0) {
      return NextResponse.json({ error: "Invalid inquiry ID." }, { status: 400 });
    }

    const body = await req.json();
    const parsed = messageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid message." },
        { status: 400 }
      );
    }

    const [session, cookieStore, inquiry] = await Promise.all([
      getSession(req).catch(() => null),
      cookies(),
      prisma.marketplaceInquiry.findFirst({
        where: { id: inquiryId, emailVerified: true },
        include: {
          quotes: { include: { vendor: true } },
        },
      }),
    ]);

    if (!inquiry) {
      return NextResponse.json({ error: "Shipping inquiry not found." }, { status: 404 });
    }

    const ownedTokens = parseOwnedRfqCookie(
      cookieStore.get(RFQ_COOKIE_NAME)?.value
    );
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
      (ownedTokens[inquiry.id] && ownedTokens[inquiry.id] === inquiry.accessToken);

    if (!isCustomerOwner && !vendor) {
      return NextResponse.json(
        {
          error:
            "Register as a logistics provider or open your own shipping inquiry to send messages.",
        },
        { status: 403 }
      );
    }

    const senderType = isCustomerOwner ? "CUSTOMER" : "VENDOR";
    const senderName = isCustomerOwner
      ? inquiry.companyName || inquiry.customerName
      : vendor!.companyName;

    await prisma.marketplaceMessage.create({
      data: {
        inquiryId: inquiry.id,
        senderType,
        senderName,
        vendorId: isCustomerOwner ? null : vendor!.id,
        quoteId: parsed.data.quoteId ?? null,
        shipmentRef: inquiry.trackingReference || null,
        message: parsed.data.message,
        attachments: parsed.data.attachments.length > 0 ? parsed.data.attachments : undefined,
      },
    });

    const marketplaceUrl = absoluteUrl(`/marketplace?rfqId=${inquiry.id}`);
    if (senderType === "VENDOR") {
      await dispatchMarketplaceNotification({
        recipientEmail: inquiry.customerEmail,
        recipientPhone: inquiry.customerPhone,
        inquiryId: inquiry.id,
        vendorId: vendor!.id,
        quoteId: parsed.data.quoteId ?? null,
        category: "MESSAGE",
        title: `New message on ${inquiry.referenceCode} from ${senderName}`,
        body: parsed.data.message,
        emailSubject: `New message on ${inquiry.referenceCode} from ${senderName}`,
        emailHtml: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #0B1F3A;">New Message on Your Shipping Inquiry</h2>
            <p><strong>${escapeHtml(senderName)}</strong> posted a message on <strong>${escapeHtml(inquiry.referenceCode)}</strong>:</p>
            <blockquote style="background:#F5F9FF;border-left:4px solid #0057FF;padding:12px 16px;margin:16px 0;">${escapeHtml(parsed.data.message)}</blockquote>
            <p><a href="${marketplaceUrl}" style="display:inline-block;background:#0057FF;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none;font-weight:bold;">Reply on PSS Marketplace</a></p>
          </div>
        `,
        actionUrl: marketplaceUrl,
      });
    } else {
      const notifiedEmails = new Set<string>();
      for (const q of inquiry.quotes) {
        if (q.vendor?.contactEmail && !notifiedEmails.has(q.vendor.contactEmail)) {
          notifiedEmails.add(q.vendor.contactEmail);
          await dispatchMarketplaceNotification({
            recipientEmail: q.vendor.contactEmail,
            recipientPhone: q.vendor.contactPhone,
            inquiryId: inquiry.id,
            vendorId: q.vendorId,
            quoteId: parsed.data.quoteId ?? q.id,
            category: "MESSAGE",
            title: `Customer reply on ${inquiry.referenceCode}`,
            body: `${senderName}: ${parsed.data.message}`,
            emailSubject: `Customer reply on ${inquiry.referenceCode}`,
            emailHtml: `
              <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2 style="color: #0B1F3A;">Customer Reply on ${escapeHtml(inquiry.referenceCode)}</h2>
                <p><strong>${escapeHtml(senderName)}</strong> replied:</p>
                <blockquote style="background:#F5F9FF;border-left:4px solid #0057FF;padding:12px 16px;margin:16px 0;">${escapeHtml(parsed.data.message)}</blockquote>
                <p><a href="${marketplaceUrl}" style="display:inline-block;background:#0057FF;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none;font-weight:bold;">View Discussion on PSS Marketplace</a></p>
              </div>
            `,
            actionUrl: marketplaceUrl,
          });
        }
      }
    }

    const snapshot = await getMarketplaceSnapshot({
      ownedTokens,
      sessionUserId: session?.userId ?? null,
      sessionOrgId: session?.organizationId ?? null,
      sessionEmail: session?.email ?? null,
      vendorCookieId: vendor?.id ?? null,
    });

    return NextResponse.json({ success: true, snapshot });
  } catch (error) {
    console.error("POST /api/marketplace/inquiries/[id]/messages error:", error);
    return NextResponse.json(
      { error: "Unable to send message right now." },
      { status: 500 }
    );
  }
}
