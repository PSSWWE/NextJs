import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getClientIp, rateLimit, rateLimitResponse } from "@/lib/rateLimit";
import {
  ensureMarketplaceReady,
  sendMarketplaceNotification,
} from "@/lib/marketplace/store";

const directMessageSchema = z.object({
  senderName: z.string().trim().min(2, "Your name is required.").max(80),
  senderEmail: z.string().trim().email("Valid email address is required.").max(120),
  senderCompany: z.string().trim().max(100).optional().default(""),
  subject: z.string().trim().min(3, "Subject is required.").max(120),
  message: z
    .string()
    .trim()
    .min(10, "Please enter at least 10 characters.")
    .max(1200),
});

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ip = getClientIp(req);
    const limit = rateLimit(`mkt-vendor-msg:${ip}`, 15, 60 * 60 * 1000);
    if (!limit.allowed) return rateLimitResponse(limit);

    await ensureMarketplaceReady();

    const { id } = await context.params;
    const vendorId = Number(id);
    if (!Number.isInteger(vendorId) || vendorId <= 0) {
      return NextResponse.json({ error: "Invalid provider ID." }, { status: 400 });
    }

    const body = await req.json();
    const parsed = directMessageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid direct message." },
        { status: 400 }
      );
    }

    const vendor = await prisma.marketplaceVendor.findUnique({
      where: { id: vendorId },
      select: {
        id: true,
        companyName: true,
        contactEmail: true,
        isActive: true,
      },
    });

    if (!vendor || !vendor.isActive) {
      return NextResponse.json({ error: "Provider not found." }, { status: 404 });
    }

    const input = parsed.data;
    const senderLabel = input.senderCompany
      ? `${input.senderName} (${input.senderCompany})`
      : input.senderName;

    await sendMarketplaceNotification({
      to: vendor.contactEmail,
      subject: `[PSS Marketplace Direct Message] ${input.subject}`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;color:#0B1F3A;">
          <h2 style="margin-bottom:8px;">New Direct Message for ${escapeHtml(vendor.companyName)}</h2>
          <p style="color:#475569;font-size:14px;">
            You received a direct inquiry from <strong>${escapeHtml(senderLabel)}</strong>
            (<a href="mailto:${escapeHtml(input.senderEmail)}">${escapeHtml(input.senderEmail)}</a>) via the PSS Global Marketplace.
          </p>
          <div style="background:#F0F6FF;border:1px solid #BFDBFE;border-radius:10px;padding:16px;margin:16px 0;">
            <div style="font-size:12px;font-weight:700;color:#0057FF;margin-bottom:6px;">
              Subject: ${escapeHtml(input.subject)}
            </div>
            <p style="margin:0;color:#0B1F3A;white-space:pre-line;line-height:1.6;">
              ${escapeHtml(input.message)}
            </p>
          </div>
          <p style="font-size:12px;color:#64748B;">
            Reply directly to <strong>${escapeHtml(input.senderEmail)}</strong> to follow up.
          </p>
        </div>
      `,
      text: `Direct Message for ${vendor.companyName}\nFrom: ${senderLabel} <${input.senderEmail}>\nSubject: ${input.subject}\n\n${input.message}`,
    });

    return NextResponse.json({
      success: true,
      vendorId: vendor.id,
      vendorName: vendor.companyName,
    });
  } catch (error) {
    console.error("POST /api/marketplace/vendors/[id]/message error:", error);
    return NextResponse.json(
      { error: "Unable to send direct message right now." },
      { status: 500 }
    );
  }
}
