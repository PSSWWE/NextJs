import { prisma } from "@/lib/prisma";
import { createHandler, ok } from "@/lib/api/handler";
import { checkPermissionForSession } from "@/lib/core/auth";
import {
  countExistingGlobalCodes,
  getGlobalHsSeedRows,
  GLOBAL_HS_CHAPTER_COUNT,
  GLOBAL_HS_SECTION_COUNT,
  GLOBAL_HS_TOTAL,
  GLOBAL_HS_VERSION,
} from "@/lib/hscodes/globalHsCatalog";

const BATCH_SIZE = 500;

export const GET = createHandler(
  { errorMessage: "Failed to check global HS code sync status" },
  async ({ session }) => {
    const existing = await prisma.hsCode.findMany({
      where: { organizationId: session.organizationId },
      select: { code: true },
    });
    const syncedGlobal = countExistingGlobalCodes(existing.map((r) => r.code));
    return ok({
      success: true,
      version: GLOBAL_HS_VERSION,
      totalGlobal: GLOBAL_HS_TOTAL,
      sectionsCount: GLOBAL_HS_SECTION_COUNT,
      chaptersCount: GLOBAL_HS_CHAPTER_COUNT,
      existingCount: existing.length,
      syncedGlobal,
      missingCount: Math.max(0, GLOBAL_HS_TOTAL - syncedGlobal),
    });
  }
);

export const POST = createHandler(
  { errorMessage: "Failed to import global HS codes" },
  async ({ session }) => {
    const denied = await checkPermissionForSession(session, "manage_hscodes");
    if (denied) return denied;

    const orgId = session.organizationId;
    const rows = getGlobalHsSeedRows(orgId);

    // Upgrade any previously imported 6-digit global codes (e.g. 6109.10) to 8-digit (6109.10.00)
    const existingRows = await prisma.hsCode.findMany({
      where: { organizationId: orgId },
      select: { id: true, code: true },
    });
    const existingSet = new Set(existingRows.map((r) => r.code));
    const upgrades = existingRows.filter((r) => /^\d{4}\.\d{2}$/.test(r.code.trim()));
    let upgraded = 0;
    for (const row of upgrades) {
      const target = `${row.code.trim()}.00`;
      if (existingSet.has(target)) continue;
      await prisma.hsCode.update({ where: { id: row.id }, data: { code: target } }).catch(() => {});
      existingSet.add(target);
      upgraded++;
    }

    let inserted = 0;

    for (let i = 0; i < rows.length; i += BATCH_SIZE) {
      const batch = rows.slice(i, i + BATCH_SIZE);
      const res = await prisma.hsCode.createMany({
        data: batch,
        skipDuplicates: true,
      });
      inserted += res.count;
    }

    const totalAfter = await prisma.hsCode.count({ where: { organizationId: orgId } });

    return ok({
      success: true,
      version: GLOBAL_HS_VERSION,
      totalGlobal: GLOBAL_HS_TOTAL,
      inserted,
      upgraded,
      alreadyPresent: Math.max(0, GLOBAL_HS_TOTAL - inserted - upgraded),
      totalAfter,
    });
  }
);
