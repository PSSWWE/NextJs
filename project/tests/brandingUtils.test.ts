import assert from "node:assert/strict";
import { describe, it } from "vitest";
import {
  computeSampleInvoiceTotals,
  escapeHtml,
  generateBarcodeBars,
  getAccentPreset,
  getInvoiceTemplateMeta,
  INVOICE_TEMPLATES,
  parseTaxRatePct,
  validatePaymentMethod,
} from "../src/lib/brandingUtils";

describe("brandingUtils", () => {
  it("exposes the 3 combined payment invoice templates and falls back safely", () => {
    assert.equal(INVOICE_TEMPLATES.length, 3);
    assert.deepEqual(
      INVOICE_TEMPLATES.map((t) => t.id),
      ["classic_barcode", "modern_gradient", "hybrid_executive"]
    );
    assert.equal(getInvoiceTemplateMeta("modern_gradient").id, "modern_gradient");
    assert.equal(getInvoiceTemplateMeta("hybrid_executive").id, "hybrid_executive");
    assert.equal(getInvoiceTemplateMeta("unknown_legacy").id, "classic_barcode");
  });

  it("resolves accent presets with safe fallback", () => {
    assert.equal(getAccentPreset("emerald").hex, "#059669");
    assert.equal(getAccentPreset("nope").value, "blue");
  });

  it("generates deterministic SVG barcode bars", () => {
    const bc = generateBarcodeBars("619210");
    assert.ok(bc.bars.length > 10);
    assert.ok(bc.width > 40);
    assert.deepEqual(bc, generateBarcodeBars("619210"));
  });

  it("parses and clamps tax rates and computes totals", () => {
    assert.equal(parseTaxRatePct("16%"), 16);
    assert.equal(parseTaxRatePct(" 5.5 "), 5.5);
    assert.equal(parseTaxRatePct("-3%"), 0);
    assert.equal(parseTaxRatePct("150"), 100);

    const totals = computeSampleInvoiceTotals(1000, "16%");
    assert.equal(totals.subtotal, 1000);
    assert.equal(totals.tax, 160);
    assert.equal(totals.total, 1160);
  });

  it("validates payment method configuration", () => {
    const pmOk = validatePaymentMethod({
      provider: "JazzCash",
      label: "JazzCash Wallet",
      accountTitle: "PSS Logistics",
      accountNumber: "03001234567",
      enabled: true,
    });
    assert.equal(pmOk.ok, true);
    assert.equal(validatePaymentMethod({ provider: "", accountTitle: "A", accountNumber: "1" }).ok, false);
    assert.equal(validatePaymentMethod({ provider: "Bank", accountTitle: "", accountNumber: "1" }).ok, false);
    assert.equal(validatePaymentMethod({ provider: "Bank", accountTitle: "A", accountNumber: "" }).ok, false);
  });

  it("escapes HTML safely", () => {
    assert.equal(escapeHtml('<script>"x"</script>'), "&lt;script&gt;&quot;x&quot;&lt;/script&gt;");
  });
});
