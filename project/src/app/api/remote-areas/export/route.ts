import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth/requireApiSession";
import { orgWhere } from "@/lib/tenant/prismaScope";
import { escapeCsvCell } from "@/lib/remoteAreas/remoteAreaUtils";
import {
  ensureRemoteAreaSurchargeColumns,
  normalizeRemoteAreaSurcharges,
  REMOTE_AREA_EXPORT_SELECT_BASE,
  REMOTE_AREA_EXPORT_SELECT_WITH_SURCHARGES,
} from "@/lib/remoteAreas/remoteAreaSchemaGuard";
import {
  buildRemoteAreaRangeSearchWhere,
  parsePostalRangeSearch,
} from "@/lib/remoteAreas/remoteAreaSearchSql";

const MAX_EXPORT_ROWS = 50_000;

export async function GET(req: NextRequest) {
  try {
    const auth = await requireApiSession(req);
    if (auth.error) return auth.error;
    const session = auth.session;
    const hasSurchargeCols = await ensureRemoteAreaSurchargeColumns();

    const { searchParams } = new URL(req.url);
    const company = (searchParams.get("company") || "").trim();
    const country = (searchParams.get("country") || "").trim();
    const entryType = (searchParams.get("entryType") || "all").trim();
    const search = (searchParams.get("search") || "").trim();

    const rangeQuery = search ? parsePostalRangeSearch(search) : null;
    type ExportRawRow = {
      company: string;
      country: string;
      iataCode: string;
      low: string;
      high: string;
      city: string | null;
      originSurcharge?: string | null;
      destinationSurcharge?: string | null;
      filename: string | null;
      uploadedAt: Date;
    };

    let rawRows: ExportRawRow[];
    if (rangeQuery) {
      const whereSql = buildRemoteAreaRangeSearchWhere({
        organizationId: session.organizationId,
        company: company || undefined,
        country: country || undefined,
        entryType,
        search,
        hasSurchargeCols,
        rangeQuery,
      });
      const selectColsSql = hasSurchargeCols
        ? Prisma.sql`company, country, iataCode, \`low\`, \`high\`, city, originSurcharge, destinationSurcharge, filename, uploadedAt`
        : Prisma.sql`company, country, iataCode, \`low\`, \`high\`, city, filename, uploadedAt`;

      rawRows = await prisma.$queryRaw<ExportRawRow[]>(Prisma.sql`
        SELECT ${selectColsSql}
        FROM \`RemoteArea\`
        WHERE ${whereSql}
        ORDER BY company ASC, country ASC, \`low\` ASC
        LIMIT ${MAX_EXPORT_ROWS}
      `);
    } else {
      const where: any = { ...orgWhere(session) };
      const andClauses: any[] = [];

      if (company) where.company = company;
      if (country) where.country = country;
      if (entryType === "city") {
        andClauses.push({ city: { not: null } }, { city: { not: "" } });
      } else if (entryType === "postal") {
        andClauses.push({ OR: [{ city: null }, { city: "" }] });
      }
      if (search) {
        andClauses.push({
          OR: [
            { company: { contains: search } },
            { country: { contains: search } },
            { iataCode: { contains: search } },
            { city: { contains: search } },
            { low: { contains: search } },
            { high: { contains: search } },
            ...(hasSurchargeCols
              ? [
                  { originSurcharge: { contains: search } },
                  { destinationSurcharge: { contains: search } },
                ]
              : []),
          ],
        });
      }
      if (andClauses.length > 0) where.AND = andClauses;

      rawRows = await prisma.remoteArea.findMany({
        where,
        select: hasSurchargeCols
          ? REMOTE_AREA_EXPORT_SELECT_WITH_SURCHARGES
          : REMOTE_AREA_EXPORT_SELECT_BASE,
        orderBy: [{ company: "asc" }, { country: "asc" }, { low: "asc" }],
        take: MAX_EXPORT_ROWS,
      });
    }
    const rows = rawRows.map(normalizeRemoteAreaSurcharges);

    const header = [
      "Company",
      "Country",
      "IATA Code",
      "Low",
      "High",
      "City",
      "Origin Surcharge",
      "Destination Surcharge",
      "Source File",
      "Uploaded At",
    ];
    const csvLines = [
      header.map(escapeCsvCell).join(","),
      ...rows.map((r) =>
        [
          r.company,
          r.country,
          r.iataCode,
          r.low,
          r.high,
          r.city || "",
          r.originSurcharge || "",
          r.destinationSurcharge || "",
          r.filename || "",
          r.uploadedAt ? new Date(r.uploadedAt).toISOString() : "",
        ]
          .map(escapeCsvCell)
          .join(",")
      ),
    ];

    const safeTag = company
      ? company.replace(/[^a-z0-9]+/gi, "_").toLowerCase()
      : "all_carriers";

    return new NextResponse(csvLines.join("\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="remote_areas_${safeTag}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Error exporting remote areas:", error);
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : "Failed to export CSV",
      },
      { status: 500 }
    );
  }
}
