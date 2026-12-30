import { Prisma } from "@prisma/client";

export interface PostalRangeQuery {
  kind: "numeric" | "alphanumeric";
  qNum?: number;
  qCompact: string;
}

/**
 * Detects whether a Catalog/Export search term should also match postal codes
 * falling inside a `[low, high]` range (e.g. `97844` inside `97843–97846`,
 * or `A0A 1M5` inside `A0A1A0–A0A2Z9`).
 */
export function parsePostalRangeSearch(rawSearch: string): PostalRangeQuery | null {
  const trimmed = rawSearch.trim();
  if (!trimmed) return null;

  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    const qNum = Number(trimmed);
    if (!Number.isFinite(qNum)) return null;
    return {
      kind: "numeric",
      qNum,
      qCompact: trimmed.toUpperCase(),
    };
  }

  const compact = trimmed.replace(/\s+/g, "").toUpperCase();
  if (compact.length >= 3 && compact.length <= 12 && /^[A-Z0-9]+$/.test(compact) && /\d/.test(compact)) {
    return {
      kind: "alphanumeric",
      qCompact: compact,
    };
  }

  return null;
}

export interface RemoteAreaSqlFilterInput {
  organizationId: number;
  company?: string;
  country?: string;
  entryType?: string;
  search: string;
  hasSurchargeCols: boolean;
  rangeQuery: PostalRangeQuery;
}

/**
 * Builds a strictly parameterized MySQL `WHERE` clause matching text fields
 * OR postal codes contained within `[low, high]` ranges.
 */
export function buildRemoteAreaRangeSearchWhere(
  input: RemoteAreaSqlFilterInput
): Prisma.Sql {
  const { organizationId, company, country, entryType, search, hasSurchargeCols, rangeQuery } =
    input;
  const conditions: Prisma.Sql[] = [Prisma.sql`organizationId = ${organizationId}`];

  if (company) conditions.push(Prisma.sql`company = ${company}`);
  if (country) conditions.push(Prisma.sql`country = ${country}`);

  if (entryType === "city") {
    conditions.push(Prisma.sql`city IS NOT NULL AND city <> ''`);
  } else if (entryType === "postal") {
    conditions.push(Prisma.sql`(city IS NULL OR city = '')`);
  }

  const like = `%${search}%`;
  const textOrParts: Prisma.Sql[] = [
    Prisma.sql`company LIKE ${like}`,
    Prisma.sql`country LIKE ${like}`,
    Prisma.sql`iataCode LIKE ${like}`,
    Prisma.sql`city LIKE ${like}`,
    Prisma.sql`\`low\` LIKE ${like}`,
    Prisma.sql`\`high\` LIKE ${like}`,
  ];
  if (hasSurchargeCols) {
    textOrParts.push(
      Prisma.sql`originSurcharge LIKE ${like}`,
      Prisma.sql`destinationSurcharge LIKE ${like}`
    );
  }

  if (rangeQuery.kind === "numeric" && rangeQuery.qNum !== undefined) {
    const qNum = rangeQuery.qNum;
    textOrParts.push(Prisma.sql`(
      NOT (\`low\` = '0' AND \`high\` = '0')
      AND \`low\` REGEXP '^[0-9]+(\\\\.[0-9]+)?$'
      AND \`high\` REGEXP '^[0-9]+(\\\\.[0-9]+)?$'
      AND LEAST(CAST(\`low\` AS DECIMAL(20,4)), CAST(\`high\` AS DECIMAL(20,4))) <= ${qNum}
      AND GREATEST(CAST(\`low\` AS DECIMAL(20,4)), CAST(\`high\` AS DECIMAL(20,4))) >= ${qNum}
    )`);
  } else if (rangeQuery.kind === "alphanumeric") {
    const compact = rangeQuery.qCompact;
    const compactLen = compact.length;
    textOrParts.push(Prisma.sql`(
      NOT (\`low\` = '0' AND \`high\` = '0')
      AND CHAR_LENGTH(REPLACE(UPPER(\`low\`), ' ', '')) = ${compactLen}
      AND CHAR_LENGTH(REPLACE(UPPER(\`high\`), ' ', '')) = ${compactLen}
      AND LEAST(REPLACE(UPPER(\`low\`), ' ', ''), REPLACE(UPPER(\`high\`), ' ', '')) <= ${compact}
      AND GREATEST(REPLACE(UPPER(\`low\`), ' ', ''), REPLACE(UPPER(\`high\`), ' ', '')) >= ${compact}
    )`);
  }

  conditions.push(Prisma.sql`(${Prisma.join(textOrParts, " OR ")})`);
  return Prisma.join(conditions, " AND ");
}

export function buildRemoteAreaSortSql(
  sortField: string,
  sortOrder: "asc" | "desc",
  hasSurchargeCols: boolean
): Prisma.Sql {
  const dir = sortOrder === "asc" ? Prisma.raw("ASC") : Prisma.raw("DESC");
  switch (sortField) {
    case "company":
      return Prisma.sql`company ${dir}`;
    case "country":
      return Prisma.sql`country ${dir}`;
    case "iataCode":
      return Prisma.sql`iataCode ${dir}`;
    case "low":
      return Prisma.sql`\`low\` ${dir}`;
    case "high":
      return Prisma.sql`\`high\` ${dir}`;
    case "city":
      return Prisma.sql`city ${dir}`;
    case "originSurcharge":
      return hasSurchargeCols
        ? Prisma.sql`originSurcharge ${dir}`
        : Prisma.sql`uploadedAt ${dir}`;
    case "destinationSurcharge":
      return hasSurchargeCols
        ? Prisma.sql`destinationSurcharge ${dir}`
        : Prisma.sql`uploadedAt ${dir}`;
    case "uploadedAt":
    default:
      return Prisma.sql`uploadedAt ${dir}`;
  }
}
