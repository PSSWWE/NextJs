import { describe, expect, it } from "vitest";
import {
  computeInclusiveDaySpan,
  formatCompactDateRange,
  formatPeriodTriggerLabel,
  parseYmdLocal,
  resolveQuickShortcut,
} from "@/lib/accounts/periodRangeLabel";
import { computeDateRangeForPeriod } from "@/lib/accounts/periodDateRange";
const SAMPLE_OPTIONS = [
  { value: "month", label: "This Month" },
  { value: "custom", label: "Custom Range" },
];

describe("PeriodRangePicker helpers", () => {
  it("parses valid local YYYY-MM-DD dates and rejects invalid calendar dates", () => {
    const dt = parseYmdLocal("2026-12-31");
    expect(dt).not.toBeNull();
    expect(dt?.getFullYear()).toBe(2026);
    expect(dt?.getMonth()).toBe(11);
    expect(dt?.getDate()).toBe(31);

    expect(parseYmdLocal("2026-02-31")).toBeNull();
    expect(parseYmdLocal("31-12-2026")).toBeNull();
    expect(parseYmdLocal("")).toBeNull();
  });

  it("formats compact single-day, same-year, and cross-year ranges", () => {
    expect(formatCompactDateRange("2026-12-31", "2026-12-31")).toBe("31 Dec 2026");
    expect(formatCompactDateRange("2026-12-01", "2026-12-31")).toBe("01 Dec – 31 Dec 2026");
    expect(formatCompactDateRange("2026-12-15", "2027-01-10")).toBe("15 Dec 2026 – 10 Jan 2027");
    expect(formatCompactDateRange("2026-12-01", "")).toBeNull();
  });

  it("computes inclusive day spans safely across DST and rejects reversed ranges", () => {
    expect(computeInclusiveDaySpan("2026-12-01", "2026-12-01")).toBe(1);
    expect(computeInclusiveDaySpan("2026-12-01", "2026-12-31")).toBe(31);
    expect(computeInclusiveDaySpan("2026-12-31", "2026-12-01")).toBeNull();
  });

  it("resolves quick shortcuts deterministically from reference date", () => {
    const ref = new Date(2026, 11, 31); // 31 Dec 2026
    expect(resolveQuickShortcut("today", ref)).toEqual({ start: "2026-12-31", end: "2026-12-31" });
    expect(resolveQuickShortcut("7d", ref)).toEqual({ start: "2026-12-25", end: "2026-12-31" });
    expect(resolveQuickShortcut("30d", ref)).toEqual({ start: "2026-12-02", end: "2026-12-31" });
    expect(resolveQuickShortcut("ytd", ref)).toEqual({ start: "2026-01-01", end: "2026-12-31" });
  });

  it("formats trigger labels without truncation", () => {
    expect(formatPeriodTriggerLabel("month", SAMPLE_OPTIONS)).toBe("This Month");
    expect(formatPeriodTriggerLabel("custom", SAMPLE_OPTIONS, "", "")).toBe("Custom Range");
    expect(
      formatPeriodTriggerLabel("custom", SAMPLE_OPTIONS, "2026-12-01", "2026-12-31")
    ).toBe("01 Dec – 31 Dec 2026");
  });

  it("parses custom ranges in periodDateRange as local calendar dates and rejects invalid dates", () => {
    const valid = computeDateRangeForPeriod("custom", "2026-12-01", "2026-12-31");
    expect(valid).toBeDefined();
    expect(valid?.from.getFullYear()).toBe(2026);
    expect(valid?.from.getMonth()).toBe(11);
    expect(valid?.from.getDate()).toBe(1);
    expect(valid?.from.getHours()).toBe(0);
    expect(valid?.to.getDate()).toBe(31);
    expect(valid?.to.getHours()).toBe(23);
    expect(computeDateRangeForPeriod("custom", "2026-02-31", "2026-03-05")).toBeUndefined();
  });
});
