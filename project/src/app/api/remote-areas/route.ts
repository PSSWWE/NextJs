import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { createHandler, ok } from "@/lib/api/handler";
import { orgWhere } from "@/lib/core/tenant";
import { EXCEL_MIME_TYPES, parseRemoteAreaFile } from "@/lib/rates/parser";
import {
  ensureRemoteAreaSurchargeColumns,
  normalizeRemoteAreaSurcharges,
  REMOTE_AREA_SELECT_BASE,
  REMOTE_AREA_SELECT_WITH_SURCHARGES,
} from "@/lib/remoteAreas/remoteAreaSchemaGuard";
import {
  buildRemoteAreaRangeSearchWhere,
  buildRemoteAreaSortSql,
  parsePostalRangeSearch,
} from "@/lib/remoteAreas/remoteAreaSearchSql";

export const maxDuration = 60;

const CREATE_CHUNK_SIZE = 2500;

function isLegacyBinaryXls(buffer: Buffer): boolean {
  return (
    buffer.length >= 4 &&
    buffer[0] === 0xd0 &&
    buffer[1] === 0xcf &&
    buffer[2] === 0x11 &&
    buffer[3] === 0xe0
  );
}

export const POST = createHandler({ errorMessage: "Failed to process file" }, async ({ req, session }) => {
  const formData = await req.formData();
  const file = formData.get("file") as File | null;
  const companyOverride = String(formData.get("companyOverride") || "").trim();
  const uploadMode =
    String(formData.get("mode") || "replace").toLowerCase() === "append"
      ? "append"
      : "replace";

  if (!file) {
    return ok({ success: false, message: "Missing file", error: "Missing file" }, 400);
  }

  const filename = file.name;
  const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(filename);
  const isExcel = EXCEL_MIME_TYPES.includes(file.type) || /\.(xlsx|xls)$/i.test(filename);
  const isCsv = file.type === "text/csv" || /\.csv$/i.test(filename);
  if (!isPdf && !isExcel && !isCsv) {
    const msg =
      "Invalid file type. Please upload an Excel (.xlsx), CSV (.csv), or DHL-style PDF file.";
    return ok({ success: false, message: msg, error: msg }, 400);
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (!isPdf && !isCsv && isLegacyBinaryXls(buffer)) {
    const msg =
      "Legacy binary .xls files are not supported. Please re-save the workbook as .xlsx or .csv and upload again.";
    return ok({ success: false, message: msg, error: msg }, 400);
  }

  let parsed: Awaited<ReturnType<typeof parseRemoteAreaFile>>;
  try {
    parsed = await parseRemoteAreaFile(buffer, filename, {
      isPdf,
      isCsv,
      companyOverride: companyOverride || undefined,
    });
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    console.error("[api/remote-areas] parse failed:", detail);
    const msg = `Could not read "${filename}". Please verify it is a valid .xlsx, .csv, or PDF file. (${detail})`;
    return ok({ success: false, message: msg, error: msg }, 400);
  }

  const company = companyOverride || parsed.company;
  const safeFilename = filename.slice(0, 191);
  const entries = parsed.entries.map((a) => ({
    ...a,
    company: (companyOverride || a.company).slice(0, 191),
    country: a.country.slice(0, 191),
    iataCode: a.iataCode.slice(0, 191),
    low: a.low.slice(0, 191),
    high: a.high.slice(0, 191),
    city: a.city ? a.city.slice(0, 191) : null,
    originSurcharge: a.originSurcharge ? a.originSurcharge.slice(0, 191) : null,
    destinationSurcharge: a.destinationSurcharge
      ? a.destinationSurcharge.slice(0, 191)
      : null,
    filename: safeFilename,
  }));

  if (entries.length === 0) {
    const msg =
      "No valid remote area data found in file. For PDFs, use a DHL-style list (country names with zip codes or city names). For UPS/FedEx files, ensure Origin Surcharge or Destination Surcharge is populated.";
    return ok({ success: false, message: msg, error: msg }, 400);
  }

  const hasSurchargeCols = await ensureRemoteAreaSurchargeColumns();
  const hasSurchargeData = entries.some(
    (e) => Boolean(e.originSurcharge) || Boolean(e.destinationSurcharge)
  );
  if (!hasSurchargeCols && hasSurchargeData) {
    const msg =
      "Database migration required: RemoteArea.originSurcharge and RemoteArea.destinationSurcharge columns are missing and could not be added automatically. Run `prisma migrate deploy` or grant ALTER privilege to the database user.";
    return ok({ success: false, message: msg, error: msg }, 500);
  }

  const uniqueCompanies = Array.from(new Set(entries.map((a) => a.company).filter(Boolean)));
  if (uniqueCompanies.length === 0) uniqueCompanies.push(company);

  if (uploadMode === "replace") {
    await prisma.remoteArea.deleteMany({
      where: orgWhere(session, { company: { in: uniqueCompanies } }),
    });
  }

  try {
    for (let i = 0; i < entries.length; i += CREATE_CHUNK_SIZE) {
      const slice = entries.slice(i, i + CREATE_CHUNK_SIZE);
      if (hasSurchargeCols) {
        await prisma.remoteArea.createMany({
          data: slice.map((a) => ({ ...a, organizationId: session.organizationId })),
          skipDuplicates: true,
        });
      } else {
        await prisma.remoteArea.createMany({
          data: slice.map(
            ({ originSurcharge: _o, destinationSurcharge: _d, ...base }) => {
              void _o;
              void _d;
              return { ...base, organizationId: session.organizationId };
            }
          ),
          skipDuplicates: true,
        });
      }
    }
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    console.error("[api/remote-areas] createMany failed:", detail);
    const msg = `Failed to save remote area rows to database: ${detail}`;
    return ok({ success: false, message: msg, error: msg }, 500);
  }

  const withOriginCount = parsed.diagnostics?.withOriginCount ?? entries.filter((e) => Boolean(e.originSurcharge)).length;
  const withDestinationCount = parsed.diagnostics?.withDestinationCount ?? entries.filter((e) => Boolean(e.destinationSurcharge)).length;
  const withSurchargeCount = parsed.diagnostics?.withSurchargeCount ?? entries.filter((e) => Boolean(e.originSurcharge || e.destinationSurcharge)).length;
  const withTieredCount = parsed.diagnostics?.withTieredCount ?? 0;
  const headerPreview = parsed.diagnostics?.headerPreview ?? [];

  const includesFedEx = uniqueCompanies.some((c) => c.toUpperCase().includes("FEDEX"));
  const includesUps = uniqueCompanies.some((c) => c.toUpperCase().includes("UPS"));
  const detectedLabel =
    headerPreview.length > 0 ? ` Detected headers: ${headerPreview.join(" | ")}.` : "";

  let warning: string | null = null;
  if ((includesFedEx || includesUps) && withSurchargeCount === 0) {
    warning = `No Origin/Destination surcharge or Parcel/Freight tier values were detected in "${filename}".${detectedLabel} Verify the workbook has Origin/Destination Surcharge columns (or Parcel/Freight tier sub-headers) before relying on tier markings.`;
  } else if (includesFedEx && withTieredCount === 0) {
    warning = `Uploaded ${entries.length} FedEx rows (${withSurchargeCount} with surcharges), but 0 rows contained Parcel/Freight tier columns.${detectedLabel}`;
  }

  return ok({
    success: true,
    message: `Successfully ${uploadMode === "append" ? "appended" : "uploaded"} ${entries.length} remote area entries for ${uniqueCompanies.join(", ")}.`,
    count: entries.length,
    companies: uniqueCompanies,
    mode: uploadMode,
    filename,
    withOriginCount,
    withDestinationCount,
    withSurchargeCount,
    withTieredCount,
    headerPreview,
    warning,
  });
});

export const GET = createHandler({ errorMessage: "Failed to fetch remote areas" }, async ({ session, searchParams }) => {
  const hasSurchargeCols = await ensureRemoteAreaSurchargeColumns();
  const company = (searchParams.get("company") || "").trim();
  const country = (searchParams.get("country") || "").trim();
  const entryType = (searchParams.get("entryType") || "all").trim();
  const search = (searchParams.get("search") || "").trim();
  const paginated =
    searchParams.get("paginated") === "true" ||
    searchParams.has("page") ||
    searchParams.has("limit");

  const rangeQuery = search ? parsePostalRangeSearch(search) : null;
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
      ? Prisma.sql`id, organizationId, company, country, iataCode, \`low\`, \`high\`, city, originSurcharge, destinationSurcharge, filename, uploadedAt`
      : Prisma.sql`id, organizationId, company, country, iataCode, \`low\`, \`high\`, city, filename, uploadedAt`;

    type RawRow = {
      id: number;
      organizationId: number;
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

    if (paginated) {
      const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
      const rawLimit = parseInt(searchParams.get("limit") || "25", 10) || 25;
      const limit = Math.min(200, Math.max(1, rawLimit));
      const skip = (page - 1) * limit;

      const requestedSort = searchParams.get("sortField") || "uploadedAt";
      const sortOrder: "asc" | "desc" = searchParams.get("sortOrder") === "asc" ? "asc" : "desc";
      const orderBySql = buildRemoteAreaSortSql(requestedSort, sortOrder, hasSurchargeCols);

      const [rows, countRows] = await Promise.all([
        prisma.$queryRaw<RawRow[]>(Prisma.sql`
          SELECT ${selectColsSql}
          FROM \`RemoteArea\`
          WHERE ${whereSql}
          ORDER BY ${orderBySql}
          LIMIT ${limit} OFFSET ${skip}
        `),
        prisma.$queryRaw<Array<{ cnt: bigint | number }>>(Prisma.sql`
          SELECT COUNT(*) AS cnt
          FROM \`RemoteArea\`
          WHERE ${whereSql}
        `),
      ]);
      const total = Number(countRows?.[0]?.cnt ?? 0);

      return ok({
        success: true,
        data: rows.map(normalizeRemoteAreaSurcharges),
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      });
    }

    const rows = await prisma.$queryRaw<RawRow[]>(Prisma.sql`
      SELECT ${selectColsSql}
      FROM \`RemoteArea\`
      WHERE ${whereSql}
      ORDER BY uploadedAt DESC
    `);
    return ok({ success: true, data: rows.map(normalizeRemoteAreaSurcharges) });
  }

  const where: any = orgWhere(session, {});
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

  const select = hasSurchargeCols
    ? REMOTE_AREA_SELECT_WITH_SURCHARGES
    : REMOTE_AREA_SELECT_BASE;

  if (paginated) {
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const rawLimit = parseInt(searchParams.get("limit") || "25", 10) || 25;
    const limit = Math.min(200, Math.max(1, rawLimit));
    const skip = (page - 1) * limit;

    const allowedSortFields = new Set([
      "company",
      "country",
      "iataCode",
      "low",
      "high",
      "city",
      ...(hasSurchargeCols ? ["originSurcharge", "destinationSurcharge"] : []),
      "uploadedAt",
    ]);
    const requestedSort = searchParams.get("sortField") || "uploadedAt";
    const sortField = allowedSortFields.has(requestedSort) ? requestedSort : "uploadedAt";
    const sortOrder = searchParams.get("sortOrder") === "asc" ? "asc" : "desc";

    const [rows, total] = await Promise.all([
      prisma.remoteArea.findMany({
        where,
        select,
        orderBy: { [sortField]: sortOrder },
        skip,
        take: limit,
      }),
      prisma.remoteArea.count({ where }),
    ]);

    return ok({
      success: true,
      data: rows.map(normalizeRemoteAreaSurcharges),
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  }

  const data = await prisma.remoteArea.findMany({
    where,
    select,
    orderBy: { uploadedAt: "desc" },
  });
  return ok({ success: true, data: data.map(normalizeRemoteAreaSurcharges) });
});

export const DELETE = createHandler({ errorMessage: "Failed to delete remote areas" }, async ({ session, searchParams }) => {
  const company = searchParams.get("company");
  await prisma.remoteArea.deleteMany({ where: orgWhere(session, company ? { company } : {}) });
  return ok({
    success: true,
    message: company
      ? `Remote area data for "${company}" has been deleted successfully.`
      : "All remote area data for your organization has been deleted successfully.",
  });
});
