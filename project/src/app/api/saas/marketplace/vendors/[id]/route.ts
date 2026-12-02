import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/auth/requireSuperAdmin";
import { ensureMarketplaceReady } from "@/lib/marketplace/store";

const adminUpdateVendorSchema = z.object({
  verified: z.boolean().optional(),
  emailVerified: z.boolean().optional(),
  isActive: z.boolean().optional(),
  companyName: z.string().trim().min(2).max(100).optional(),
  contactEmail: z.string().trim().email().max(120).optional(),
  contactPhone: z.string().trim().max(40).nullable().optional(),
  description: z.string().trim().min(10).max(800).optional(),
  completedShipments: z.coerce.number().int().min(0).max(10000000).optional(),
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
    const vendorId = Number(id);
    if (!Number.isInteger(vendorId) || vendorId <= 0) {
      return NextResponse.json({ error: "Invalid vendor ID." }, { status: 400 });
    }

    const body = await req.json();
    const parsed = adminUpdateVendorSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid vendor update." },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const updated = await prisma.marketplaceVendor.update({
      where: { id: vendorId },
      data: {
        ...(input.verified !== undefined && { verified: input.verified }),
        ...(input.isActive !== undefined && { isActive: input.isActive }),
        ...(input.companyName !== undefined && { companyName: input.companyName }),
        ...(input.contactEmail !== undefined && { contactEmail: input.contactEmail }),
        ...(input.contactPhone !== undefined && { contactPhone: input.contactPhone || null }),
        ...(input.description !== undefined && { description: input.description }),
        ...(input.completedShipments !== undefined && {
          completedShipments: input.completedShipments,
        }),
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

    return NextResponse.json({ success: true, vendor: updated });
  } catch (error) {
    console.error("PATCH /api/saas/marketplace/vendors/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to update vendor." },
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
    const vendorId = Number(id);
    if (!Number.isInteger(vendorId) || vendorId <= 0) {
      return NextResponse.json({ error: "Invalid vendor ID." }, { status: 400 });
    }

    await prisma.marketplaceVendor.delete({
      where: { id: vendorId },
    });

    return NextResponse.json({ success: true, deletedId: vendorId });
  } catch (error) {
    console.error("DELETE /api/saas/marketplace/vendors/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to delete vendor." },
      { status: 500 }
    );
  }
}
