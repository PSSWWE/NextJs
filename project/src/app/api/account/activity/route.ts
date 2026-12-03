import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth/requireApiSession";

/**
 * GET /api/account/activity
 * Returns recent audit/activity logs for the current user (or org if owner/admin & ?scope=org).
 */
export async function GET(req: NextRequest) {
  const auth = await requireApiSession(req);
  if (auth.error) return auth.error;
  const session = auth.session;

  try {
    const scope = req.nextUrl.searchParams.get("scope") || "me";
    const canViewOrg =
      session.orgRole === "OWNER" || session.platformRole === "SUPER_ADMIN";

    const where =
      scope === "org" && canViewOrg && session.organizationId
        ? { organizationId: session.organizationId }
        : { actorUserId: session.userId };

    const logs = await prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 60,
    });

    return NextResponse.json({
      success: true,
      canViewOrg,
      logs: logs.map((row) => ({
        id: String(row.id),
        action: row.action,
        entityType: row.entityType,
        entityId: row.entityId,
        actorEmail: row.actorEmail,
        ipAddress: row.ipAddress,
        userAgent: row.userAgent,
        metadata: row.metadata,
        createdAt: row.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    console.error("GET /api/account/activity error:", error);
    return NextResponse.json(
      { error: "Unable to load account activity." },
      { status: 500 }
    );
  }
}
