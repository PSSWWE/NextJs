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
      alreadyPresent: Math.max(0, GLOBAL_HS_TOTAL - inserted),
      totalAfter,
    });
  }
);
