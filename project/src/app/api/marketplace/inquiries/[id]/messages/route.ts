import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth/session";
import { getClientIp, rateLimit, rateLimitResponse } from "@/lib/rateLimit";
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

const messageSchema = z.object({
  message: z
    .string()
    .trim()
    .min(2, "Please enter a message.")
    .max(600, "Message must be 600 characters or fewer."),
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

    let vendor = null;
    if (session?.organizationId) {
      vendor = await prisma.marketplaceVendor.findFirst({
        where: { organizationId: session.organizationId, isActive: true, emailVerified: true },
      });
    }
    if (!vendor && vendorCookieId) {
      vendor = await prisma.marketplaceVendor.findFirst({
        where: { id: vendorCookieId, isActive: true, emailVerified: true },
      });
    }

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
        message: parsed.data.message,
      },
    });

    const marketplaceUrl = absoluteUrl("/marketplace");
    if (senderType === "VENDOR") {
      await sendMarketplaceNotification({
        to: inquiry.customerEmail,
        subject: `New message on ${inquiry.referenceCode} from ${senderName}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #0B1F3A;">New Message on Your Shipping Inquiry</h2>
            <p><strong>${escapeHtml(senderName)}</strong> posted a question/update on <strong>${escapeHtml(inquiry.referenceCode)}</strong>:</p>
            <blockquote style="background:#F5F9FF;border-left:4px solid #0057FF;padding:12px 16px;margin:16px 0;">${escapeHtml(parsed.data.message)}</blockquote>
            <p><a href="${marketplaceUrl}" style="display:inline-block;background:#0057FF;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none;font-weight:bold;">Reply on PSS Marketplace</a></p>
          </div>
        `,
        text: `Message from ${senderName} on ${inquiry.referenceCode}: "${parsed.data.message}". Reply at ${marketplaceUrl}`,
      });
    } else {
      const notifiedEmails = new Set<string>();
      for (const q of inquiry.quotes) {
        if (q.vendor?.contactEmail && !notifiedEmails.has(q.vendor.contactEmail)) {
          notifiedEmails.add(q.vendor.contactEmail);
          await sendMarketplaceNotification({
            to: q.vendor.contactEmail,
            subject: `Customer reply on ${inquiry.referenceCode}`,
            html: `
              <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2 style="color: #0B1F3A;">Customer Reply on ${escapeHtml(inquiry.referenceCode)}</h2>
                <p><strong>${escapeHtml(senderName)}</strong> replied:</p>
                <blockquote style="background:#F5F9FF;border-left:4px solid #0057FF;padding:12px 16px;margin:16px 0;">${escapeHtml(parsed.data.message)}</blockquote>
                <p><a href="${marketplaceUrl}" style="display:inline-block;background:#0057FF;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none;font-weight:bold;">View Discussion on PSS Marketplace</a></p>
              </div>
            `,
            text: `Reply from ${senderName} on ${inquiry.referenceCode}: "${parsed.data.message}". View at ${marketplaceUrl}`,
          });
        }
      }
    }

    const snapshot = await getMarketplaceSnapshot({
      ownedTokens,
      sessionUserId: session?.userId ?? null,
      sessionOrgId: session?.organizationId ?? null,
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
