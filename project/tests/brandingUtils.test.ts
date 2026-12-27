import assert from "node:assert/strict";
import {
  computeSampleInvoiceTotals,
  escapeHtml,
  getAccentPreset,
  getInvoiceTemplateMeta,
  INVOICE_TEMPLATES,
  parseTaxRatePct,
  validatePaymentMethod,
} from "../src/lib/brandingUtils";

assert.equal(INVOICE_TEMPLATES.length, 5);
assert.equal(getInvoiceTemplateMeta("modern_stripe").id, "modern_stripe");
assert.equal(getInvoiceTemplateMeta("unknown").id, "classic_corporate");
assert.equal(getAccentPreset("emerald").hex, "#059669");
assert.equal(getAccentPreset("nope").value, "blue");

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
