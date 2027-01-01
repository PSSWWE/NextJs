import { describe, expect, it, beforeEach } from "vitest";
import {
  ensureAppSettingValueLongText,
  resetAppSettingSchemaGuardCache,
} from "@/lib/appSettingSchemaGuard";
import {
  BUILTIN_CARRIERS,
  clearAutoSyncThrottle,
  detectCarrierForShipment,
  fetchCarrierTracking,
  invalidatePlatformCarriersCache,
  listPublicPlatformCarriers,
  maybeAutoSyncShipmentOnRead,
  savePlatformCarrierConfig,
  syncActiveShipmentsAllCarriers,
  syncShipmentWithPlatformCarrier,
  type PlatformCarrierConfig,
} from "@/lib/carriers/carrierRegistry";

const mkCfg = (
  id: string,
  overrides: Partial<PlatformCarrierConfig> = {}
): PlatformCarrierConfig => {
  const builtin = BUILTIN_CARRIERS[id as keyof typeof BUILTIN_CARRIERS];
  return {
    id,
    isCustom: !builtin,
    name: builtin?.name ?? "Custom Carrier",
    description: builtin?.description ?? "",
    enabled: true,
    sandbox: true,
    apiKey: "test-key",
    apiSecret: "test-secret",
    accountNumber: "123456",
    matchKeywords: builtin?.matchKeywords ?? [],
    trackingUrlTemplate: "",
    sandboxUrlTemplate: "",
    authHeaderName: "Authorization",
    authPrefix: "Bearer ",
    needsSecret: builtin?.needsSecret ?? false,
    keyLabel: builtin?.keyLabel ?? "API KEY",
    accountLabel: builtin?.accountLabel ?? "ACCOUNT NUMBER",
    howToConfigure: builtin?.howToConfigure ?? [],
    ...overrides,
  };
};

describe("detectCarrierForShipment", () => {
  const carriers = [
    mkCfg("dhl"),
    mkCfg("fedex"),
    mkCfg("ups"),
    mkCfg("usps"),
    mkCfg("custom:dpd-uk", { name: "DPD UK", matchKeywords: ["DPD"] }),
  ];

  it("matches built-in carriers, 1Z UPS heuristic, and custom keyword overrides", () => {
    expect(detectCarrierForShipment({ serviceMode: "DHL_LHE" }, carriers)?.id).toBe("dhl");
    expect(detectCarrierForShipment({ vendor: "FedEx Priority" }, carriers)?.id).toBe("fedex");
    expect(detectCarrierForShipment({ trackingId: "1Z999AA10123456784" }, carriers)?.id).toBe("ups");
    expect(detectCarrierForShipment({ serviceMode: "USPS" }, carriers)?.id).toBe("usps");
    expect(detectCarrierForShipment({ serviceMode: "DPD_LHR" }, carriers)?.id).toBe("custom:dpd-uk");
    expect(detectCarrierForShipment({ serviceMode: "UNKNOWN" }, carriers)).toBeNull();
  });
});

