import { z } from "zod";
import { Prisma } from "@prisma/client";
import Country from "country-state-city/lib/country";
import { prisma } from "@/lib/prisma";
import { createHandler, ok } from "@/lib/api/handler";
import { money } from "@/lib/core/format";
import { getPublicToolsFlags, resolvePublicCatalogOrgId } from "@/lib/publicToolsConfig";
import { normalizeRateZoneKey } from "@/lib/rates/parser";
import { getServiceDeliveryTimesMap } from "@/lib/rates/serviceDeliveryTimes";
import { ensureZoneIsActiveColumn } from "@/lib/rates/zoneSchemaGuard";
import {
  getCountrySearchAliases,
  isCityMatch,
  isPostalMatch,
  normalizePostal,
} from "@/lib/remoteAreas/remoteAreaUtils";
import {
  computeChargeableWeight,
  enrichPublicRateQuotes,
  type PublicRateQuote,
  type RawMatchedPublicRate,
} from "@/lib/tools/publicRateCompare";

const DEFAULT_DOC_TYPES = ["Document", "Non Document", "FedEx Pak", "Envelope"];
const META_CACHE_TTL_MS = 5 * 60_000;
const QUOTE_CACHE_TTL_MS = 60_000;
const QUOTE_CACHE_MAX = 300;

let metaCache: {
  orgId: number;
  expiresAt: number;
  payload: {
    docTypes: string[];
    servicesCount: number;
    countriesCount: number;
  };
} | null = null;

const quoteCache = new Map<string, { expiresAt: number; payload: Record<string, unknown> }>();

type RemoteCandidateRow = {
  company: string;
  country: string;
  iataCode: string;
  low: string;
  high: string;
  city: string | null;
};

async function findRemoteCarriersForLocation(
  remoteOrgId: number | null,
  countryParam: string,
  cityParam: string,
  postalParam: string
): Promise<string[]> {
  if (!remoteOrgId || (!cityParam && !postalParam) || !countryParam) return [];

  const countryObj = Country.getAllCountries().find(
    (c) =>
      c.name.toLowerCase() === countryParam.toLowerCase() ||
      c.isoCode.toLowerCase() === countryParam.toLowerCase()
  );
  const countryCode = countryObj?.isoCode || countryParam;
  const countryName = countryObj?.name || countryParam;
  const aliases = getCountrySearchAliases(countryCode, countryName);
  const isPureNumericPostal = Boolean(postalParam) && /^\d+(\.\d+)?$/.test(postalParam.trim());

  let candidateRows: RemoteCandidateRow[];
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
            \`low\` REGEXP '^[0-9]+(\\.[0-9]+)?$'
            AND \`high\` REGEXP '^[0-9]+(\\.[0-9]+)?$'
            AND LEAST(CAST(\`low\` AS DECIMAL(20,4)), CAST(\`high\` AS DECIMAL(20,4))) <= ${qNum}
            AND GREATEST(CAST(\`low\` AS DECIMAL(20,4)), CAST(\`high\` AS DECIMAL(20,4))) >= ${qNum}
          )
          OR LOWER(\`city\`) LIKE ${`%${cityParam.toLowerCase()}%`}
        )`
      : Prisma.sql`(
          ${postalCond}
          OR (
            \`low\` REGEXP '^[0-9]+(\\.[0-9]+)?$'
            AND \`high\` REGEXP '^[0-9]+(\\.[0-9]+)?$'
            AND LEAST(CAST(\`low\` AS DECIMAL(20,4)), CAST(\`high\` AS DECIMAL(20,4))) <= ${qNum}
            AND GREATEST(CAST(\`low\` AS DECIMAL(20,4)), CAST(\`high\` AS DECIMAL(20,4))) >= ${qNum}
          )
        )`;

    candidateRows = await prisma.$queryRaw<RemoteCandidateRow[]>(Prisma.sql`
      SELECT company, country, iataCode, low, high, city
      FROM \`RemoteArea\`
      WHERE organizationId = ${remoteOrgId}
        AND (
          country IN (${Prisma.join(aliases)})
          OR country LIKE ${likeName}
          OR iataCode IN (${Prisma.join(aliases)})
        )
        AND ${matchCond}
    `);
  } else {
    candidateRows = await prisma.remoteArea.findMany({
      where: {
        organizationId: remoteOrgId,
        OR: [
          { country: { in: aliases } },
          { country: { contains: countryName } },
          { iataCode: { in: aliases } },
        ],
        ...(!cityParam ? { NOT: { AND: [{ low: "0" }, { high: "0" }] } } : {}),
      },
      select: {
        company: true,
        country: true,
        iataCode: true,
        low: true,
        high: true,
        city: true,
      },
    });
  }

  const hits = new Set<string>();
  for (const row of candidateRows) {
    const zipHit = postalParam ? isPostalMatch(row, postalParam) : false;
    const cityHit = cityParam ? isCityMatch(row, cityParam) : false;
    if (zipHit || cityHit) {
      const company = (row.company || "").trim().toUpperCase();
      if (company) hits.add(company);
    }
  }
  return Array.from(hits);
}

