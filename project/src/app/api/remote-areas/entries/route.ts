import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth/requireApiSession";
import { validateRemoteAreaInput } from "@/lib/remoteAreas/remoteAreaUtils";
import {
  ensureRemoteAreaSurchargeColumns,
  normalizeRemoteAreaSurcharges,
} from "@/lib/remoteAreas/remoteAreaSchemaGuard";

export async function POST(req: NextRequest) {
  try {
    const auth = await requireApiSession(req);
    if (auth.error) return auth.error;
    const session = auth.session;

    const body = await req.json();
    const checked = validateRemoteAreaInput(body);
    if (!checked.valid || !checked.normalized) {
      return NextResponse.json(
        { success: false, message: checked.error || "Invalid remote area rule." },
        { status: 400 }
      );
    }

    const hasSurchargeCols = await ensureRemoteAreaSurchargeColumns();
    if (
      !hasSurchargeCols &&
      (checked.normalized.originSurcharge || checked.normalized.destinationSurcharge)
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Database migration required: RemoteArea surcharge columns are missing and could not be added automatically. Run `prisma migrate deploy` to save Origin/Destination Surcharge values.",
        },
        { status: 500 }
      );
    }

    const baseData = {
      organizationId: session.organizationId,
      company: checked.normalized.company,
      country: checked.normalized.country,
      iataCode: checked.normalized.iataCode,
      low: checked.normalized.low,
      high: checked.normalized.high,
      city: checked.normalized.city,
      filename: "Manual Entry",
    };

    const created = await prisma.remoteArea.create({
      data: hasSurchargeCols
        ? {
            ...baseData,
            originSurcharge: checked.normalized.originSurcharge,
            destinationSurcharge: checked.normalized.destinationSurcharge,
          }
        : baseData,
      select: hasSurchargeCols
        ? undefined
        : {
            id: true,
            organizationId: true,
            company: true,
            country: true,
            iataCode: true,
            low: true,
            high: true,
            city: true,
            filename: true,
            uploadedAt: true,
          },
    });

    return NextResponse.json({
      success: true,
      message: "Remote area rule added successfully.",
      entry: normalizeRemoteAreaSurcharges(created),
    });
  } catch (error) {
    console.error("Error creating remote area rule:", error);
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : "Failed to create rule",
      },
      { status: 500 }
    );
  }
}
