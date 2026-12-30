import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import Country from "country-state-city/lib/country";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/core/auth";
import {
  getCarrierLogo,
  getCountrySearchAliases,
  isCityMatch,
  isPostalMatch,
  normalizePostal,
  pickPreferredSampleMatch,
  summarizeCarrierSurcharges,
} from "@/lib/remoteAreas/remoteAreaUtils";
import {
  ensureRemoteAreaSurchargeColumns,
  normalizeRemoteAreaSurcharges,
  REMOTE_AREA_CHECK_SELECT_BASE,
  REMOTE_AREA_CHECK_SELECT_WITH_SURCHARGES,
} from "@/lib/remoteAreas/remoteAreaSchemaGuard";

const CORE_CARRIERS = [
  { key: "DHL", name: "DHL Express", logo: "/logo/DHL.png" },
  { key: "FEDEX", name: "FedEx", logo: "/logo/FedEx.png" },
  { key: "UPS", name: "UPS", logo: "/logo/UPS.png" },
];

type CandidateRow = {
  id: number;
  company: string;
  country: string;
  iataCode: string;
  low: string;
  high: string;
  city: string | null;
  originSurcharge: string | null;
  destinationSurcharge: string | null;
  filename: string | null;
};

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const session = await getSession(req);
    let organizationId: number;

    if (session) {
      organizationId = session.organizationId;
    } else if (searchParams.get("public") === "1") {
      const [globalRow, remoteAreaRow] = await Promise.all([
        prisma.appSetting.findUnique({ where: { key: "public_tools_disabled" } }),
        prisma.appSetting.findUnique({ where: { key: "public_remote_area_enabled" } }),
      ]);
      const disabled = globalRow?.value == null ? true : globalRow.value !== "false";
      const remoteAreaEnabled =
        remoteAreaRow?.value == null ? !disabled : remoteAreaRow.value === "true";

      if (disabled || !remoteAreaEnabled) {
        return NextResponse.json(
          { success: false, message: "Unauthorized" },
          { status: 401 }
        );
      }

      const primaryOrg =
        (await prisma.organization.findUnique({ where: { id: 1 }, select: { id: true } })) ??
        (await prisma.organization.findFirst({ orderBy: { id: "asc" }, select: { id: true } }));

      if (!primaryOrg) {
        return NextResponse.json(
          { success: false, message: "Organization not found" },
          { status: 404 }
        );
      }
      organizationId = primaryOrg.id;
    } else {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const countryParam = (searchParams.get("country") || "").trim();
    const cityParam = (searchParams.get("city") || "").trim();
    const postalParam = (searchParams.get("postalCode") || "").trim();
    const includeCount = searchParams.get("includeCount") !== "0";

    if (!countryParam) {
      return NextResponse.json(
        { success: false, message: "Country is required" },
        { status: 400 }
      );
    }
    if (!cityParam && !postalParam) {
      return NextResponse.json(
        { success: false, message: "Enter a city or postal code to verify" },
        { status: 400 }
      );
    }

    const countryObj = Country.getAllCountries().find(
      (c) =>
        c.isoCode.toLowerCase() === countryParam.toLowerCase() ||
        c.name.toLowerCase() === countryParam.toLowerCase()
    );
    const countryCode = countryObj?.isoCode || countryParam;
    const countryName = countryObj?.name || countryParam;
    const aliases = getCountrySearchAliases(countryCode, countryName);

    const countryWhere = {
      organizationId,
      OR: [
        { country: { in: aliases } },
        { country: { contains: countryName } },
        { iataCode: { in: aliases } },
      ],
    };

    const isPureNumericPostal =
      Boolean(postalParam) && /^\d+(\.\d+)?$/.test(postalParam.trim());
    const hasSurchargeCols = await ensureRemoteAreaSurchargeColumns();

    let candidateRows: CandidateRow[];
    let scannedRows: number;

    if (isPureNumericPostal) {
      const qTrim = normalizePostal(postalParam);
      const qCompact = qTrim.replace(/\s+/g, "");
      const qNum = Number(qTrim);
      const likeName = `%${countryName}%`;
      const postalCond =
        qCompact.length >= 3
          ? Prisma.sql`(REPLACE(UPPER(\`low\`), ' ', '') LIKE ${`%${qCompact}%`} OR REPLACE(UPPER(\`high\`), ' ', '') LIKE ${`%${qCompact}%`})`
          : Prisma.sql`(REPLACE(UPPER(TRIM(\`low\`)), ' ', '') = ${qCompact} OR REPLACE(UPPER(TRIM(\`high\`)), ' ', '') = ${qCompact})`;

      const matchCond = cityParam
        ? Prisma.sql`(
            ${postalCond}
            OR (
              \`low\` REGEXP '^[0-9]+(\\\\.[0-9]+)?$'
              AND \`high\` REGEXP '^[0-9]+(\\\\.[0-9]+)?$'
              AND LEAST(CAST(\`low\` AS DECIMAL(20,4)), CAST(\`high\` AS DECIMAL(20,4))) <= ${qNum}
              AND GREATEST(CAST(\`low\` AS DECIMAL(20,4)), CAST(\`high\` AS DECIMAL(20,4))) >= ${qNum}
            )
            OR LOWER(\`city\`) LIKE ${`%${cityParam.toLowerCase()}%`}
          )`
        : Prisma.sql`(
            ${postalCond}
            OR (
              \`low\` REGEXP '^[0-9]+(\\\\.[0-9]+)?$'
              AND \`high\` REGEXP '^[0-9]+(\\\\.[0-9]+)?$'
              AND LEAST(CAST(\`low\` AS DECIMAL(20,4)), CAST(\`high\` AS DECIMAL(20,4))) <= ${qNum}
              AND GREATEST(CAST(\`low\` AS DECIMAL(20,4)), CAST(\`high\` AS DECIMAL(20,4))) >= ${qNum}
            )
          )`;

      const rawCandidatesPromise = (
        hasSurchargeCols
          ? prisma.$queryRaw<CandidateRow[]>(Prisma.sql`
              SELECT id, company, country, iataCode, low, high, city, originSurcharge, destinationSurcharge, filename
              FROM \`RemoteArea\`
              WHERE organizationId = ${organizationId}
                AND (
                  country IN (${Prisma.join(aliases)})
                  OR country LIKE ${likeName}
                  OR iataCode IN (${Prisma.join(aliases)})
                )
                AND ${matchCond}
            `)
          : prisma.$queryRaw<Omit<CandidateRow, "originSurcharge" | "destinationSurcharge">[]>(Prisma.sql`
              SELECT id, company, country, iataCode, low, high, city, filename
              FROM \`RemoteArea\`
              WHERE organizationId = ${organizationId}
                AND (
                  country IN (${Prisma.join(aliases)})
                  OR country LIKE ${likeName}
                  OR iataCode IN (${Prisma.join(aliases)})
                )
                AND ${matchCond}
            `)
      ).then((rows) => rows.map(normalizeRemoteAreaSurcharges));

      if (includeCount) {
        const [totalForCountry, rawCandidates] = await Promise.all([
          prisma.remoteArea.count({ where: countryWhere }),
          rawCandidatesPromise,
        ]);
        scannedRows = totalForCountry;
        candidateRows = rawCandidates;
      } else {
        candidateRows = await rawCandidatesPromise;
        scannedRows = candidateRows.length;
      }
    } else {
      const rows = await prisma.remoteArea.findMany({
        where: {
          ...countryWhere,
          ...(!cityParam ? { NOT: { AND: [{ low: "0" }, { high: "0" }] } } : {}),
        },
        select: hasSurchargeCols
          ? REMOTE_AREA_CHECK_SELECT_WITH_SURCHARGES
          : REMOTE_AREA_CHECK_SELECT_BASE,
      });
      scannedRows = rows.length;
      candidateRows = rows.map(normalizeRemoteAreaSurcharges);
    }

    const matches = candidateRows.filter((area) => {
      const zipHit = postalParam ? isPostalMatch(area, postalParam) : false;
      const cityHit = cityParam ? isCityMatch(area, cityParam) : false;
      return zipHit || cityHit;
    });

    // Core carriers (DHL, FedEx, UPS)
    const carriers = CORE_CARRIERS.map((carrier) => {
      const carrierMatches = matches.filter((m) =>
        (m.company || "").toUpperCase().includes(carrier.key)
      );
      const surchargeSummary = summarizeCarrierSurcharges(carrierMatches);
      return {
        key: carrier.key,
        name: carrier.name,
        logo: carrier.logo,
        isRemote: surchargeSummary.isRemoteChargeApplicable,
        matchCount: carrierMatches.length,
        sampleMatch: pickPreferredSampleMatch(carrierMatches),
        ...surchargeSummary,
      };
    });

    // Any additional custom carriers uploaded in this org
    const extraGroups = new Map<string, typeof matches>();
    for (const m of matches) {
      const upper = (m.company || "").toUpperCase();
      if (CORE_CARRIERS.some((c) => upper.includes(c.key))) continue;
      const group = extraGroups.get(m.company);
      if (group) group.push(m);
      else extraGroups.set(m.company, [m]);
    }
    const extraCarriers = Array.from(extraGroups.entries()).map(([company, group]) => ({
      company,
      logo: getCarrierLogo(company),
      count: group.length,
      sampleMatch: pickPreferredSampleMatch(group),
      ...summarizeCarrierSurcharges(group),
    }));

    return NextResponse.json({
      success: true,
      query: {
        countryCode,
        countryName,
        city: cityParam,
        postalCode: postalParam,
      },
      scannedRows,
      isRemote:
        carriers.some((c) => c.isRemote) ||
        extraCarriers.some((c) => c.isRemoteChargeApplicable),
      matchCount: matches.length,
      carriers,
      extraCarriers,
      matches: matches.slice(0, 50),
    });
  } catch (error) {
    console.error("Error checking remote area:", error);
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : "Failed to check remote area",
      },
      { status: 500 }
    );
  }
}
