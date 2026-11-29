export type PlanLimitsForChecklist = {
  maxShipmentsPerMonth?: number;
  maxUsers?: number;
  maxBranches?: number;
  trialDays?: number;
};

/**
 * Keeps numeric limits inside `features.featuresList` (shipments/month, users,
 * branches, trial days) synchronized with the plan's authoritative DB columns
 * and settings so stale text in `featuresList` never diverges from SaaS Admin.
 */
export function syncPlanFeaturesList(
  rawList: unknown,
  opts: PlanLimitsForChecklist
): string[] {
  if (!Array.isArray(rawList)) return [];

  return rawList
    .map((item) => String(item).trim())
    .filter(Boolean)
    .map((line) => {
      if (
        typeof opts.maxShipmentsPerMonth === "number" &&
        Number.isFinite(opts.maxShipmentsPerMonth) &&
        opts.maxShipmentsPerMonth > 0 &&
        /^\s*(up\s+to\s+)?\d[\d,]*\s+shipments?\b/i.test(line)
      ) {
        const suffixMatch = line.match(/shipments?(.*)$/i);
        const suffix = suffixMatch?.[1] ?? "/month";
        return `${opts.maxShipmentsPerMonth} Shipments${suffix}`;
      }

      if (
        typeof opts.maxUsers === "number" &&
        Number.isFinite(opts.maxUsers) &&
        opts.maxUsers > 0 &&
        /^\s*(up\s+to\s+)?\d[\d,]*\s+users?(\s+limit)?\s*$/i.test(line)
      ) {
        const hasLimit = /\blimit\b/i.test(line);
        const unit = opts.maxUsers === 1 ? "User" : "Users";
        return `${opts.maxUsers} ${unit}${hasLimit ? " limit" : ""}`;
      }

      if (
        typeof opts.maxBranches === "number" &&
        Number.isFinite(opts.maxBranches) &&
        opts.maxBranches > 0 &&
        /^\s*(up\s+to\s+)?\d[\d,]*\s+branch(es)?(\s+limit)?\s*$/i.test(line)
      ) {
        const hasLimit = /\blimit\b/i.test(line);
        const unit = opts.maxBranches === 1 ? "Branch" : "Branches";
        return `${opts.maxBranches} ${unit}${hasLimit ? " limit" : ""}`;
      }

      if (
        typeof opts.trialDays === "number" &&
        Number.isFinite(opts.trialDays) &&
        opts.trialDays > 0 &&
        /^\s*\d+\s*[- ]?\s*days?\s+(free\s+trial|access)\s*$/i.test(line)
      ) {
        const tailMatch = line.match(/days?\s+(free\s+trial|access)\s*$/i);
        const rawTail = tailMatch?.[1] ?? "Free Trial";
        const formattedTail = rawTail.replace(/\b\w/g, (c) => c.toUpperCase());
        return `${opts.trialDays} Days ${formattedTail}`;
      }

      return line;
    });
}
