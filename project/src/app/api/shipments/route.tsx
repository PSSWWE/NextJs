import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { Country } from "country-state-city";
import { requirePermission } from "@/lib/auth/requirePermission";
import { orgWhere } from "@/lib/tenant/prismaScope";
import { parseListPaging } from "@/lib/money";

export async function GET(req: Request) {
  const auth = await requirePermission(req, "view_shipments");
  if (auth.error) return auth.error;
  const session = auth.session;

  const { searchParams } = new URL(req.url);
  const { take: limitNum, skip } = parseListPaging(searchParams, 10);

  const status = searchParams.get("status") || undefined; // status maps to deliveryStatus
  const invoiceStatus = searchParams.get("invoiceStatus") || undefined;
  const search = searchParams.get("search")?.trim() || "";
  const fromDate = searchParams.get("fromDate");
  const toDate = searchParams.get("toDate");
  const type = searchParams.get("type") || undefined;
  const sortField = searchParams.get("sortField") as
    | "trackingId"
    | "invoiceNumber"
    | "createdAt"
    | "shipmentDate"
    | "senderName"
    | "recipientName"
    | "destination"
    | "totalCost"
    | "invoiceStatus"
    | "shippingMode"
    | null;
  const sortOrder = (searchParams.get("sortOrder") as "asc" | "desc") || "desc";

  const where: any = { ...orgWhere(session) };

  if (status) where.deliveryStatus = status;
  if (invoiceStatus) where.invoiceStatus = invoiceStatus;
  
  const agency = searchParams.get("agency");
  if (agency && agency !== "All") {
    where.agency = agency;
  }
  
  // Date range filtering - use shipmentDate instead of createdAt
  if (fromDate || toDate) {
    where.shipmentDate = {};
    if (fromDate) {
      where.shipmentDate.gte = new Date(fromDate);
    }
    if (toDate) {
      where.shipmentDate.lte = new Date(toDate);
    }
  }

  const andConditions: any[] = [];

  // Fuzzy search across all relevant columns
  if (search && search.length > 0) {
    const matchingCountries = Country.getAllCountries().filter(country =>
      country.name.toLowerCase().includes(search.toLowerCase()) ||
      country.isoCode.toLowerCase().includes(search.toLowerCase())
    );
    
    const countryCodes = matchingCountries.map(country => country.isoCode);
    
    const searchOr: any[] = [
      { trackingId: { contains: search} },
      { referenceNumber: { contains: search} },
      { invoiceNumber: { contains: search} },
      { agency: { contains: search} },
      { office: { contains: search} },
      { senderName: { contains: search} },
      { senderAddress: { contains: search} },
      { recipientName: { contains: search} },
      { recipientAddress: { contains: search} },
      { destination: { contains: search} },
      { deliveryTime: { contains: search} },
      { invoiceStatus: { contains: search} },
      { deliveryStatus: { contains: search} },
      { shippingMode: { contains: search} },
      { packaging: { contains: search} },
      { vendor: { contains: search} },
      { serviceMode: { contains: search} },
      { packageDescription: { contains: search} },
    ];
    
    // If we found matching country codes, also search for those in destination
    if (countryCodes.length > 0) {
      searchOr.push({ destination: { in: countryCodes } });
    }
    
    andConditions.push({ OR: searchOr });
  }

  // Type filtering: domestic vs international
  if (type === "domestic") {
    andConditions.push({
      OR: [
        { destination: { equals: "PK"} },
        { destination: { equals: "Pakistan"} }
      ]
    });
  } else if (type === "international") {
    andConditions.push({
      AND: [
        { destination: { not: "PK" } },
        { destination: { not: "Pakistan" } },
        { destination: { not: "pk" } },
        { destination: { not: "pakistan" } },
        { destination: { not: "PAKISTAN" } }
      ]
    });
  }

  if (andConditions.length > 0) {
    where.AND = andConditions;
  }

  // Sorting
  const orderBy: any = sortField
    ? { [sortField]: sortOrder }
    : { shipmentDate: "desc" as const };

  try {
    // Build a base where without the status filter so we can count per-status
    const { deliveryStatus: _ds, ...baseWhereNoStatus } = where;

    const [shipments, total, grandTotal, bookedCount, inTransitCount, deliveredCount, cancelledCount, sumResult] = await Promise.all([
      prisma.shipment.findMany({
        skip,
        take: limitNum,
        where,
        orderBy,
        include: {
          invoices: {
            where: {
              profile: "Customer"
            },
            select: {
              id: true,
              status: true
            }
          }
        }
      }),
      prisma.shipment.count({ where }),
      prisma.shipment.count({ where: baseWhereNoStatus }),
      prisma.shipment.count({ where: { ...baseWhereNoStatus, deliveryStatus: "Booked" } }),
      prisma.shipment.count({ where: { ...baseWhereNoStatus, deliveryStatus: "In Transit" } }),
      prisma.shipment.count({ where: { ...baseWhereNoStatus, deliveryStatus: "Delivered" } }),
      prisma.shipment.count({ where: { ...baseWhereNoStatus, deliveryStatus: "Cancelled" } }),
      prisma.shipment.aggregate({
        where,
        _sum: {
          totalCost: true
        }
      })
    ]);

    const totalValue = Number(sumResult._sum.totalCost || 0);

    const resolveCountryLabel = (raw?: string | null): string => {
      const val = (raw ?? "").trim();
      if (!val) return "";
      if (val.length === 2) {
        return Country.getCountryByCode(val.toUpperCase())?.name ?? val;
      }
      return val;
    };

    const senderNames = Array.from(new Set(shipments.map((s) => s.senderName).filter(Boolean)));
    const recipientNames = Array.from(new Set(shipments.map((s) => s.recipientName).filter(Boolean)));

    const [matchedCustomers, matchedRecipients] = await Promise.all([
      senderNames.length > 0
        ? prisma.customers.findMany({
            where: {
              ...orgWhere(session),
              OR: [
                { CompanyName: { in: senderNames } },
                { PersonName: { in: senderNames } },
              ],
            },
            select: { CompanyName: true, PersonName: true, City: true, Country: true },
          })
        : Promise.resolve([]),
      recipientNames.length > 0
        ? prisma.recipients.findMany({
            where: {
              ...orgWhere(session),
              OR: [
                { CompanyName: { in: recipientNames } },
                { PersonName: { in: recipientNames } },
              ],
            },
            select: { CompanyName: true, PersonName: true, City: true, Country: true },
          })
        : Promise.resolve([]),
    ]);

    const customerMap = new Map<string, { city: string; country: string }>();
    for (const c of matchedCustomers) {
      const info = { city: c.City?.trim() || "", country: resolveCountryLabel(c.Country) };
      if (c.CompanyName) customerMap.set(c.CompanyName.toLowerCase(), info);
      if (c.PersonName) customerMap.set(c.PersonName.toLowerCase(), info);
    }

    const recipientMap = new Map<string, { city: string; country: string }>();
    for (const r of matchedRecipients) {
      const info = { city: r.City?.trim() || "", country: resolveCountryLabel(r.Country) };
      if (r.CompanyName) recipientMap.set(r.CompanyName.toLowerCase(), info);
      if (r.PersonName) recipientMap.set(r.PersonName.toLowerCase(), info);
    }

    const enrichedShipments = shipments.map((s) => {
      const originMatch = customerMap.get((s.senderName || "").toLowerCase());
      const destMatch = recipientMap.get((s.recipientName || "").toLowerCase());
      return {
        ...s,
        originCity: originMatch?.city || "",
        originCountry: originMatch?.country || "",
        destinationCity: destMatch?.city || "",
        destinationCountry: destMatch?.country || resolveCountryLabel(s.destination),
      };
    });

    return NextResponse.json({
      shipments: enrichedShipments,
      total,
      grandTotal,
      bookedCount,
      inTransitCount,
      deliveredCount,
      cancelledCount,
      totalValue,
    });
  } catch (error) {
    console.error('Error in shipments API:', error);
    return NextResponse.json(
      { error: "Failed to fetch shipments", details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
