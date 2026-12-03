import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth/requireApiSession";

const LOGIN_ACTIONS = ["login.success", "login.failure"];

function resolveLocationLabel(
  metadata: unknown,
  ipAddress: string | null
): string {
  if (metadata && typeof metadata === "object" && !Array.isArray(metadata)) {
    const loc = (metadata as Record<string, unknown>).location;
    if (typeof loc === "string" && loc.trim()) return loc.trim();
  }
  if (
    ipAddress &&
    (ipAddress === "127.0.0.1" ||
      ipAddress === "::1" ||
      ipAddress.startsWith("192.168.") ||
      ipAddress.startsWith("10."))
  ) {
    return "Local / Private Network";
  }
  return ipAddress ? "Detected via IP" : "Unknown Location";
}

/**
 * GET /api/account/activity
 * Returns paginated login activity (login.success / login.failure) with location,
 * device/userAgent, and lastLogin summary for the current user or org.
 */
export async function GET(req: NextRequest) {
  const auth = await requireApiSession(req);
  if (auth.error) return auth.error;
  const session = auth.session;

  try {
    const searchParams = req.nextUrl.searchParams;
    const scope = searchParams.get("scope") || "me";
    const statusFilter = searchParams.get("status") || "all";
    const q = (searchParams.get("q") || "").trim();
    const rawPage = Number(searchParams.get("page") || "1");
    const rawPageSize = Number(searchParams.get("pageSize") || "10");

    const pageSize = [10, 20, 50, 100].includes(rawPageSize) ? rawPageSize : 10;
    const requestedPage = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;

    const canViewOrg =
      session.orgRole === "OWNER" || session.platformRole === "SUPER_ADMIN";

    const actionFilter =
      statusFilter === "success"
        ? "login.success"
        : statusFilter === "failure"
          ? "login.failure"
          : { in: LOGIN_ACTIONS };

    const scopeWhere =
      scope === "org" && canViewOrg && session.organizationId
        ? { organizationId: session.organizationId }
        : {
            OR: [
              { actorUserId: session.userId },
              ...(session.email ? [{ actorEmail: session.email }] : []),
            ],
          };

    const searchWhere = q
      ? {
          OR: [
            { actorEmail: { contains: q } },
            { ipAddress: { contains: q } },
            { userAgent: { contains: q } },
          ],
        }
      : {};

    const where = {
      AND: [{ action: actionFilter }, scopeWhere, searchWhere],
    };

    const [total, lastLoginRow] = await Promise.all([
      prisma.auditLog.count({ where }),
      prisma.auditLog.findFirst({
        where: { AND: [{ action: "login.success" }, scopeWhere] },
        orderBy: { createdAt: "desc" },
        select: {
          createdAt: true,
          ipAddress: true,
          userAgent: true,
          actorEmail: true,
          metadata: true,
        },
      }),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const page = Math.min(requestedPage, totalPages);

    const logs = await prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });

    return NextResponse.json({
      success: true,
      canViewOrg,
      total,
      page,
      pageSize,
      totalPages,
      lastLogin: lastLoginRow
        ? {
            createdAt: lastLoginRow.createdAt.toISOString(),
            ipAddress: lastLoginRow.ipAddress,
            userAgent: lastLoginRow.userAgent,
            actorEmail: lastLoginRow.actorEmail,
            location: resolveLocationLabel(
              lastLoginRow.metadata,
              lastLoginRow.ipAddress
            ),
          }
        : null,
      logs: logs.map((row) => ({
        id: String(row.id),
        action: row.action,
        actorEmail: row.actorEmail,
        ipAddress: row.ipAddress,
        userAgent: row.userAgent,
        location: resolveLocationLabel(row.metadata, row.ipAddress),
        createdAt: row.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    console.error("GET /api/account/activity error:", error);
    return NextResponse.json(
      { error: "Unable to load login activity." },
      { status: 500 }
    );
  }
}
