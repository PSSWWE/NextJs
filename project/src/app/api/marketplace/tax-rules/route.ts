import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/auth/requireSuperAdmin";
import { ensureMarketplaceReady } from "@/lib/marketplace/store";

export async function GET() {
  try {
    await ensureMarketplaceReady();
    const rules = await prisma.marketplaceTaxRule.findMany({
      orderBy: { countryCode: "asc" },
    });
    return NextResponse.json({ success: true, rules });
  } catch (error) {
    console.error("GET /api/marketplace/tax-rules error:", error);
    return NextResponse.json(
      { error: "Unable to load tax and invoice rules." },
      { status: 500 }
    );
  }
}

const upsertTaxSchema = z.object({
  countryCode: z.string().trim().min(2).max(12),
  countryName: z.string().trim().min(2).max(80),
  taxLabel: z.string().trim().min(2).max(60),
  taxRatePct: z.coerce.number().min(0).max(50),
  b2bReverseCharge: z.boolean(),
  requireBusinessTaxId: z.boolean(),
  invoicePrefix: z.string().trim().min(2).max(20),
  defaultCurrency: z.string().trim().min(3).max(6),
});

export async function PATCH(req: NextRequest) {
  const auth = await requireSuperAdmin(req);
  if (auth.error) return auth.error;

  try {
    await ensureMarketplaceReady();
    const body = await req.json();
    const parsed = upsertTaxSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid tax rule." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const code = d.countryCode.toUpperCase();
    const rule = await prisma.marketplaceTaxRule.upsert({
      where: { countryCode: code },
      update: {
        countryName: d.countryName,
        taxLabel: d.taxLabel,
        taxRatePct: d.taxRatePct,
        b2bReverseCharge: d.b2bReverseCharge,
        requireBusinessTaxId: d.requireBusinessTaxId,
        invoicePrefix: d.invoicePrefix.toUpperCase(),
        defaultCurrency: d.defaultCurrency.toUpperCase(),
      },
      create: {
        countryCode: code,
        countryName: d.countryName,
        taxLabel: d.taxLabel,
        taxRatePct: d.taxRatePct,
        b2bReverseCharge: d.b2bReverseCharge,
        requireBusinessTaxId: d.requireBusinessTaxId,
        invoicePrefix: d.invoicePrefix.toUpperCase(),
        defaultCurrency: d.defaultCurrency.toUpperCase(),
      },
    });

    return NextResponse.json({ success: true, rule });
  } catch (error) {
    console.error("PATCH /api/marketplace/tax-rules error:", error);
    return NextResponse.json(
      { error: "Unable to save tax rule." },
      { status: 500 }
    );
  }
}
