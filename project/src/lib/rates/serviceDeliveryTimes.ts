import { prisma } from "@/lib/prisma";
import {
  normalizeServiceLookupKey,
  parseDeliveryTimeWindow,
  resolveServiceDeliveryTime,
  type ParsedDeliveryWindow,
} from "@/lib/rates/serviceDeliveryTimeUtils";

export {
  normalizeServiceLookupKey,
  parseDeliveryTimeWindow,
  resolveServiceDeliveryTime,
  type ParsedDeliveryWindow,
};

const KEY_PREFIX = "service_delivery_time:";
const MAX_APP_SETTING_LEN = 190;

export function getServiceDeliveryTimePrefix(organizationId: number): string {
  return `${KEY_PREFIX}${organizationId}:`;
}

export function getServiceDeliveryTimeKey(organizationId: number, serviceName: string): string {
  const prefix = getServiceDeliveryTimePrefix(organizationId);
  const svc = normalizeServiceLookupKey(serviceName);
  return `${prefix}${svc}`.slice(0, MAX_APP_SETTING_LEN);
}

export function normalizeDeliveryTimeLabel(raw: unknown): string | null {
  if (raw === null || raw === undefined) return null;
  const trimmed = String(raw).trim();
  if (!trimmed || trimmed === "__none__") return null;
  return trimmed.slice(0, MAX_APP_SETTING_LEN);
}

export async function getServiceDeliveryTimesMap(
  organizationId: number
): Promise<Record<string, string>> {
  if (!organizationId || !Number.isFinite(organizationId)) return {};
  const prefix = getServiceDeliveryTimePrefix(organizationId);
  try {
    const rows = await prisma.appSetting.findMany({
      where: { key: { startsWith: prefix } },
    });
    const map: Record<string, string> = {};
    for (const row of rows) {
      const svcKey = row.key.slice(prefix.length).trim().toLowerCase();
      const label = row.value.trim();
      if (svcKey && label) {
        map[svcKey] = label;
      }
    }
    return map;
  } catch (err) {
    console.error("getServiceDeliveryTimesMap error:", err);
    return {};
  }
}

export async function setServiceDeliveryTime(
  organizationId: number,
  serviceName: string,
  deliveryTimeRaw: unknown
): Promise<string | null> {
  const svcKey = normalizeServiceLookupKey(serviceName);
  if (!organizationId || !svcKey) return null;

  const key = getServiceDeliveryTimeKey(organizationId, svcKey);
  const label = normalizeDeliveryTimeLabel(deliveryTimeRaw);

  if (!label) {
    await prisma.appSetting.deleteMany({ where: { key } });
    return null;
  }

  await prisma.appSetting.upsert({
    where: { key },
    update: { value: label },
    create: { key, value: label },
  });
  return label;
}

export async function renameServiceDeliveryTimeKey(
  organizationId: number,
  oldServiceName: string,
  newServiceName: string
): Promise<void> {
  const oldSvc = normalizeServiceLookupKey(oldServiceName);
  const newSvc = normalizeServiceLookupKey(newServiceName);
  if (!organizationId || !oldSvc || !newSvc || oldSvc === newSvc) return;

  const oldKey = getServiceDeliveryTimeKey(organizationId, oldSvc);
  const newKey = getServiceDeliveryTimeKey(organizationId, newSvc);
  const existing = await prisma.appSetting.findUnique({ where: { key: oldKey } });
  if (!existing) return;

  await prisma.appSetting.upsert({
    where: { key: newKey },
    update: { value: existing.value },
    create: { key: newKey, value: existing.value },
  });
  await prisma.appSetting.deleteMany({ where: { key: oldKey } });
}

export async function deleteServiceDeliveryTimeKey(
  organizationId: number,
  serviceName: string
): Promise<void> {
  const svcKey = normalizeServiceLookupKey(serviceName);
  if (!organizationId || !svcKey) return;
  const key = getServiceDeliveryTimeKey(organizationId, svcKey);
  await prisma.appSetting.deleteMany({ where: { key } });
}

export async function renameDeliveryTimeValue(
  organizationId: number,
  oldLabel: string,
  newLabelRaw: string
): Promise<void> {
  const oldTrim = String(oldLabel ?? "").trim().toLowerCase();
  const newLabel = normalizeDeliveryTimeLabel(newLabelRaw);
  if (!organizationId || !oldTrim || !newLabel) return;

  const prefix = getServiceDeliveryTimePrefix(organizationId);
  const rows = await prisma.appSetting.findMany({ where: { key: { startsWith: prefix } } });
  const matches = rows.filter(
    (r) => r.value.trim().toLowerCase() === oldTrim && r.value !== newLabel
  );
  await Promise.all(
    matches.map((r) => prisma.appSetting.update({ where: { key: r.key }, data: { value: newLabel } }))
  );
}

export async function removeDeliveryTimeValue(
  organizationId: number,
  label: string
): Promise<void> {
  const target = String(label ?? "").trim().toLowerCase();
  if (!organizationId || !target) return;
  const prefix = getServiceDeliveryTimePrefix(organizationId);
  const rows = await prisma.appSetting.findMany({ where: { key: { startsWith: prefix } } });
  const keysToDelete = rows
    .filter((r) => r.value.trim().toLowerCase() === target)
    .map((r) => r.key);
  if (keysToDelete.length > 0) {
    await prisma.appSetting.deleteMany({ where: { key: { in: keysToDelete } } });
  }
}
