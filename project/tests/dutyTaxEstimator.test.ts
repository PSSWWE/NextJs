import assert from "node:assert/strict";
import { describe, it } from "vitest";
import {
  detectTradeBlocNotice,
  estimateDutyAndTaxes,
  extractHsChapter,
  getCountryDutyProfile,
  parseDutyItemsCsv,
  resolveIndicativeDutyRate,
  serializeDutyEstimateCsv,
} from "../src/lib/tools/dutyTaxEstimator";

describe("dutyTaxEstimator", () => {
  it("applies US FOB valuation and de minimis exemption under $800", () => {
    const under = estimateDutyAndTaxes({
      originCountry: "PK",
      destinationCountry: "US",
      invoiceCurrency: "USD",
      incoterm: "DAP",
      transportMode: "air",
      purpose: "commercial",
      freightCost: 60,
      insuranceMode: "flat",
      insuranceValue: 10,
      items: [
        { id: "1", description: "Cotton T-Shirts", hsCode: "6109.10", quantity: 10, unitPrice: 25 },
      ],
    });

    assert.equal(under.valuationBasis, "FOB");
    assert.equal(under.customsValueInvoice, 250);
    assert.equal(under.dutyExemptByDeMinimis, true);
    assert.equal(under.taxExemptByDeMinimis, true);
    assert.equal(under.customsDutyDest, 0);
    assert.equal(under.mpfFeeDest, 0);
    assert.equal(under.hmfFeeDest, 0);
    assert.equal(under.payerRole, "Receiver / Importer");

    // Above $800 by sea freight triggers duty, MPF (min clamp), and HMF (0.125%)
    const overSea = estimateDutyAndTaxes({
      originCountry: "CN",
      destinationCountry: "US",
      invoiceCurrency: "USD",
      incoterm: "DDP",
      transportMode: "sea",
      purpose: "commercial",
      freightCost: 400,
      insuranceMode: "flat",
      insuranceValue: 50,
      globalExtraTariffRate: 10,
      items: [
        { id: "1", description: "Woven Shirts", hsCode: "6205.20", quantity: 100, unitPrice: 20 },
      ],
    });

    assert.equal(overSea.dutyExemptByDeMinimis, false);
    assert.equal(overSea.customsValueDest, 2000);
    assert.equal(overSea.customsDutyDest, 240); // 12% of $2000
    assert.equal(overSea.additionalTariffDest, 200); // 10% of $2000
    assert.equal(overSea.mpfFeeDest, 32.71); // min MPF clamp
    assert.equal(overSea.hmfFeeDest, 2.5); // 0.125% of $2000
    assert.equal(overSea.payerRole, "Shipper / Seller");
    assert.ok(overSea.tradeBlocNotice?.includes("Section 301"));
  });

  it("handles UK and EU CIF valuation with VAT from 0 and duty threshold", () => {
    const ukLow = estimateDutyAndTaxes({
      originCountry: "PK",
      destinationCountry: "GB",
      invoiceCurrency: "GBP",
      incoterm: "DAP",
      transportMode: "air",
      purpose: "commercial",
      freightCost: 20,
      insuranceMode: "flat",
      insuranceValue: 5,
      items: [
        { id: "1", description: "Knitwear", hsCode: "6109.10", quantity: 5, unitPrice: 20 },
      ],
    });

    assert.equal(ukLow.valuationBasis, "CIF");
    assert.equal(ukLow.customsValueDest, 125); // 100 + 20 + 5 <= 135
    assert.equal(ukLow.dutyExemptByDeMinimis, true);
    assert.equal(ukLow.taxExemptByDeMinimis, false);
    assert.equal(ukLow.customsDutyDest, 0);
    assert.equal(ukLow.vatOrTaxDest, 25); // 20% of 125

    const euHigh = estimateDutyAndTaxes({
      originCountry: "US",
      destinationCountry: "DE",
      invoiceCurrency: "EUR",
      incoterm: "CIF",
      transportMode: "air",
      purpose: "commercial",
      freightCost: 50,
      insuranceMode: "percent",
      insuranceValue: 2,
      items: [
        { id: "1", description: "Footwear", hsCode: "6403.99", quantity: 2, unitPrice: 100 },
      ],
    });

    // Goods = 200, Freight = 50, Insurance = 4 => CIF = 254
    assert.equal(euHigh.customsValueDest, 254);
    assert.equal(euHigh.dutyExemptByDeMinimis, false);
    assert.equal(euHigh.customsDutyDest, 35.56); // 14% of 254
    // Taxable base = 254 + 35.56 = 289.56; 19% VAT = 55.02
    assert.equal(euHigh.taxableBaseDest, 289.56);
    assert.equal(euHigh.vatOrTaxDest, 55.02);
  });

  it("allocates multi-item freight/insurance and handles preferential FTA & intra-EU", () => {
    const multi = estimateDutyAndTaxes({
      originCountry: "CN",
      destinationCountry: "PK",
      invoiceCurrency: "USD",
      incoterm: "DAP",
      transportMode: "air",
      purpose: "commercial",
      freightCost: 100,
      insuranceMode: "flat",
      insuranceValue: 0,
      fxRateOverride: 280,
      brokerageFeeOverride: 2000,
      items: [
        { id: "a", description: "Laptops", hsCode: "8471.30", quantity: 1, unitPrice: 600 },
        { id: "b", description: "Cotton Shirts", hsCode: "6109.10", quantity: 10, unitPrice: 40 },
      ],
    });

    assert.equal(multi.goodsValueInvoice, 1000);
    assert.equal(multi.lineResults[0].allocatedFreightInvoice, 60);
    assert.equal(multi.lineResults[1].allocatedFreightInvoice, 40);
    assert.ok(multi.lineResults[0].unitLandedCostInvoice > 660);
    assert.ok(multi.lineResults[1].unitLandedCostInvoice > 44);
    assert.equal(multi.fxIsOverride, true);

    const intraEu = estimateDutyAndTaxes({
      originCountry: "DE",
      destinationCountry: "FR",
      invoiceCurrency: "EUR",
      incoterm: "DAP",
      transportMode: "road",
      purpose: "commercial",
      freightCost: 25,
      insuranceMode: "flat",
      insuranceValue: 0,
      items: [{ id: "1", description: "Shoes", hsCode: "6403", quantity: 5, unitPrice: 50 }],
    });
    assert.equal(intraEu.customsDutyDest, 0);
    assert.ok(intraEu.tradeBlocNotice?.includes("Intra-EU"));
    assert.ok(detectTradeBlocNotice("GB", "DE")?.includes("TCA"));
    assert.ok(detectTradeBlocNotice("MX", "US")?.includes("USMCA"));
    assert.ok(detectTradeBlocNotice("PK", "DE")?.includes("GSP+"));
  });

  it("resolves HS chapter rates and falls back cleanly for unlisted countries", () => {
    assert.equal(extractHsChapter("6109.10.00"), "61");
    assert.equal(resolveIndicativeDutyRate("8471.30").rate, 1.5);
    assert.equal(resolveIndicativeDutyRate("6403.99").rate, 14);
    assert.equal(resolveIndicativeDutyRate("", "pharma").rate, 0);

    const unknown = getCountryDutyProfile("ZZ", "Testland");
    assert.equal(unknown.isFallback, true);
    assert.equal(unknown.valuationBasis, "CIF");
    assert.equal(unknown.currency, "USD");
  });

  it("parses Multi-SKU CSV and neutralizes formula injection on export", () => {
    const csv = [
      "description,hs_code,qty,unit_price,weight_kg,duty_rate",
      '"=SUM(1,2) Jacket",6201.93,5,40,0.8,12',
      '"Wireless Earbuds",8518.30,10,25,0.2,',
    ].join("\n");

    const items = parseDutyItemsCsv(csv);
    assert.equal(items.length, 2);
    assert.equal(items[0].dutyRateOverride, 12);
    assert.equal(items[1].dutyRateOverride, null);

    const result = estimateDutyAndTaxes({
      originCountry: "CN",
      destinationCountry: "AE",
      invoiceCurrency: "USD",
      incoterm: "DAP",
      transportMode: "air",
      purpose: "commercial",
      freightCost: 50,
      insuranceMode: "flat",
      insuranceValue: 0,
      items,
    });
    const exported = serializeDutyEstimateCsv(result);
    assert.ok(exported.includes(`"'=SUM(1,2) Jacket"`));
    assert.ok(exported.includes("TOTAL"));
  });
});
