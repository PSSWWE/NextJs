import { NextRequest, NextResponse } from "next/server";
import { Country } from "country-state-city";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth/requireApiSession";
import {
  isPrivateIpAddress,
  lookupIpGeo,
  normalizeIpAddress,
  type IpGeoResult,
} from "@/lib/geo/ipLookup";

const LOGIN_ACTIONS = ["login.success", "login.failure"];

function resolveGeoDetails(
  metadata: unknown,
  ipAddress: string | null
): {
  location: string;
  countryCode: string | null;
  countryName: string | null;
  macAddress: string | null;
} {
  const meta =
    metadata && typeof metadata === "object" && !Array.isArray(metadata)
      ? (metadata as Record<string, unknown>)
      : null;

  const rawCode = typeof meta?.countryCode === "string" ? meta.countryCode.trim().toUpperCase() : "";
  const countryCode = rawCode || null;
  const rawCountryName = typeof meta?.countryName === "string" ? meta.countryName.trim() : "";
  const countryName =
    rawCountryName ||
    (countryCode ? Country.getCountryByCode(countryCode)?.name || countryCode : null);

  const rawMac = typeof meta?.macAddress === "string" ? meta.macAddress.trim() : "";
  const macAddress = rawMac || null;

  const rawLoc = typeof meta?.location === "string" ? meta.location.trim() : "";
  const cleanIp = normalizeIpAddress(ipAddress);
  let location = rawLoc;
  if (!location) {
    if (countryName) {
      location = countryName;
    } else if (cleanIp && isPrivateIpAddress(cleanIp)) {
      location = "Local / Private Network";
    } else {
      location = cleanIp ? "Detected via IP" : "Unknown Location";
    }
  }

  return { location, countryCode, countryName, macAddress };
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

    const total = await prisma.auditLog.count({ where });

    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const page = Math.min(requestedPage, totalPages);

    const logs = await prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });

    const resolvedRows = logs.map((row) => ({
      row,
      geo: resolveGeoDetails(row.metadata, row.ipAddress),
      cleanIp: normalizeIpAddress(row.ipAddress),
    }));

    const ipsToLookup = Array.from(
      new Set(
        resolvedRows
          .filter(
            ({ geo, cleanIp }) =>
              Boolean(cleanIp) &&
              !isPrivateIpAddress(cleanIp!) &&
              (!geo.countryCode || geo.location === "Detected via IP" || geo.location === "Unknown Location")
          )
          .map(({ cleanIp }) => cleanIp!)
      )
    );

    const ipGeoMap = new Map<string, IpGeoResult>();
    if (ipsToLookup.length > 0) {
      const results = await Promise.all(
        ipsToLookup.map(async (ip) => [ip, await lookupIpGeo(ip)] as const)
      );
      for (const [ip, result] of results) {
        if (result) ipGeoMap.set(ip, result);
      }
    }

    return NextResponse.json({
      success: true,
      canViewOrg,
      total,
      page,
      pageSize,
      totalPages,
      logs: resolvedRows.map(({ row, geo, cleanIp }) => {
        const ipGeo = cleanIp ? ipGeoMap.get(cleanIp) : undefined;
        const countryCode = geo.countryCode || ipGeo?.countryCode || null;
        const countryName = geo.countryName || ipGeo?.countryName || null;
        const location =
          geo.location !== "Detected via IP" && geo.location !== "Unknown Location"
            ? geo.location
            : ipGeo?.location || geo.location;

        return {
          id: String(row.id),
          action: row.action,
          actorEmail: row.actorEmail,
          ipAddress: row.ipAddress,
          userAgent: row.userAgent,
          location,
          countryCode,
          countryName,
          macAddress: geo.macAddress,
          createdAt: row.createdAt.toISOString(),
        };
      }),
    });
  } catch (error) {
    console.error("GET /api/account/activity error:", error);
    return NextResponse.json(
      { error: "Unable to load login activity." },
      { status: 500 }
    );
  }
}
