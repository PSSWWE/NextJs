import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export const REMOTE_AREA_SELECT_BASE = {
  id: true,
  organizationId: true,
  company: true,
  country: true,
  iataCode: true,
  low: true,
  high: true,
  city: true,
  filename: true,
  uploadedAt: true,
} satisfies Prisma.RemoteAreaSelect;

export const REMOTE_AREA_SELECT_WITH_SURCHARGES = {
  ...REMOTE_AREA_SELECT_BASE,
  originSurcharge: true,
  destinationSurcharge: true,
} satisfies Prisma.RemoteAreaSelect;

export const REMOTE_AREA_CHECK_SELECT_BASE = {
  id: true,
  company: true,
  country: true,
  iataCode: true,
  low: true,
  high: true,
  city: true,
  filename: true,
} satisfies Prisma.RemoteAreaSelect;

export const REMOTE_AREA_CHECK_SELECT_WITH_SURCHARGES = {
  ...REMOTE_AREA_CHECK_SELECT_BASE,
  originSurcharge: true,
  destinationSurcharge: true,
} satisfies Prisma.RemoteAreaSelect;

export const REMOTE_AREA_PUBLIC_CHECK_SELECT_BASE = {
  id: true,
  company: true,
  country: true,
  iataCode: true,
  low: true,
  high: true,
  city: true,
} satisfies Prisma.RemoteAreaSelect;

export const REMOTE_AREA_PUBLIC_CHECK_SELECT_WITH_SURCHARGES = {
  ...REMOTE_AREA_PUBLIC_CHECK_SELECT_BASE,
  originSurcharge: true,
  destinationSurcharge: true,
} satisfies Prisma.RemoteAreaSelect;

export const REMOTE_AREA_EXPORT_SELECT_BASE = {
  company: true,
  country: true,
  iataCode: true,
  low: true,
  high: true,
  city: true,
  filename: true,
  uploadedAt: true,
} satisfies Prisma.RemoteAreaSelect;

export const REMOTE_AREA_EXPORT_SELECT_WITH_SURCHARGES = {
  ...REMOTE_AREA_EXPORT_SELECT_BASE,
  originSurcharge: true,
  destinationSurcharge: true,
} satisfies Prisma.RemoteAreaSelect;

export const REMOTE_AREA_RECALC_SELECT_BASE = {
  company: true,
  country: true,
  iataCode: true,
  low: true,
  high: true,
  city: true,
} satisfies Prisma.RemoteAreaSelect;

export const REMOTE_AREA_RECALC_SELECT_WITH_SURCHARGES = {
  ...REMOTE_AREA_RECALC_SELECT_BASE,
  originSurcharge: true,
  destinationSurcharge: true,
} satisfies Prisma.RemoteAreaSelect;

const SURCHARGE_COLUMNS = ["originSurcharge", "destinationSurcharge"] as const;

let confirmedPresent = false;
let lastFailedCheckAt = 0;
let inflight: Promise<boolean> | null = null;

const RETRY_INTERVAL_MS = 60_000;

/**
 * Ensures `RemoteArea.originSurcharge` and `RemoteArea.destinationSurcharge`
 * exist in the live MySQL database when deployments ship schema changes before
 * `prisma migrate deploy` has been executed.
 * Caches `true` permanently once verified; caches failures briefly so apps
 * keep serving remote-area lookups safely and automatically pick up later migrations.
 */
export async function ensureRemoteAreaSurchargeColumns(): Promise<boolean> {
  if (confirmedPresent) return true;
  if (lastFailedCheckAt && Date.now() - lastFailedCheckAt < RETRY_INTERVAL_MS) {
    return false;
  }
  if (inflight) return inflight;

  inflight = (async () => {
    try {
      const rows = await prisma.$queryRawUnsafe<Array<{ columnName: string }>>(
        "SELECT COLUMN_NAME AS columnName FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'RemoteArea' AND COLUMN_NAME IN ('originSurcharge', 'destinationSurcharge')"
      );
      const present = new Set(
        (rows ?? []).map((r) => String(r.columnName || "").toLowerCase())
      );
      const missing = SURCHARGE_COLUMNS.filter(
        (col) => !present.has(col.toLowerCase())
      );

      for (const col of missing) {
        try {
          await prisma.$executeRawUnsafe(
            `ALTER TABLE \`RemoteArea\` ADD COLUMN \`${col}\` VARCHAR(191) NULL`
          );
        } catch (alterErr) {
          const msg = alterErr instanceof Error ? alterErr.message : String(alterErr);
          if (!/duplicate column|already exists|1060/i.test(msg)) {
            throw alterErr;
          }
        }
      }

      confirmedPresent = true;
      lastFailedCheckAt = 0;
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(
        "[remoteAreaSchemaGuard] Unable to ensure RemoteArea surcharge columns:",
        msg
      );
      lastFailedCheckAt = Date.now();
      return false;
    } finally {
      inflight = null;
    }
  })();

  return inflight;
}

export function normalizeRemoteAreaSurcharges<T extends object>(
  row: T
): Omit<T, "originSurcharge" | "destinationSurcharge"> & {
  originSurcharge: string | null;
  destinationSurcharge: string | null;
} {
  const maybe = row as T & {
    originSurcharge?: string | null;
    destinationSurcharge?: string | null;
  };
  return {
    ...maybe,
    originSurcharge: maybe.originSurcharge ?? null,
    destinationSurcharge: maybe.destinationSurcharge ?? null,
  };
}
