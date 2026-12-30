import { prisma } from "@/lib/prisma";

export const PUBLIC_REMOTE_AREA_KEY = "public_remote_area_enabled";
export const PUBLIC_HS_CODE_KEY = "public_hs_code_enabled";
export const PUBLIC_VOLUMETRIC_KEY = "public_volumetric_enabled";
export const PUBLIC_RATE_CALC_KEY = "public_rate_calc_enabled";
export const PUBLIC_MID_CODE_KEY = "public_mid_code_enabled";
export const PUBLIC_DUTY_TAX_KEY = "public_duty_tax_enabled";

export interface PublicToolsFlags {
  remoteAreaEnabled: boolean;
  hsCodeEnabled: boolean;
  volumetricEnabled: boolean;
  rateCalculatorEnabled: boolean;
  midCodeEnabled: boolean;
  dutyTaxEnabled: boolean;
}

export async function getPublicToolsFlags(): Promise<PublicToolsFlags> {
  try {
    const [remoteAreaRow, hsCodeRow, volumetricRow, rateCalcRow, midCodeRow, dutyTaxRow] =
      await Promise.all([
        prisma.appSetting.findUnique({ where: { key: PUBLIC_REMOTE_AREA_KEY } }),
        prisma.appSetting.findUnique({ where: { key: PUBLIC_HS_CODE_KEY } }),
        prisma.appSetting.findUnique({ where: { key: PUBLIC_VOLUMETRIC_KEY } }),
        prisma.appSetting.findUnique({ where: { key: PUBLIC_RATE_CALC_KEY } }),
        prisma.appSetting.findUnique({ where: { key: PUBLIC_MID_CODE_KEY } }),
        prisma.appSetting.findUnique({ where: { key: PUBLIC_DUTY_TAX_KEY } }),
      ]);

    return {
      remoteAreaEnabled: remoteAreaRow?.value === "true",
      hsCodeEnabled: hsCodeRow?.value === "true",
      volumetricEnabled: volumetricRow?.value === "true",
      rateCalculatorEnabled: rateCalcRow?.value === "true",
      midCodeEnabled: midCodeRow?.value === "true",
      dutyTaxEnabled: dutyTaxRow?.value === "true",
    };
  } catch (e) {
    console.error("getPublicToolsFlags error", e);
    return {
      remoteAreaEnabled: false,
      hsCodeEnabled: false,
      volumetricEnabled: false,
      rateCalculatorEnabled: false,
      midCodeEnabled: false,
      dutyTaxEnabled: false,
    };
  }
}

export async function resolvePublicCatalogOrgId(
  kind: "remoteArea" | "hsCode" | "rateCalculator"
): Promise<number | null> {
  const envRaw = process.env.PUBLIC_CATALOG_ORG_ID;
  if (envRaw && /^\d+$/.test(envRaw.trim())) {
    const parsed = parseInt(envRaw.trim(), 10);
    if (parsed > 0) return parsed;
  }

  if (kind === "remoteArea") {
    const groups = await prisma.remoteArea.groupBy({
      by: ["organizationId"],
      _count: { _all: true },
    });
    if (groups.length === 0) return null;
    groups.sort((a, b) => b._count._all - a._count._all || a.organizationId - b.organizationId);
    return groups[0].organizationId;
  }

  if (kind === "rateCalculator") {
    const groups = await prisma.rate.groupBy({
      by: ["organizationId"],
      _count: { _all: true },
    });
    if (groups.length === 0) return null;
    groups.sort((a, b) => b._count._all - a._count._all || a.organizationId - b.organizationId);
    return groups[0].organizationId;
  }

  const groups = await prisma.hsCode.groupBy({
    by: ["organizationId"],
    where: { active: true },
    _count: { _all: true },
  });
  if (groups.length === 0) return null;
  groups.sort((a, b) => b._count._all - a._count._all || a.organizationId - b.organizationId);
  return groups[0].organizationId;
}