describe("fetchCarrierTracking adapters", () => {
  it("parses FedEx OAuth + Track API v1 response", async () => {
    const mockFetch = async (url: string | URL | Request) => {
      const u = String(url);
      if (u.includes("/oauth/token")) {
        return new Response(JSON.stringify({ access_token: "fx-tok", expires_in: 3600 }), { status: 200 });
      }
      return new Response(
        JSON.stringify({
          output: {
            completeTrackResults: [
              {
                trackResults: [
                  {
                    serviceDetail: { description: "FedEx International Priority" },
                    latestStatusDetail: { description: "Delivered" },
                    scanEvents: [
                      {
                        date: "2026-12-22T12:00:00Z",
                        derivedStatusCode: "DL",
                        eventDescription: "Delivered",
                        scanLocation: { city: "New York", stateOrProvinceCode: "NY", countryCode: "US" },
                      },
                      {
                        date: "2026-12-20T09:00:00Z",
                        derivedStatusCode: "PU",
                        eventDescription: "Picked up",
                        scanLocation: { city: "Lahore", countryCode: "PK" },
                      },
                    ],
                  },
                ],
              },
            ],
          },
        }),
        { status: 200 }
      );
    };

    const res = await fetchCarrierTracking(mkCfg("fedex"), "777712345678", mockFetch as typeof fetch);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.events.map((e) => e.status)).toEqual(["Picked Up", "Delivered"]);
      expect(res.events[1].location).toBe("New York, NY, US");
    }
  });

  it("parses UPS OAuth + Track API v1 response", async () => {
    const mockFetch = async (url: string | URL | Request) => {
      const u = String(url);
      if (u.includes("/oauth/token")) {
        return new Response(JSON.stringify({ access_token: "ups-tok", expires_in: 3600 }), { status: 200 });
      }
      return new Response(
        JSON.stringify({
          trackResponse: {
            shipment: [
              {
                package: [
                  {
                    service: { description: "UPS Worldwide Saver" },
                    currentStatus: { description: "Delivered" },
                    activity: [
                      {
                        date: "20261224",
                        time: "143000",
                        status: { type: "D", description: "Delivered" },
                        location: { address: { city: "London", countryCode: "GB" } },
                      },
                    ],
                  },
                ],
              },
            ],
          },
        }),
        { status: 200 }
      );
    };

    const res = await fetchCarrierTracking(mkCfg("ups"), "1Z999AA10123456784", mockFetch as typeof fetch);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.events.length).toBe(1);
      expect(res.events[0].status).toBe("Delivered");
      expect(res.events[0].location).toBe("London, GB");
    }
  });

  it("parses Custom REST carrier JSON response with auth header", async () => {
    let seenAuth = "";
    const mockFetch = async (_url: string | URL | Request, init?: RequestInit) => {
      const h = init?.headers as Record<string, string> | undefined;
      seenAuth = h?.["X-Custom-Key"] ?? "";
      return new Response(
        JSON.stringify({
          events: [
            { timestamp: "2026-12-21T10:00:00Z", status: "In transit", location: "Dubai, AE" },
          ],
        }),
        { status: 200 }
      );
    };

    const cfg = mkCfg("custom:skynet", {
      name: "Skynet",
      trackingUrlTemplate: "https://api.example.com/track/{trackingNumber}",
      authHeaderName: "X-Custom-Key",
      authPrefix: "",
      apiKey: "secret-123",
    });
    const res = await fetchCarrierTracking(cfg, "SN123", mockFetch as typeof fetch);
    expect(seenAuth).toBe("secret-123");
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.events[0].status).toBe("In Transit");
  });
});

function createMockAppSettingPrisma(initialDataType = "varchar") {
  const store = new Map<string, string>();
  const executed: string[] = [];
  let dataType = initialDataType;
  return {
    store,
    executed,
    $queryRawUnsafe: async () => [{ dataType }],
    $executeRawUnsafe: async (sql: string) => {
      executed.push(sql);
      if (/MODIFY COLUMN `value` LONGTEXT/i.test(sql)) {
        dataType = "longtext";
      }
      return 0;
    },
    appSetting: {
      findUnique: async ({ where }: { where: { key: string } }) => {
        const value = store.get(where.key);
        return value !== undefined ? { key: where.key, value } : null;
      },
      findMany: async ({ where }: { where?: { key?: { startsWith?: string } } }) => {
        const prefix = where?.key?.startsWith ?? "";
        return Array.from(store.entries())
          .filter(([key]) => key.startsWith(prefix))
          .map(([key, value]) => ({ key, value }));
      },
      upsert: async ({
        where,
        update,
        create,
      }: {
        where: { key: string };
        update: { value: string };
        create: { key: string; value: string };
      }) => {
        const value = store.has(where.key) ? update.value : create.value;
        store.set(where.key, value);
        return { key: where.key, value };
      },
      deleteMany: async ({ where }: { where: { key: string } }) => {
        const existed = store.delete(where.key);
        return { count: existed ? 1 : 0 };
      },
    },
  };
}

