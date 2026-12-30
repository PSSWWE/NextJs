import { prisma } from "@/lib/prisma";
import { createHandler, ok } from "@/lib/api/handler";
import {
  getPublicToolsFlags,
  PUBLIC_DUTY_TAX_KEY,
  PUBLIC_HS_CODE_KEY,
  PUBLIC_MID_CODE_KEY,
  PUBLIC_RATE_CALC_KEY,
  PUBLIC_REMOTE_AREA_KEY,
  PUBLIC_VOLUMETRIC_KEY,
} from "@/lib/publicToolsConfig";

export const GET = createHandler({ auth: "none" }, async () => {
  const flags = await getPublicToolsFlags();
  return ok(flags);
});

export const POST = createHandler(
  { auth: "superAdmin", errorMessage: "Failed to persist public tools setting" },
  async ({ req }) => {
    const body = await req.json().catch(() => ({}));
    const hasRemoteArea = typeof body?.remoteAreaEnabled === "boolean";
    const hasHsCode = typeof body?.hsCodeEnabled === "boolean";
    const hasVolumetric = typeof body?.volumetricEnabled === "boolean";
    const hasRateCalculator = typeof body?.rateCalculatorEnabled === "boolean";
    const hasMidCode = typeof body?.midCodeEnabled === "boolean";
    const hasDutyTax = typeof body?.dutyTaxEnabled === "boolean";

    if (hasRemoteArea) {
      const value = body.remoteAreaEnabled ? "true" : "false";
      await prisma.appSetting.upsert({
        where: { key: PUBLIC_REMOTE_AREA_KEY },
        create: { key: PUBLIC_REMOTE_AREA_KEY, value },
        update: { value },
      });
    }
    if (hasHsCode) {
      const value = body.hsCodeEnabled ? "true" : "false";
      await prisma.appSetting.upsert({
        where: { key: PUBLIC_HS_CODE_KEY },
        create: { key: PUBLIC_HS_CODE_KEY, value },
        update: { value },
      });
    }
    if (hasVolumetric) {
      const value = body.volumetricEnabled ? "true" : "false";
      await prisma.appSetting.upsert({
        where: { key: PUBLIC_VOLUMETRIC_KEY },
        create: { key: PUBLIC_VOLUMETRIC_KEY, value },
        update: { value },
      });
    }
    if (hasRateCalculator) {
      const value = body.rateCalculatorEnabled ? "true" : "false";
      await prisma.appSetting.upsert({
        where: { key: PUBLIC_RATE_CALC_KEY },
        create: { key: PUBLIC_RATE_CALC_KEY, value },
        update: { value },
      });
    }
    if (hasMidCode) {
      const value = body.midCodeEnabled ? "true" : "false";
      await prisma.appSetting.upsert({
        where: { key: PUBLIC_MID_CODE_KEY },
        create: { key: PUBLIC_MID_CODE_KEY, value },
        update: { value },
      });
    }
    if (hasDutyTax) {
      const value = body.dutyTaxEnabled ? "true" : "false";
      await prisma.appSetting.upsert({
        where: { key: PUBLIC_DUTY_TAX_KEY },
        create: { key: PUBLIC_DUTY_TAX_KEY, value },
        update: { value },
      });
    }

    const flags = await getPublicToolsFlags();
    return ok(flags);
  }
);
