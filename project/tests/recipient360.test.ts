import { describe, expect, it } from "vitest";
import {
  buildRecipient360Analytics,
  evaluateProfileCompleteness,
  extractTransitDays,
  parseRemoteCompanies,
  resolvePeriodBounds,
  type RecipientInput,
  type RecipientShipmentInput,
} from "@/lib/recipients/recipient360";

const NOW = new Date("2026-12-30T12:00:00.000Z");

const baseRecipient: RecipientInput = {
  id: 42,
  CompanyName: "Acme Global Imports",
  PersonName: "Sarah Connor",
  Email: "sarah@acmeglobal.com",
  Phone: "+1 313 555 0199",
  Country: "US",
  State: "MI",
  City: "Algonac",
  Zip: "48001",
  Address: "123 Riverfront Blvd",
  isRemoteArea: false,
  remoteAreaCompanies: null,
  createdAt: "2025-01-10T00:00:00.000Z",
};

function makeShipment(overrides: Partial<RecipientShipmentInput> & { id: number }): RecipientShipmentInput {
  return {
    trackingId: `PSS-${overrides.id}`,
    invoiceNumber: `INV-${overrides.id}`,
    referenceNumber: `REF-${overrides.id}`,
    senderName: "Alpha Exports",
    recipientName: "Acme Global Imports",
    destination: "US",
    deliveryStatus: "Delivered",
    trackingStatus: "Delivered",
    invoiceStatus: "Paid",
    shippingMode: "Air",
    packaging: "Box",
    vendor: "DHL",
    serviceMode: "Express",
    weight: 10,
    totalWeight: 10,
    totalPackages: 2,
    amount: 2,
    declaredValue: 500,
    totalCost: 20000,
    cos: 14000,
    shipmentDate: "2026-12-15T08:00:00.000Z",
    createdAt: "2026-12-15T08:00:00.000Z",
    ...overrides,
  };
}

describe("parseRemoteCompanies", () => {
  it("parses JSON arrays, stringified arrays, plain strings, and deduplicates", () => {
    expect(parseRemoteCompanies(["DHL", "UPS", "dhl", "  FedEx "])).toEqual(["DHL", "UPS", "FedEx"]);
    expect(parseRemoteCompanies('["UPS","FedEx"]')).toEqual(["UPS", "FedEx"]);
    expect(parseRemoteCompanies("DHL, UPS, dhl")).toEqual(["DHL", "UPS"]);
    expect(parseRemoteCompanies("FedEx")).toEqual(["FedEx"]);
    expect(parseRemoteCompanies(null)).toEqual([]);
    expect(parseRemoteCompanies("   ")).toEqual([]);
  });
});

describe("evaluateProfileCompleteness", () => {
  it("scores 100 when every field is populated", () => {
    const result = evaluateProfileCompleteness(baseRecipient);
    expect(result.score).toBe(100);
    expect(result.completedCount).toBe(result.totalCount);
    expect(result.missingCritical).toEqual([]);
  });

  it("identifies missing critical delivery fields", () => {
    const result = evaluateProfileCompleteness({
      ...baseRecipient,
      Phone: "",
      Zip: "  ",
      State: "",
      Email: "",
    });
    expect(result.score).toBeLessThan(70);
    expect(result.missingCritical).toEqual(["Phone Number", "Postal / ZIP Code"]);
    expect(result.missingLabels).toContain("Email Address");
    expect(result.missingLabels).toContain("State / Province");
  });
});

describe("extractTransitDays", () => {
  it("computes earliest delivered transit days from tracking history", () => {
    const days = extractTransitDays({
      shipmentDate: "2026-12-01T00:00:00.000Z",
      deliveryStatus: "Delivered",
      trackingStatus: "Delivered",
      trackingStatusHistory: [
        { status: "In Transit", timestamp: "2026-12-02T00:00:00.000Z" },
        { status: "Delivered", timestamp: "2026-12-05T12:00:00.000Z" },
        { status: "Delivered", timestamp: "2026-12-06T00:00:00.000Z" },
      ],
    });
    expect(days).toBe(4.5);
  });

  it("returns null for malformed JSON or non-delivered entries", () => {
    expect(
      extractTransitDays({
        shipmentDate: "2026-12-01T00:00:00.000Z",
        deliveryStatus: "In Transit",
        trackingStatus: "In Transit",
        trackingStatusHistory: "{bad-json",
      })
    ).toBeNull();
    expect(
      extractTransitDays({
        shipmentDate: "2026-12-01T00:00:00.000Z",
        deliveryStatus: "Out for Delivery",
        trackingStatus: "Out for Delivery",
        trackingStatusHistory: [{ status: "Out for Delivery", timestamp: "2026-12-03T00:00:00.000Z" }],
      })
    ).toBeNull();
  });
});