const calcSchema = z.object({
  action: z.enum(["calculate", "check_remote"]).optional().default("calculate"),
  origin: z.string().trim().min(2).max(100),
  originCity: z.string().trim().max(100).optional().default(""),
  originZip: z.string().trim().max(40).optional().default(""),
  destination: z.string().trim().min(2).max(100),
  destinationCity: z.string().trim().max(100).optional().default(""),
  destinationZip: z.string().trim().max(40).optional().default(""),
  shippingAs: z.enum(["individual", "business"]).optional().default("business"),
  isImportShipment: z.boolean().optional().default(false),
  isBusinessAddress: z.boolean().optional().default(false),
  docType: z.string().trim().max(60).optional().default("Non Document"),
  weight: z.coerce.number().nonnegative().max(2000).optional().default(0),
  length: z.coerce.number().nonnegative().max(1000).optional().default(0),
  width: z.coerce.number().nonnegative().max(1000).optional().default(0),
  height: z.coerce.number().nonnegative().max(1000).optional().default(0),
});

export const GET = createHandler(
  {
    auth: "none",
    rateLimit: { requests: 40, windowMs: 60_000 },
    errorMessage: "Failed to load rate calculator options",
  },
  async () => {
    const flags = await getPublicToolsFlags();
    if (!flags.rateCalculatorEnabled) {
      return ok({ success: false, error: "Rate Calculator is currently disabled." }, 403);
    }

    const orgId = await resolvePublicCatalogOrgId("rateCalculator");
    if (!orgId) {
      return ok({
        success: true,
        docTypes: DEFAULT_DOC_TYPES,
        servicesCount: 0,
        countriesCount: 0,
      });
    }

    if (metaCache && metaCache.orgId === orgId && metaCache.expiresAt > Date.now()) {
      return ok({ success: true, ...metaCache.payload });
    }

    const hasIsActive = await ensureZoneIsActiveColumn();
    const [docTypeRows, activeServices, zoneCountries] = await Promise.all([
      prisma.rate.findMany({
        where: { organizationId: orgId },
        distinct: ["docType"],
        select: { docType: true },
        orderBy: { docType: "asc" },
      }),
      prisma.vendorservice.findMany({
        where: { organizationId: orgId },
        distinct: ["service"],
        select: { service: true },
      }),
      prisma.zone.findMany({
        where: {
          organizationId: orgId,
          ...(hasIsActive ? { isActive: true } : {}),
        },
        distinct: ["country"],
        select: { country: true },
      }),
    ]);

    const docTypes =
      docTypeRows.length > 0
        ? docTypeRows.map((d) => d.docType).filter(Boolean)
        : DEFAULT_DOC_TYPES;

    const payload = {
      docTypes,
      servicesCount: activeServices.length,
      countriesCount: zoneCountries.length,
    };

    metaCache = { orgId, expiresAt: Date.now() + META_CACHE_TTL_MS, payload };
    return ok({ success: true, ...payload });
  }
);

