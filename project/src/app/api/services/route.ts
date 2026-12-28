import { prisma } from "@/lib/prisma";
import { createHandler, ok } from "@/lib/api/handler";
import { orgWhere } from "@/lib/core/tenant";
import {
  getServiceDeliveryTimesMap,
  resolveServiceDeliveryTime,
} from "@/lib/rates/serviceDeliveryTimes";

export const GET = createHandler(async ({ session }) => {
  const [rows, deliveryTimesMap] = await Promise.all([
    prisma.serviceMode.findMany({
      where: orgWhere(session),
      orderBy: { name: "asc" },
    }),
    getServiceDeliveryTimesMap(session.organizationId),
  ]);
  const data = rows.map((row) => ({
    ...row,
    deliveryTime: resolveServiceDeliveryTime(deliveryTimesMap, row.name),
  }));
  return ok({ success: true, data });
});
