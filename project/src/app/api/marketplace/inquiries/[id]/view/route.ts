import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth/session";
import {
  ensureMarketplaceReady,
  findActiveVendorForSession,
  VENDOR_COOKIE_NAME,
} from "@/lib/marketplace/store";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureMarketplaceReady();
    const { id } = await context.params;
    const inquiryId = Number(id);
    if (!Number.isInteger(inquiryId) || inquiryId <= 0) {
      return NextResponse.json({ error: "Invalid inquiry ID" }, { status: 400 });
    }

    const session = await getSession(req).catch(() => null);
    const cookieStore = await cookies();
    const vendorCookieRaw = cookieStore.get(VENDOR_COOKIE_NAME)?.value;
    const vendorCookieId = vendorCookieRaw ? Number(vendorCookieRaw) : null;

    const currentVendor = await findActiveVendorForSession({
      sessionOrgId: session?.organizationId ?? null,
      sessionUserId: session?.userId ?? null,
      sessionEmail: session?.email ?? null,
      vendorCookieId:
        vendorCookieId && Number.isInteger(vendorCookieId) ? vendorCookieId : null,
    });

    const inquiry = await prisma.marketplaceInquiry.findUnique({
      where: { id: inquiryId },
      select: {
        id: true,
        viewCount: true,
        viewedVendorIds: true,
        _count: { select: { quotes: true } },
      },
    });

    if (!inquiry) {
      return NextResponse.json({ error: "Inquiry not found" }, { status: 404 });
    }

    const existingIds = Array.isArray(inquiry.viewedVendorIds)
      ? inquiry.viewedVendorIds.map((v) => Number(v)).filter((v) => Number.isInteger(v) && v > 0)
      : [];

    if (!currentVendor) {
      return NextResponse.json({
        success: true,
        viewCount: Math.max(inquiry.viewCount ?? 0, inquiry._count.quotes),
      });
    }

    if (!existingIds.includes(currentVendor.id)) {
      const updatedIds = [...existingIds, currentVendor.id];
      const nextCount = Math.max((inquiry.viewCount ?? 0) + 1, updatedIds.length, inquiry._count.quotes);
      await prisma.marketplaceInquiry.update({
        where: { id: inquiryId },
        data: {
          viewedVendorIds: updatedIds,
          viewCount: nextCount,
        },
      });
      return NextResponse.json({ success: true, viewCount: nextCount });
    }

    return NextResponse.json({
      success: true,
      viewCount: Math.max(inquiry.viewCount ?? 0, existingIds.length, inquiry._count.quotes),
    });
  } catch (error) {
    console.error("POST /api/marketplace/inquiries/[id]/view error:", error);
    return NextResponse.json({ error: "Failed to record view" }, { status: 500 });
  }
}
