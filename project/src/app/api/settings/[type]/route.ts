import { prisma } from "@/lib/prisma";
import { createHandler, fail, ok } from "@/lib/api/handler";
import { checkPermissionForSession } from "@/lib/core/auth";
import { orgData, orgWhere } from "@/lib/core/tenant";
import {
  deleteServiceDeliveryTimeKey,
  removeDeliveryTimeValue,
  renameDeliveryTimeValue,
  renameServiceDeliveryTimeKey,
  setServiceDeliveryTime,
} from "@/lib/rates/serviceDeliveryTimes";

interface SettingsDelegate {
  findMany: (args: Record<string, unknown>) => Promise<unknown[]>;
  findFirst: (args: Record<string, unknown>) => Promise<{ id: number; name?: string } | null>;
  create: (args: Record<string, unknown>) => Promise<unknown>;
  update: (args: Record<string, unknown>) => Promise<unknown>;
  delete: (args: Record<string, unknown>) => Promise<unknown>;
}

const modelMap: Record<string, SettingsDelegate> = {
  deliveryTime: prisma.deliveryTime as unknown as SettingsDelegate,
  deliveryStatus: prisma.deliveryStatus as unknown as SettingsDelegate,
  shippingMode: prisma.shippingMode as unknown as SettingsDelegate,
  packagingType: prisma.packagingType as unknown as SettingsDelegate,
  serviceMode: prisma.serviceMode as unknown as SettingsDelegate,
  hscodes: prisma.hsCode as unknown as SettingsDelegate,
};

const writePermissionMap: Record<string, string> = {
  deliveryTime: "manage_statuses",
  deliveryStatus: "manage_statuses",
  shippingMode: "manage_statuses",
  packagingType: "manage_statuses",
  serviceMode: "manage_services",
  hscodes: "manage_hscodes",
};

const orderByMap: Record<string, Record<string, "asc">> = {
  deliveryStatus: { order: "asc" },
  hscodes: { code: "asc" },
};

function stripProtectedFields(body: Record<string, unknown>, type: string): Record<string, unknown> {
  const out = { ...body };
  delete out.id;
  delete out.createdAt;
  delete out.organizationId;
  if (type === "serviceMode") {
    delete out.deliveryTime;
  }
  return out;
}

export const GET = createHandler<{ type: string }>(async ({ session, params }) => {
  const model = modelMap[params.type];
  if (!model) return ok([], 400);
  return ok(await model.findMany({ where: orgWhere(session), orderBy: orderByMap[params.type] ?? { name: "asc" } }));
});

export const POST = createHandler<undefined, undefined, { type: string }>(
  { errorMessage: "Failed to create" },
  async ({ req, session, params }) => {
    const denied = await checkPermissionForSession(session, writePermissionMap[params.type] ?? "manage_statuses");
    if (denied) return denied;
    const model = modelMap[params.type];
    if (!model) return fail("Invalid type", 400);

    const body = (await req.json()) as Record<string, unknown>;
    const created = (await model.create({
      data: orgData(session, stripProtectedFields(body, params.type)),
    })) as Record<string, unknown>;

    if (params.type === "serviceMode" && typeof created.name === "string" && "deliveryTime" in body) {
      const savedDt = await setServiceDeliveryTime(session.organizationId, created.name, body.deliveryTime);
      return ok({ ...created, deliveryTime: savedDt });
    }
    return ok(created);
  }
);

export const PUT = createHandler<undefined, undefined, { type: string }>(
  { errorMessage: "Failed to update" },
  async ({ req, session, params }) => {
    const denied = await checkPermissionForSession(session, writePermissionMap[params.type] ?? "manage_statuses");
    if (denied) return denied;
    const model = modelMap[params.type];
    if (!model) return fail("Invalid type", 400);

    const body = (await req.json()) as Record<string, unknown>;
    if (!body.id) return fail("Missing ID", 400);

    const recordId = typeof body.id === "string" ? parseInt(body.id, 10) : Number(body.id);
    const existing = await model.findFirst({ where: orgWhere(session, { id: recordId }) });
    if (!existing) return fail("Not found", 404);

    const updated = (await model.update({
      where: { id: existing.id },
      data: stripProtectedFields(body, params.type),
    })) as Record<string, unknown>;

    const orgId = session.organizationId;
    if (params.type === "serviceMode") {
      const nextName = typeof updated.name === "string" ? updated.name : existing.name;
      if (existing.name && nextName && existing.name.toLowerCase() !== nextName.toLowerCase()) {
        await renameServiceDeliveryTimeKey(orgId, existing.name, nextName);
      }
      if (nextName && "deliveryTime" in body) {
        const savedDt = await setServiceDeliveryTime(orgId, nextName, body.deliveryTime);
        return ok({ ...updated, deliveryTime: savedDt });
      }
    } else if (params.type === "deliveryTime") {
      const nextName = typeof updated.name === "string" ? updated.name : existing.name;
      if (existing.name && nextName && existing.name !== nextName) {
        await renameDeliveryTimeValue(orgId, existing.name, nextName);
      }
    }

    return ok(updated);
  }
);

export const DELETE = createHandler<undefined, undefined, { type: string }>(
  { errorMessage: "Failed to delete" },
  async ({ session, params, searchParams }) => {
    const denied = await checkPermissionForSession(session, writePermissionMap[params.type] ?? "manage_statuses");
    if (denied) return denied;
    const model = modelMap[params.type];
    if (!model) return fail("Invalid type", 400);

    const id = searchParams.get("id");
    if (!id) return fail("Missing ID", 400);

    const recordId = parseInt(id, 10);
    const existing = await model.findFirst({ where: orgWhere(session, { id: recordId }) });
    if (!existing) return fail("Not found", 404);

    if (params.type === "serviceMode" && existing.name) {
      const svc = existing.name.toLowerCase();
      const orgId = session.organizationId;
      await Promise.all([
        prisma.zone.deleteMany({ where: { organizationId: orgId, service: { equals: svc } } }),
        prisma.rate.deleteMany({ where: { organizationId: orgId, service: { equals: svc } } }),
        prisma.zoneUpload.deleteMany({ where: { organizationId: orgId, service: { equals: svc } } }).catch(() => {}),
        prisma.filename.deleteMany({ where: { organizationId: orgId, service: { equals: svc } } }).catch(() => {}),
        prisma.vendorservice.deleteMany({ where: { organizationId: orgId, service: { equals: svc } } }),
        deleteServiceDeliveryTimeKey(orgId, existing.name),
      ]);
    } else if (params.type === "deliveryTime" && existing.name) {
      await removeDeliveryTimeValue(session.organizationId, existing.name);
    }

    await model.delete({ where: { id: recordId } });
    return ok({ success: true });
  }
);
