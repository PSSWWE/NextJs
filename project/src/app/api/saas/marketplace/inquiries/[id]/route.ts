import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/auth/requireSuperAdmin";
import { ensureMarketplaceReady } from "@/lib/marketplace/store";

const adminUpdateInquirySchema = z.object({
  customerType: z.enum(["B2B", "B2C"]).optional(),
  customerName: z.string().trim().min(2).max(80).optional(),
  companyName: z.string().trim().max(100).nullable().optional(),
  customerEmail: z.string().trim().email().max(120).optional(),
  customerPhone: z.string().trim().max(40).nullable().optional(),
  serviceMode: z
    .enum([
      "COURIER_PARCEL",
      "AIR_FREIGHT",
      "SEA_FCL",
      "SEA_LCL",
      "ROAD_FREIGHT",
      "RAIL_FREIGHT",
    ])
    .optional(),
  cargoType: z.string().trim().min(2).max(80).optional(),
  originCountry: z.string().trim().min(2).max(60).optional(),
  originCity: z.string().trim().min(2).max(60).optional(),
  destinationCountry: z.string().trim().min(2).max(60).optional(),
  destinationCity: z.string().trim().min(2).max(60).optional(),
  weightKg: z.coerce.number().positive().max(500000).optional(),
  volumeCbm: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? null : Number(v)),
    z.number().nonnegative().max(10000).nullable().optional()
  ),
  pieces: z.coerce.number().int().min(1).max(100000).optional(),
  incoterm: z.enum(["DDP", "DAP", "CIF", "FOB", "EXW"]).optional(),
  budgetMax: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? null : Number(v)),
    z.number().positive().max(10000000).nullable().optional()
  ),
  currency: z.enum(["USD", "PKR", "EUR", "GBP", "AED"]).optional(),
  notes: z.string().trim().min(5).max(1200).optional(),
  status: z
    .enum(["PENDING_VERIFICATION", "OPEN", "QUOTED", "AWARDED", "CLOSED"])
    .optional(),
  emailVerified: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireSuperAdmin(req);
  if (auth.error) return auth.error;

  try {
    await ensureMarketplaceReady();
    const { id } = await context.params;
    const inquiryId = Number(id);
    if (!Number.isInteger(inquiryId) || inquiryId <= 0) {
      return NextResponse.json({ error: "Invalid inquiry ID." }, { status: 400 });
    }

    const body = await req.json();
    const parsed = adminUpdateInquirySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid inquiry update." },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const updated = await prisma.marketplaceInquiry.update({
      where: { id: inquiryId },
      data: {
        ...(input.customerType !== undefined && { customerType: input.customerType }),
        ...(input.customerName !== undefined && { customerName: input.customerName }),
        ...(input.companyName !== undefined && { companyName: input.companyName || null }),
        ...(input.customerEmail !== undefined && { customerEmail: input.customerEmail }),
        ...(input.customerPhone !== undefined && { customerPhone: input.customerPhone || null }),
        ...(input.serviceMode !== undefined && { serviceMode: input.serviceMode }),
        ...(input.cargoType !== undefined && { cargoType: input.cargoType }),
        ...(input.originCountry !== undefined && { originCountry: input.originCountry }),
        ...(input.originCity !== undefined && { originCity: input.originCity }),
        ...(input.destinationCountry !== undefined && { destinationCountry: input.destinationCountry }),
        ...(input.destinationCity !== undefined && { destinationCity: input.destinationCity }),
        ...(input.weightKg !== undefined && { weightKg: input.weightKg }),
        ...(input.volumeCbm !== undefined && { volumeCbm: input.volumeCbm }),
        ...(input.pieces !== undefined && { pieces: input.pieces }),
        ...(input.incoterm !== undefined && { incoterm: input.incoterm }),
        ...(input.budgetMax !== undefined && { budgetMax: input.budgetMax }),
        ...(input.currency !== undefined && { currency: input.currency }),
        ...(input.notes !== undefined && { notes: input.notes }),
        ...(input.status !== undefined && { status: input.status }),
        ...(input.emailVerified !== undefined && {
          emailVerified: input.emailVerified,
          ...(input.emailVerified
            ? {
                emailVerificationCode: null,
                emailVerificationToken: null,
                emailVerificationExpires: null,
              }
            : {}),
        }),
      },
    });

    return NextResponse.json({ success: true, inquiry: updated });
  } catch (error) {
    console.error("PATCH /api/saas/marketplace/inquiries/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to update inquiry." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireSuperAdmin(req);
  if (auth.error) return auth.error;

  try {
    await ensureMarketplaceReady();
    const { id } = await context.params;
    const inquiryId = Number(id);
    if (!Number.isInteger(inquiryId) || inquiryId <= 0) {
      return NextResponse.json({ error: "Invalid inquiry ID." }, { status: 400 });
    }

    await prisma.marketplaceInquiry.delete({
      where: { id: inquiryId },
    });

    return NextResponse.json({ success: true, deletedId: inquiryId });
  } catch (error) {
    console.error("DELETE /api/saas/marketplace/inquiries/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to delete inquiry." },
      { status: 500 }
    );
  }
}
