import assert from "node:assert/strict";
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

assert.equal(INVOICE_TEMPLATES.length, 3);
assert.deepEqual(
  INVOICE_TEMPLATES.map((t) => t.id),
  ["classic_barcode", "modern_gradient", "hybrid_executive"]
);
assert.equal(getInvoiceTemplateMeta("modern_gradient").id, "modern_gradient");
assert.equal(getInvoiceTemplateMeta("hybrid_executive").id, "hybrid_executive");
assert.equal(getInvoiceTemplateMeta("unknown_legacy").id, "classic_barcode");
assert.equal(getAccentPreset("emerald").hex, "#059669");
assert.equal(getAccentPreset("nope").value, "blue");

const bc = generateBarcodeBars("619210");
assert.ok(bc.bars.length > 10);
assert.ok(bc.width > 40);
assert.deepEqual(bc, generateBarcodeBars("619210"));

assert.equal(parseTaxRatePct("16%"), 16);
assert.equal(parseTaxRatePct(" 5.5 "), 5.5);
assert.equal(parseTaxRatePct("-3%"), 0);
assert.equal(parseTaxRatePct("150"), 100);

const totals = computeSampleInvoiceTotals(1000, "16%");
assert.equal(totals.subtotal, 1000);
assert.equal(totals.tax, 160);
assert.equal(totals.total, 1160);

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

assert.equal(escapeHtml('<script>"x"</script>'), "&lt;script&gt;&quot;x&quot;&lt;/script&gt;");

console.log("ALL_BRANDING_UTILS_ASSERTIONS_PASSED");
