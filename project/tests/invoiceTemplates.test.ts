import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { renderInvoiceHtml } from "../src/lib/accounts/invoiceHtml";

const baseInvoice = {
  id: 9090,
  invoiceNumber: "619210",
  status: "UNPAID",
  invoiceDate: "2026-12-27T00:00:00.000Z",
  totalAmount: 42184,
  fscCharges: 0,
  discount: 0,
  customer: {
    id: 2530,
    CompanyName: "We Custom Boxes",
    PersonName: "Muhammad Omer Naeem",
    Address: "Azeem Mansion, 5 Royal Park",
    City: "Lahore",
    Country: "PK",
  },
  shipment: {
    id: 4285,
    invoiceNumber: "619210",
    trackingId: "2869585994",
    destination: "US",
    origin: "PK",
    packaging: "Wpx",
    serviceType: "DHL Express Air",
    totalWeight: 6,
    totalPackages: 1,
    packages: JSON.stringify([
      { packageDescription: "Printed Material", amount: 1, weight: 6, length: 30, width: 25, height: 20, hsCode: "4911.9900", declaredValue: 45 },
    ]),
    calculatedValues: JSON.stringify({ total: 42184 }),
  },
};

const baseOrg = { name: "PSS Worldwide Express", slug: "pss-worldwide", currency: "PKR", website: "www.psswwe.com" };

describe("renderInvoiceHtml templates", () => {
  it("renders Format 1 (classic_barcode) with barcode and shipment table", async () => {
    const html = await renderInvoiceHtml({
      invoice: baseInvoice,
      org: baseOrg,
      hasFormData: false,
      printParam: null,
      supportEmail: "info@psswwe.com",
      supportPhone: "+92 300 0000000",
      supportAddress: "Lahore, PK",
      disclaimerFallback: "No cash accepted.",
      branding: {
        invoiceTemplate: "classic_barcode",
        invoicePrefix: "INV-",
        accentColor: "cyan",
        invoiceShowQr: true,
        invoiceShowTax: true,
        invoiceTaxLabel: "GST",
        invoiceTaxRate: "10%",
      },
    });
    assert.ok(html.includes("Payment Invoice"));
    assert.ok(html.includes("INV-619210"));
    assert.ok(html.includes("2869585994"));
    assert.ok(html.includes("GST (10%)"));
    assert.ok(html.includes("Scan to Track"));
    assert.ok(html.includes("<svg"));
  });

  it("renders Format 2 (modern_gradient) with indigo gradient banner and frosted status card", async () => {
    const html = await renderInvoiceHtml({
      invoice: baseInvoice,
      org: baseOrg,
      hasFormData: false,
      printParam: null,
      supportEmail: "info@psswwe.com",
      supportPhone: "+92 300 0000000",
      supportAddress: "Lahore, PK",
      disclaimerFallback: "No cash accepted.",
      branding: {
        invoiceTemplate: "modern_gradient",
        invoicePrefix: "INV-",
        accentColor: "indigo",
        invoiceShowBankDetails: true,
        invoicePaymentMethods: [
          { id: "pm-1", provider: "Bank Transfer", label: "Meezan Bank", accountTitle: "PSS", accountNumber: "PK00MEZN1234", enabled: true },
        ],
      },
    });
    assert.ok(html.includes("linear-gradient(125deg,#312e81"));
    assert.ok(html.includes("COMPANY / CARRIER".toUpperCase()) || html.includes("Company / Carrier"));
    assert.ok(html.includes("Meezan Bank"));
    assert.ok(html.includes("PK00MEZN1234"));
    assert.ok(html.includes("INV-619210"));
  });

  it("renders Combined Format 3 (hybrid_executive / Courier & Cargo Pro) with corridor, HS code, signature & watermark", async () => {
    const html = await renderInvoiceHtml({
      invoice: baseInvoice,
      org: baseOrg,
      hasFormData: false,
      printParam: null,
      supportEmail: "info@psswwe.com",
      supportPhone: "+92 300 0000000",
      supportAddress: "Lahore, PK",
      disclaimerFallback: "No cash accepted.",
      branding: {
        invoiceTemplate: "hybrid_executive",
        invoicePrefix: "AWB-",
        accentColor: "blue",
        invoiceShowSignature: true,
        invoiceShowWatermark: true,
      },
    });
    assert.ok(html.includes("Courier &amp; Air Cargo Payment Invoice"));
    assert.ok(html.includes("AWB-619210"));
    assert.ok(html.includes("4911.9900"));
    assert.ok(html.includes("Authorized Signature"));
    assert.ok(html.includes("UNPAID"));
  });

  it("escapes user-controlled fields against XSS", async () => {
    const html = await renderInvoiceHtml({
      invoice: { ...baseInvoice, note: '<script>alert("xss")</script>' },
      org: baseOrg,
      hasFormData: false,
      printParam: null,
      supportEmail: "info@psswwe.com",
      supportPhone: "+92 300 0000000",
      supportAddress: "Lahore, PK",
      disclaimerFallback: "Safe note",
      branding: { invoiceTemplate: "modern_gradient" },
    });
    assert.ok(!html.includes('<script>alert("xss")</script>'));
    assert.ok(html.includes("&lt;script&gt;"));
  });
});
