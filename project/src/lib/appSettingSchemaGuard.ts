let confirmedLongText = false;
let lastFailedCheckAt = 0;
let inflight: Promise<boolean> | null = null;

const RETRY_INTERVAL_MS = 60_000;

export function resetAppSettingSchemaGuardCache(): void {
  confirmedLongText = false;
  lastFailedCheckAt = 0;
  inflight = null;
}

/**
 * Ensures `AppSetting.value` is widened beyond VARCHAR(191) (to LONGTEXT) in
 * MySQL when deployments ship schema changes before `prisma migrate deploy`
 * has been executed. Without this, JSON configs > 191 chars (such as
 * carrier API credentials) are either rejected (P2000) or silently truncated
 * and reset to defaults on JSON.parse failure.
 */
export async function ensureAppSettingValueLongText(prismaClient: {
  $queryRawUnsafe?: <T = unknown>(query: string) => Promise<T>;
  $executeRawUnsafe?: (query: string) => Promise<unknown>;
}): Promise<boolean> {
  if (confirmedLongText) return true;
  if (
    typeof prismaClient?.$queryRawUnsafe !== "function" ||
    typeof prismaClient?.$executeRawUnsafe !== "function"
  ) {
    return false;
  }
  if (lastFailedCheckAt && Date.now() - lastFailedCheckAt < RETRY_INTERVAL_MS) {
    return false;
  }
  if (inflight) return inflight;

  inflight = (async () => {
    try {
      const rows = await prismaClient.$queryRawUnsafe!<
        Array<{ dataType?: string; DATA_TYPE?: string }>
      >(
        "SELECT DATA_TYPE AS dataType FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'AppSetting' AND COLUMN_NAME = 'value'"
      );
      const dataType = String(
        rows?.[0]?.dataType ?? rows?.[0]?.DATA_TYPE ?? ""
      )
        .trim()
        .toLowerCase();

      if (
        dataType === "longtext" ||
        dataType === "mediumtext" ||
        dataType === "text"
      ) {
        confirmedLongText = true;
        lastFailedCheckAt = 0;
        return true;
      }

      if (!dataType) {
        lastFailedCheckAt = Date.now();
        return false;
      }

      await prismaClient.$executeRawUnsafe!(
        "ALTER TABLE `AppSetting` MODIFY COLUMN `value` LONGTEXT NOT NULL"
      );
      confirmedLongText = true;
      lastFailedCheckAt = 0;
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(
        "[appSettingSchemaGuard] Unable to widen AppSetting.value:",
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
