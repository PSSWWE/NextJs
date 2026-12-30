import { prisma } from "@/lib/prisma";
import { createHandler, fail, ok } from "@/lib/api/handler";
import { orgWhere } from "@/lib/core/tenant";
import { buildRecipient360Analytics, resolvePeriodBounds } from "@/lib/recipients/recipient360";

const ORG_RANK_CACHE_TTL_MS = 60 * 1000;
type OrgRankEntry = {
  expiresAt: number;
  rows: Array<{ name: string; count: number }>;
  totalShipments: number;
};
const orgRecipientRankCache = new Map<number, OrgRankEntry>();

async function getOrgRecipientRankings(
  session: Parameters<typeof orgWhere>[0]
): Promise<OrgRankEntry> {
  const cached = orgRecipientRankCache.get(session.organizationId);
  if (cached && cached.expiresAt > Date.now()) return cached;

  const groups = await prisma.shipment.groupBy({
    by: ["recipientName"],
    where: orgWhere(session),
    _count: { _all: true },
  });

  const rows = groups
    .filter((g) => Boolean((g.recipientName || "").trim()))
    .map((g) => ({
      name: (g.recipientName || "").trim(),
      count: g._count._all,
    }))
    .sort((a, b) => b.count - a.count);

  const totalShipments = rows.reduce((sum, row) => sum + row.count, 0);
  const entry: OrgRankEntry = {
    expiresAt: Date.now() + ORG_RANK_CACHE_TTL_MS,
    rows,
    totalShipments,
  };
  if (orgRecipientRankCache.size > 500) orgRecipientRankCache.clear();
  orgRecipientRankCache.set(session.organizationId, entry);
  return entry;
}

export const GET = createHandler(
  {
    parseIdParam: "id",
    errorMessage: "Failed to load Recipient 360° profile",
  },
  async ({ session, id: recipientId, searchParams }) => {
    const period = resolvePeriodBounds(
      searchParams.get("period") || "12m",
      searchParams.get("fromDate"),
      searchParams.get("toDate")
    );

    const [recipient, organization, orgRecipientCount, orgRankings] = await Promise.all([
      prisma.recipients.findFirst({ where: orgWhere(session, { id: recipientId }) }),
      prisma.organization.findUnique({
        where: { id: session.organizationId },
        select: { name: true, currency: true },
      }),
      prisma.recipients.count({ where: orgWhere(session) }),
      getOrgRecipientRankings(session),
    ]);

    if (!recipient) return fail("Recipient not found", 404);

    const companyName = (recipient.CompanyName || "").trim();
    const currency = organization?.currency || "PKR";

    const shipments = companyName
      ? await prisma.shipment.findMany({
          where: orgWhere(session, { recipientName: companyName }),
          select: {
            id: true,
            trackingId: true,
            invoiceNumber: true,
            referenceNumber: true,
            senderName: true,
            recipientName: true,
            destination: true,
            deliveryStatus: true,
            trackingStatus: true,
            trackingStatusHistory: true,
            invoiceStatus: true,
            shippingMode: true,
            packaging: true,
            vendor: true,
            serviceMode: true,
            weight: true,
            totalWeight: true,
            totalPackages: true,
            amount: true,
            declaredValue: true,
            decValue: true,
            totalCost: true,
            cos: true,
            shipmentDate: true,
            createdAt: true,
          },
          orderBy: { shipmentDate: "desc" },
          take: 2500,
        })
      : [];

    const uniqueSenders = Array.from(
      new Set(shipments.map((s) => (s.senderName || "").trim()).filter(Boolean))
    );

    const matchingCustomers =
      uniqueSenders.length > 0
        ? await prisma.customers.findMany({
            where: orgWhere(session, { CompanyName: { in: uniqueSenders.slice(0, 500) } }),
            select: { id: true, CompanyName: true },
          })
        : [];

    const senderCustomerIdMap = new Map<string, number>();
    for (const c of matchingCustomers) {
      if (c.CompanyName?.trim()) {
        senderCustomerIdMap.set(c.CompanyName.trim().toLowerCase(), c.id);
      }
    }

    const rankIdx = orgRankings.rows.findIndex(
      (g) => g.name.toLowerCase() === companyName.toLowerCase()
    );

    const payload = buildRecipient360Analytics({
      recipient,
      currency,
      period,
      shipments,
      senderCustomerIdMap,
      orgRank: rankIdx >= 0 ? rankIdx + 1 : null,
      orgRecipientCount,
      orgTotalShipments: orgRankings.totalShipments,
    });

    return ok({
      ...payload,
      organization: { name: organization?.name || "", currency },
      generatedAt: new Date().toISOString(),
    });
  }
);