describe("buildRecipient360Analytics", () => {
  it("handles a brand new recipient with zero shipments gracefully", () => {
    const res = buildRecipient360Analytics({
      recipient: { ...baseRecipient, Phone: "", Zip: "" },
      currency: "PKR",
      period: resolvePeriodBounds("12m", null, null, NOW),
      shipments: [],
      orgRank: null,
      orgRecipientCount: 15,
      orgTotalShipments: 120,
      now: NOW,
    });

    expect(res.health.tier).toBe("New");
    expect(res.health.segment).toBe("New");
    expect(res.kpis.totalShipments).toBe(0);
    expect(res.kpis.avgTransitDays).toBeNull();
    expect(res.kpis.shipmentSharePct).toBe(0);
    expect(res.insights.some((i) => i.id === "missing-address")).toBe(true);
    expect(res.timeSeries.length).toBeGreaterThanOrEqual(11);
  });

  it("computes KPIs, deltas, remote-area risk, senders, breakdowns, and insights", () => {
    const shipments: RecipientShipmentInput[] = [
      makeShipment({
        id: 1,
        senderName: "Alpha Exports",
        vendor: "DHL",
        totalCost: 30000,
        cos: 21000,
        weight: 12,
        totalWeight: 12,
        shipmentDate: "2026-12-20T00:00:00.000Z",
        trackingStatusHistory: [{ status: "Delivered", timestamp: "2026-12-24T00:00:00.000Z" }],
      }),
      makeShipment({
        id: 2,
        senderName: "Alpha Exports",
        vendor: "UPS",
        totalCost: 25000,
        cos: 18000,
        weight: 8,
        totalWeight: 8,
        shipmentDate: "2026-12-10T00:00:00.000Z",
        trackingStatusHistory: [{ status: "Delivered", timestamp: "2026-12-16T00:00:00.000Z" }],
      }),
      makeShipment({
        id: 3,
        senderName: "Alpha Exports",
        vendor: "FedEx",
        totalCost: 15000,
        cos: 12000,
        weight: 5,
        totalWeight: 5,
        deliveryStatus: "On Hold",
        trackingStatus: "On Hold",
        shipmentDate: "2026-12-05T00:00:00.000Z",
      }),
      makeShipment({
        id: 4,
        senderName: "Alpha Exports",
        vendor: "DHL",
        totalCost: 10000,
        cos: 7000,
        weight: 5,
        totalWeight: 5,
        shipmentDate: "2026-12-02T00:00:00.000Z",
      }),
      // Previous 30-day window shipment (Nov 2026)
      makeShipment({
        id: 5,
        senderName: "Beta Textiles",
        vendor: "DHL",
        totalCost: 40000,
        cos: 30000,
        weight: 15,
        totalWeight: 15,
        shipmentDate: "2026-11-15T00:00:00.000Z",
      }),
    ];

    const res = buildRecipient360Analytics({
      recipient: {
        ...baseRecipient,
        isRemoteArea: true,
        remoteAreaCompanies: JSON.stringify(["DHL", "UPS"]),
      },
      currency: "PKR",
      period: resolvePeriodBounds("30d", null, null, NOW),
      shipments,
      senderCustomerIdMap: new Map([["alpha exports", 7]]),
      orgRank: 2,
      orgRecipientCount: 40,
      orgTotalShipments: 50,
      now: NOW,
    });

    expect(res.kpis.totalShipments).toBe(4);
    expect(res.kpis.deliveredCount).toBe(3);
    expect(res.kpis.exceptionCount).toBe(1);
    expect(res.kpis.deliveryRatePct).toBe(75);
    expect(res.kpis.exceptionRatePct).toBe(25);
    expect(res.kpis.shippingValue).toBe(80000);
    expect(res.kpis.cost).toBe(58000);
    expect(res.kpis.grossProfit).toBe(22000);
    expect(res.kpis.totalWeightKg).toBe(30);
    expect(res.kpis.avgTransitDays).toBe(5);
    expect(res.kpis.fastestTransitDays).toBe(4);
    expect(res.kpis.slowestTransitDays).toBe(6);
    expect(res.kpis.orgRank).toBe(2);
    expect(res.kpis.shipmentSharePct).toBe(10); // 5 lifetime / 50 org total

    // Period-over-period delta: 4 vs 1 shipment = +300%; 80000 vs 40000 value = +100%
    expect(res.deltas.shipmentsPct).toBe(300);
    expect(res.deltas.shippingValuePct).toBe(100);
    expect(res.deltas.weightPct).toBe(100);

    // Senders mapped to Customer 360 id
    expect(res.senders).toHaveLength(1);
    expect(res.senders[0].customerId).toBe(7);
    expect(res.senders[0].sharePct).toBe(100);
    expect(res.senders[0].carriers).toEqual(["DHL", "FedEx", "UPS"]);

    // Remote area & insights
    expect(res.remoteArea).toEqual({ isRemoteArea: true, companies: ["DHL", "UPS"], count: 2 });
    expect(res.insights.some((i) => i.id === "remote-area" && i.severity === "critical")).toBe(true);
    expect(res.insights.some((i) => i.id === "exception-spike" && i.severity === "critical")).toBe(true);
    expect(res.insights.some((i) => i.id === "sender-concentration")).toBe(true);
    expect(res.health.segment).toBe("At Risk");
  });

  it("omits deltas for All Time window and flags dormant recipients", () => {
    const res = buildRecipient360Analytics({
      recipient: baseRecipient,
      currency: "USD",
      period: resolvePeriodBounds("all", null, null, NOW),
      shipments: [makeShipment({ id: 9, shipmentDate: "2026-06-01T00:00:00.000Z" })],
      orgRank: 1,
      orgRecipientCount: 1,
      orgTotalShipments: 1,
      now: NOW,
    });

    expect(res.deltas.shipmentsPct).toBeNull();
    expect(res.deltas.shippingValuePct).toBeNull();
    expect(res.health.segment).toBe("Dormant");
    expect(res.insights.some((i) => i.id === "dormant-recipient")).toBe(true);
  });
});