describe("savePlatformCarrierConfig & AppSetting schema guard", () => {
  beforeEach(() => {
    invalidatePlatformCarriersCache();
    resetAppSettingSchemaGuardCache();
  });

  it("widens VARCHAR AppSetting.value to LONGTEXT once and skips ALTER when already wide", async () => {
    const varcharPrisma = createMockAppSettingPrisma("varchar");
    expect(await ensureAppSettingValueLongText(varcharPrisma)).toBe(true);
    expect(varcharPrisma.executed).toHaveLength(1);
    expect(varcharPrisma.executed[0]).toContain("LONGTEXT");
    expect(await ensureAppSettingValueLongText(varcharPrisma)).toBe(true);
    expect(varcharPrisma.executed).toHaveLength(1);

    resetAppSettingSchemaGuardCache();
    const longTextPrisma = createMockAppSettingPrisma("longtext");
    expect(await ensureAppSettingValueLongText(longTextPrisma)).toBe(true);
    expect(longTextPrisma.executed).toHaveLength(0);
  });

  it("stores compact built-in DHL config (<191 chars) and restores metadata on read", async () => {
    const mockPrisma = createMockAppSettingPrisma("varchar");
    const saved = await savePlatformCarrierConfig(mockPrisma, {
      id: "dhl",
      enabled: true,
      sandbox: false,
      apiKey: "AbCdEfGhIjKlMnOpQrStUvWxYz123456",
      accountNumber: "1234567890",
    });

    const raw = mockPrisma.store.get("platform:carrier:dhl");
    expect(raw).toBeDefined();
    expect(raw!.length).toBeLessThan(191);
    expect(mockPrisma.executed).toHaveLength(1);
    expect(saved.configured).toBe(true);
    expect(saved.enabled).toBe(true);
    expect(saved.sandbox).toBe(false);
    expect(saved.accountNumber).toBe("1234567890");
    expect(saved.maskedKey).toBe("AbCd••••3456");
    expect(saved.name).toBe("DHL Express");
    expect(saved.matchKeywords).toEqual(["DHL"]);

    const loaded = await listPublicPlatformCarriers(mockPrisma, { fresh: true });
    const dhl = loaded.find((c) => c.id === "dhl");
    expect(dhl?.configured).toBe(true);
    expect(dhl?.enabled).toBe(true);
    expect(dhl?.sandbox).toBe(false);
    expect(dhl?.accountNumber).toBe("1234567890");
  });

  it("bypasses stale in-memory cache when fresh: true is requested", async () => {
    const mockPrisma = createMockAppSettingPrisma("longtext");
    const initial = await listPublicPlatformCarriers(mockPrisma);
    expect(initial.find((c) => c.id === "dhl")?.configured).toBe(false);

    // Simulate another serverless instance updating the database directly
    mockPrisma.store.set(
      "platform:carrier:dhl",
      JSON.stringify({
        enabled: true,
        sandbox: false,
        apiKey: "LiveKey999999999999",
        accountNumber: "987654321",
      })
    );

    const stale = await listPublicPlatformCarriers(mockPrisma);
    expect(stale.find((c) => c.id === "dhl")?.configured).toBe(false);

    const fresh = await listPublicPlatformCarriers(mockPrisma, { fresh: true });
    const dhl = fresh.find((c) => c.id === "dhl");
    expect(dhl?.configured).toBe(true);
    expect(dhl?.accountNumber).toBe("987654321");
  });

  it("preserves custom carrier URL templates, auth headers, and keywords", async () => {
    const mockPrisma = createMockAppSettingPrisma("longtext");
    const saved = await savePlatformCarrierConfig(mockPrisma, {
      name: "Skynet Worldwide",
      enabled: true,
      sandbox: false,
      apiKey: "custom-token-abc",
      trackingUrlTemplate: "https://api.example.com/v2/shipments/{trackingNumber}/tracking",
      authHeaderName: "X-API-Key",
      authPrefix: "",
      matchKeywords: ["skynet", "sky"],
    });

    expect(saved.id).toBe("custom:skynet-worldwide");
    expect(saved.configured).toBe(true);
    expect(saved.trackingUrlTemplate).toBe("https://api.example.com/v2/shipments/{trackingNumber}/tracking");
    expect(saved.authHeaderName).toBe("X-API-Key");
    expect(saved.authPrefix).toBe("");
    expect(saved.matchKeywords).toEqual(["SKYNET", "SKY"]);
  });

  it("auto-syncs when deliveryStatus is Delivered but trackingStatus is not yet Delivered", async () => {
    clearAutoSyncThrottle();
    let carrierReads = 0;
    const mockPrisma = {
      appSetting: {
        findMany: async () => {
          carrierReads++;
          return [];
        },
      },
    };

    const bothDelivered = await maybeAutoSyncShipmentOnRead(mockPrisma, {
      id: 101,
      organizationId: 1,
      trackingId: "2869585994",
      serviceMode: "DHL_PK",
      trackingStatus: "Delivered",
      deliveryStatus: "Delivered",
      shipmentDate: new Date(),
    });
    expect(bothDelivered).toBeNull();
    expect(carrierReads).toBe(0);

    await maybeAutoSyncShipmentOnRead(mockPrisma, {
      id: 102,
      organizationId: 1,
      trackingId: "2869585994",
      serviceMode: "DHL_PK",
      trackingStatus: "Picked Up",
      deliveryStatus: "Delivered",
      shipmentDate: new Date(),
    });
    expect(carrierReads).toBe(1);
  });

  it("stops sync paths immediately when carrier is disabled in DB despite warm cache", async () => {
    clearAutoSyncThrottle();
    const store = new Map<string, string>([
      [
        "platform:carrier:dhl",
        JSON.stringify({
          enabled: true,
          sandbox: false,
          apiKey: "LiveKey1234567890",
        }),
      ],
    ]);
    const mockPrisma = {
      appSetting: {
        findMany: async () =>
          Array.from(store.entries()).map(([key, value]) => ({ key, value })),
      },
      shipment: {
        findFirst: async () => ({
          id: 201,
          organizationId: 1,
          trackingId: "2869585994",
          serviceMode: "DHL_PK",
          trackingStatus: "Picked Up",
          deliveryStatus: "Pending",
          trackingStatusHistory: [],
        }),
        findMany: async () => [],
      },
    };

    // Warm the in-memory cache with enabled: true (simulating another serverless instance)
    const warm = await listPublicPlatformCarriers(mockPrisma);
    expect(warm.find((c) => c.id === "dhl")?.enabled).toBe(true);

    // Disable DHL in DB directly without invalidating this instance's cache
    store.set(
      "platform:carrier:dhl",
      JSON.stringify({
        enabled: false,
        sandbox: false,
        apiKey: "LiveKey1234567890",
      })
    );

    const manual = await syncShipmentWithPlatformCarrier(mockPrisma, 1, 201);
    expect(manual.ok).toBe(false);
    if (!manual.ok) expect(manual.code).toBe("CARRIER_NOT_ENABLED");

    const bulk = await syncActiveShipmentsAllCarriers(mockPrisma);
    expect(bulk.carriersEnabled).toBe(0);

    const auto = await maybeAutoSyncShipmentOnRead(mockPrisma, {
      id: 202,
      organizationId: 1,
      trackingId: "2869585994",
      serviceMode: "DHL_PK",
      trackingStatus: "Picked Up",
      deliveryStatus: "Pending",
      shipmentDate: new Date(),
    });
    expect(auto).toBeNull();
  });
});