export const POST = createHandler(
  {
    auth: "none",
    rateLimit: { requests: 40, windowMs: 60_000 },
    bodySchema: calcSchema,
    errorMessage: "Failed to calculate public shipping rates",
  },
  async ({ body }) => {
    const flags = await getPublicToolsFlags();
    if (!flags.rateCalculatorEnabled) {
      return ok({ success: false, error: "Rate Calculator is currently disabled." }, 403);
    }

    const [orgId, remoteOrgId] = await Promise.all([
      resolvePublicCatalogOrgId("rateCalculator"),
      resolvePublicCatalogOrgId("remoteArea"),
    ]);

    const checkOriginRemote = Boolean(body.originCity || body.originZip);
    const checkDestRemote = Boolean(body.destinationCity || body.destinationZip);

    // Lightweight Step-1 check when clicking "Describe your Shipment"
    if (body.action === "check_remote") {
      const [originRemoteCarriers, destinationRemoteCarriers] = await Promise.all([
        checkOriginRemote
          ? findRemoteCarriersForLocation(remoteOrgId, body.origin, body.originCity, body.originZip)
          : Promise.resolve([]),
        checkDestRemote
          ? findRemoteCarriersForLocation(remoteOrgId, body.destination, body.destinationCity, body.destinationZip)
          : Promise.resolve([]),
      ]);
      const allRemote = Array.from(new Set([...originRemoteCarriers, ...destinationRemoteCarriers]));
      return ok({
        success: true,
        remoteCheckPerformed: checkOriginRemote || checkDestRemote,
        isOriginRemote: originRemoteCarriers.length > 0,
        isDestinationRemote: destinationRemoteCarriers.length > 0,
        isRemoteAreaDetected: allRemote.length > 0,
        originRemoteCarriers,
        destinationRemoteCarriers,
        remoteCarriers: allRemote,
      });
    }

    if (!body.weight || body.weight <= 0) {
      return ok({ success: false, error: "Weight must be a valid positive number." }, 400);
    }
    if (!body.docType) {
      return ok({ success: false, error: "Shipment type is required." }, 400);
    }

    if (!orgId) {
      return ok(
        {
          success: false,
          error: "Public rate tables are not configured yet.",
        },
        404
      );
    }

    const weightInfo = computeChargeableWeight({
      weight: body.weight,
      length: body.length,
      width: body.width,
      height: body.height,
      divisor: 5000,
    });
    const weightNumber = weightInfo.billedWeight;

    const cacheKey = [
      orgId,
      body.origin.toLowerCase(),
      body.originCity.toLowerCase(),
      body.originZip.toLowerCase(),
      body.destination.toLowerCase(),
      body.destinationCity.toLowerCase(),
      body.destinationZip.toLowerCase(),
      body.docType.toLowerCase(),
      weightNumber,
    ].join("|");

    const hit = quoteCache.get(cacheKey);
    if (hit && hit.expiresAt > Date.now()) {
      return ok(hit.payload);
    }

    const hasIsActive = await ensureZoneIsActiveColumn();
    const countryObj = Country.getAllCountries().find(
      (c) =>
        c.name.toLowerCase() === body.destination.toLowerCase() ||
        c.isoCode.toLowerCase() === body.destination.toLowerCase()
    );
    const destName = countryObj?.name || body.destination;

    const [
      fixedCharge,
      zoneRows,
      vendorServices,
      originRemoteCarriers,
      destinationRemoteCarriers,
      deliveryTimesMap,
    ] = await Promise.all([
      prisma.fixedCharge.findFirst({
        where: { organizationId: orgId, weight: weightNumber },
        orderBy: { weight: "asc" },
      }),
      prisma.zone.findMany({
        where: {
          organizationId: orgId,
          country: { contains: destName },
          ...(hasIsActive ? { isActive: true } : {}),
        },
        select: { zone: true, country: true, service: true },
      }),
      prisma.vendorservice.findMany({
        where: { organizationId: orgId },
        select: { service: true },
      }),
      checkOriginRemote
        ? findRemoteCarriersForLocation(remoteOrgId, body.origin, body.originCity, body.originZip)
        : Promise.resolve([]),
      checkDestRemote
        ? findRemoteCarriersForLocation(remoteOrgId, body.destination, body.destinationCity, body.destinationZip)
        : Promise.resolve([]),
      getServiceDeliveryTimesMap(orgId),
    ]);

    if (zoneRows.length === 0) {
      return ok(
        {
          success: false,
          error: `No active shipping zones found for ${destName}.`,
        },
        404
      );
    }

    const activeServices = new Set(vendorServices.map((vs) => vs.service.toLowerCase()));
    const matchedServices = Array.from(
      new Set(zoneRows.map((z) => z.service).filter((s) => activeServices.has(s.toLowerCase())))
    );
    if (matchedServices.length === 0) {
      return ok(
        {
          success: false,
          error: `No active carrier services found for ${destName}.`,
        },
        404
      );
    }

    const allDbRates = await prisma.rate.findMany({
      where: {
        organizationId: orgId,
        service: { in: matchedServices },
        docType: body.docType,
        weight: { gte: weightNumber },
      },
      select: { service: true, zone: true, vendor: true, weight: true, price: true },
      orderBy: { weight: "asc" },
    });

    const rateIndex = new Map<string, (typeof allDbRates)[0][]>();
    for (const r of allDbRates) {
      const key = `${r.service.toLowerCase()}|${normalizeRateZoneKey(r.zone)}`;
      const bucket = rateIndex.get(key) ?? [];
      if (!bucket.some((b) => b.vendor.toLowerCase() === r.vendor.toLowerCase())) {
        bucket.push(r);
      }
      rateIndex.set(key, bucket);
    }

    const fc = money(fixedCharge?.fixedCharge);
    const markupMultiplier = 1.05;

    const rawMatched: RawMatchedPublicRate[] = [];
    for (const z of zoneRows) {
      const svc = z.service.toLowerCase();
      if (!activeServices.has(svc)) continue;
      const zoneKey = normalizeRateZoneKey(z.zone);
      for (const rate of rateIndex.get(`${svc}|${zoneKey}`) ?? []) {
        const base = money(rate.price);
        const subtotal = base + fc;
        rawMatched.push({
          service: svc,
          zone: zoneKey,
          vendor: rate.vendor,
          weight: Number(rate.weight) || weightNumber,
          basePrice: base,
          fixedCharge: fc,
          price: Math.round(subtotal * markupMultiplier),
          country: z.country,
        });
      }
    }

    if (rawMatched.length === 0) {
      return ok(
        {
          success: false,
          error: `No rates found for ${destName}, ${body.docType}, ${weightNumber} kg.`,
        },
        404
      );
    }

    const destRemoteSet = new Set(destinationRemoteCarriers);
    const originRemoteSet = new Set(originRemoteCarriers);
    const allRemoteCarriers = Array.from(new Set([...originRemoteCarriers, ...destinationRemoteCarriers]));

    const quotes: PublicRateQuote[] = enrichPublicRateQuotes(
      rawMatched,
      destRemoteSet,
      originRemoteSet,
      deliveryTimesMap
    );
    const publicQuotes = quotes.map(({ basePrice: _b, fixedCharge: _fc, vendor: _v, ...rest }) => {
      void _b;
      void _fc;
      void _v;
      return rest;
    });
    const carriers = Array.from(new Set(publicQuotes.map((q) => q.carrier))).sort();
    const tierCounts = {
      all: publicQuotes.length,
      express: publicQuotes.filter((q) => q.tier === "express").length,
      standard: publicQuotes.filter((q) => q.tier === "standard").length,
      economy: publicQuotes.filter((q) => q.tier === "economy").length,
      other: publicQuotes.filter((q) => q.tier === "other").length,
    };

    const payload: Record<string, unknown> = {
      success: true,
      currency: "PKR",
      route: {
        origin: body.origin,
        originCity: body.originCity,
        originZip: body.originZip,
        destination: destName,
        destinationCity: body.destinationCity,
        destinationZip: body.destinationZip,
        shippingAs: body.shippingAs,
        isImportShipment: body.isImportShipment,
        isBusinessAddress: body.isBusinessAddress,
        docType: body.docType,
      },
      weight: weightInfo,
      remoteCheckPerformed: checkOriginRemote || checkDestRemote,
      isOriginRemote: originRemoteCarriers.length > 0,
      isDestinationRemote: destinationRemoteCarriers.length > 0,
      isRemoteAreaDetected: allRemoteCarriers.length > 0,
      originRemoteCarriers,
      destinationRemoteCarriers,
      remoteCarriers: allRemoteCarriers,
      carriers,
      tierCounts,
      cheapest: publicQuotes[0] ?? null,
      fastest: publicQuotes.find((q) => q.isFastest) ?? publicQuotes[0] ?? null,
      bestValue: publicQuotes.find((q) => q.isBestValue) ?? publicQuotes[0] ?? null,
      quotes: publicQuotes,
    };

    if (quoteCache.size >= QUOTE_CACHE_MAX) quoteCache.clear();
    quoteCache.set(cacheKey, { expiresAt: Date.now() + QUOTE_CACHE_TTL_MS, payload });

    return ok(payload);
  }
);
