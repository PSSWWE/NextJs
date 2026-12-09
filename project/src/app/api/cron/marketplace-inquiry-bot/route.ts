import { NextRequest, NextResponse } from "next/server";
import { requireCronSecret } from "@/lib/auth/cronAuth";
import { ensureMarketplaceReady } from "@/lib/marketplace/store";
import { runMarketplaceInquiryBot } from "@/lib/marketplace/bot";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const denied = requireCronSecret(request);
    if (denied) return denied;

    await ensureMarketplaceReady();
    const result = await runMarketplaceInquiryBot();

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error("GET /api/cron/marketplace-inquiry-bot error:", error);
    return NextResponse.json(
      { success: false, error: "Marketplace inquiry bot failed." },
      { status: 500 }
    );
  }
}
