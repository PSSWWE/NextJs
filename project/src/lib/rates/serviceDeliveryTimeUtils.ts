export interface ParsedDeliveryWindow {
  transitLabel: string;
  minDays: number;
  maxDays: number;
}

export function normalizeServiceLookupKey(serviceName: string): string {
  return String(serviceName ?? "").trim().toLowerCase();
}

export function resolveServiceDeliveryTime(
  map: Record<string, string> | undefined,
  serviceName: string | null | undefined
): string | null {
  if (!map || !serviceName) return null;
  const direct = map[normalizeServiceLookupKey(serviceName)];
  return direct ? direct : null;
}

export function parseDeliveryTimeWindow(
  label: string | null | undefined
): ParsedDeliveryWindow | null {
  const trimmed = String(label ?? "").trim();
  if (!trimmed) return null;

  const lower = trimmed.toLowerCase();
  if (lower.includes("same day")) {
    return { transitLabel: trimmed, minDays: 0, maxDays: 1 };
  }
  if (lower.includes("next day") || lower.includes("overnight")) {
    return { transitLabel: trimmed, minDays: 1, maxDays: 1 };
  }

  const rangeMatch = trimmed.match(/(\d+)\s*(?:-|–|—|to)\s*(\d+)/i);
  if (rangeMatch) {
    const a = parseInt(rangeMatch[1], 10);
    const b = parseInt(rangeMatch[2], 10);
    if (Number.isFinite(a) && Number.isFinite(b)) {
      const isHours = /\b(?:hr|hrs|hour|hours)\b/i.test(trimmed);
      const min = Math.min(a, b);
      const max = Math.max(a, b);
      return {
        transitLabel: trimmed,
        minDays: isHours ? Math.max(0, Math.floor(min / 24)) : min,
        maxDays: isHours ? Math.max(1, Math.ceil(max / 24)) : max,
      };
    }
  }

  const singleMatch = trimmed.match(/(\d+)/);
  if (singleMatch) {
    const n = parseInt(singleMatch[1], 10);
    if (Number.isFinite(n)) {
      const isHours = /\b(?:hr|hrs|hour|hours)\b/i.test(trimmed);
      const days = isHours ? Math.max(1, Math.ceil(n / 24)) : n;
      return { transitLabel: trimmed, minDays: days, maxDays: days };
    }
  }

  return { transitLabel: trimmed, minDays: 99, maxDays: 99 };
}
