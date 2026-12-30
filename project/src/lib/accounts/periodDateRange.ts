import { formatYmdLocal, parseYmdLocal } from "@/lib/accounts/periodRangeLabel";

export type AccountsPeriodType =
  | "month"
  | "last3month"
  | "last6month"
  | "year"
  | "financialyear"
  | "custom";

export type PeriodPreset =
  | "month"
  | "last3month"
  | "last6month"
  | "last12month"
  | "year"
  | "financialyear"
  | "all"
  | "custom";

/**
 * Pure date range for accounts transaction filters (customer/vendor pages).
 * Used so period + dates update in one batch; avoids fetch-with-stale-dates races.
 */
export function computeDateRangeForPeriod(
  periodType: AccountsPeriodType,
  customStartDate: string,
  customEndDate: string
): { from: Date; to: Date } | undefined {
  const now = new Date();
  let startDate: Date;
  const endDate: Date = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1
  );

  switch (periodType) {
    case "month":
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
      break;
    case "last3month":
      startDate = new Date(now.getFullYear(), now.getMonth() - 2, 1);
      break;
    case "last6month":
      startDate = new Date(now.getFullYear(), now.getMonth() - 5, 1);
      break;
    case "year":
      startDate = new Date(now.getFullYear(), now.getMonth() - 11, 1);
      break;
    case "financialyear":
      startDate =
        now.getMonth() >= 6
          ? new Date(now.getFullYear(), 6, 1)
          : new Date(now.getFullYear() - 1, 6, 1);
      break;
    case "custom": {
      const from = parseYmdLocal(customStartDate);
      const endLocal = parseYmdLocal(customEndDate);
      if (!from || !endLocal) {
        return undefined;
      }
      from.setHours(0, 0, 0, 0);
      const to = new Date(
        endLocal.getFullYear(),
        endLocal.getMonth(),
        endLocal.getDate(),
        23,
        59,
        59,
        999
      );
      return { from, to };
    }
    default:
      startDate = new Date(now.getFullYear(), now.getMonth() - 2, 1);
  }

  return { from: startDate, to: endDate };
}

/**
 * Resolve a period preset into `YYYY-MM-DD` start/end strings for dashboard filters.
 * Returns empty strings for `"all"` and `"custom"` so callers can leave date inputs blank or custom.
 */
export function resolvePeriodDateRange(
  period: string,
  options: { endOfMonth?: boolean; now?: Date } = {}
): { startDate: string; endDate: string } {
  if (period === "all" || period === "custom") {
    return { startDate: "", endDate: "" };
  }

  const now = options.now ?? new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const end = options.endOfMonth
    ? new Date(year, month + 1, 0)
    : new Date(year, month, now.getDate());

  let start: Date;
  switch (period) {
    case "month":
      start = new Date(year, month, 1);
      break;
    case "last3month":
      start = new Date(year, month - 2, 1);
      break;
    case "last6month":
      start = new Date(year, month - 5, 1);
      break;
    case "last12month":
    case "year":
      start = new Date(year, month - 11, 1);
      break;
    case "financialyear":
      start = month >= 6 ? new Date(year, 6, 1) : new Date(year - 1, 6, 1);
      break;
    default:
      start = new Date(year, month - 2, 1);
  }

  return { startDate: formatYmdLocal(start), endDate: formatYmdLocal(end) };
}

/**
 * Split a `YYYY-MM-DD` date range into sequential monthly or quarterly sub-periods
 * (used by comparative Income Statement / Balance Sheet / multi-period tables).
 */
export function generateSubPeriods(
  startDate: string,
  endDate: string,
  granularity: "monthly" | "quarterly"
): Array<{ label: string; startDate: string; endDate: string }> {
  const start = parseYmdLocal(startDate);
  const end = parseYmdLocal(endDate);
  if (!start || !end || start.getTime() > end.getTime()) return [];

  const result: Array<{ label: string; startDate: string; endDate: string }> = [];
  const stepMonths = granularity === "quarterly" ? 3 : 1;

  let cursor =
    granularity === "quarterly"
      ? new Date(start.getFullYear(), Math.floor(start.getMonth() / 3) * 3, 1)
      : new Date(start.getFullYear(), start.getMonth(), 1);

  while (cursor.getTime() <= end.getTime() && result.length < 120) {
    const periodEnd = new Date(
      cursor.getFullYear(),
      cursor.getMonth() + stepMonths,
      0
    );
    const clampedStart = cursor.getTime() < start.getTime() ? start : cursor;
    const clampedEnd = periodEnd.getTime() > end.getTime() ? end : periodEnd;

    const label =
      granularity === "quarterly"
        ? `Q${Math.floor(cursor.getMonth() / 3) + 1} ${cursor.getFullYear()}`
        : cursor.toLocaleDateString("en-US", { month: "short", year: "numeric" });

    result.push({
      label,
      startDate: formatYmdLocal(clampedStart),
      endDate: formatYmdLocal(clampedEnd),
    });

    cursor = new Date(cursor.getFullYear(), cursor.getMonth() + stepMonths, 1);
  }

  return result;
}
