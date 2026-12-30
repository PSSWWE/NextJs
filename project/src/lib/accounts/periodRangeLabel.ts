export interface PeriodLabelOption {
  value: string;
  label: string;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

export function parseYmdLocal(ymd: string | undefined | null): Date | null {
  if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return null;
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  if (
    Number.isNaN(dt.getTime()) ||
    dt.getFullYear() !== y ||
    dt.getMonth() !== m - 1 ||
    dt.getDate() !== d
  ) {
    return null;
  }
  return dt;
}

export function formatYmdLocal(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatCompactDateRange(
  startYmd?: string,
  endYmd?: string
): string | null {
  const s = parseYmdLocal(startYmd);
  const e = parseYmdLocal(endYmd);
  if (!s || !e) return null;
  const sDay = String(s.getDate()).padStart(2, "0");
  const eDay = String(e.getDate()).padStart(2, "0");
  const sMon = MONTHS[s.getMonth()];
  const eMon = MONTHS[e.getMonth()];
  if (s.getTime() === e.getTime()) {
    return `${sDay} ${sMon} ${s.getFullYear()}`;
  }
  if (s.getFullYear() === e.getFullYear()) {
    return `${sDay} ${sMon} – ${eDay} ${eMon} ${e.getFullYear()}`;
  }
  return `${sDay} ${sMon} ${s.getFullYear()} – ${eDay} ${eMon} ${e.getFullYear()}`;
}

export function computeInclusiveDaySpan(
  startYmd?: string,
  endYmd?: string
): number | null {
  const s = parseYmdLocal(startYmd);
  const e = parseYmdLocal(endYmd);
  if (!s || !e || s.getTime() > e.getTime()) return null;
  const diffMs =
    Date.UTC(e.getFullYear(), e.getMonth(), e.getDate()) -
    Date.UTC(s.getFullYear(), s.getMonth(), s.getDate());
  return Math.round(diffMs / 86_400_000) + 1;
}

export function resolveQuickShortcut(
  key: "today" | "7d" | "30d" | "90d" | "ytd",
  now: Date = new Date()
): { start: string; end: string } {
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (key === "today") {
    const d = formatYmdLocal(end);
    return { start: d, end: d };
  }
  if (key === "ytd") {
    return { start: formatYmdLocal(new Date(end.getFullYear(), 0, 1)), end: formatYmdLocal(end) };
  }
  const offsetDays = key === "7d" ? 6 : key === "30d" ? 29 : 89;
  const start = new Date(end.getFullYear(), end.getMonth(), end.getDate() - offsetDays);
  return { start: formatYmdLocal(start), end: formatYmdLocal(end) };
}

export function formatPeriodTriggerLabel(
  value: string,
  options: PeriodLabelOption[],
  customStartDate?: string,
  customEndDate?: string
): string {
  if (value === "custom") {
    return formatCompactDateRange(customStartDate, customEndDate) ?? "Custom Range";
  }
  return options.find((opt) => opt.value === value)?.label ?? "Select period";
}
