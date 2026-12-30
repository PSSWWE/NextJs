import assert from "node:assert/strict";
import { describe, it } from "vitest";
import {
  CANADA_CBP_PROVINCES,
  generateMidCode,
  generateMidCodesBatch,
  MID_MAX_LENGTH,
  parseMidBatchCsv,
  resolveCanadaCbpCode,
  serializeMidBatchCsv,
} from "../src/lib/tools/midCodeGenerator";

describe("midCodeGenerator (19 CFR Part 102 Appendix)", () => {
  it("generates the screenshot Pakistan example accurately", () => {
    const res = generateMidCode({
      countryCode: "PK",
      companyName: "GERRY'S INTERNATIONAL.",
      streetAddress: "Plot No. 43 Razi Road",
      city: "Karachi",
    });

    assert.equal(res.isValid, true);
    assert.equal(res.code, "PKGERINT43KAR");
    assert.deepEqual(res.segments, {
      country: "PK",
      company: "GERINT",
      addressNumber: "43",
      city: "KAR",
    });
    assert.equal(res.length, 13);
    assert.ok(res.length <= MID_MAX_LENGTH);
    assert.equal(res.errors.length, 0);
  });

  it("handles stop words, punctuation, single-word names, and initials", () => {
    // Stop words ignored
    const embassy = generateMidCode({
      countryCode: "ES",
      companyName: "The Embassy of Spain",
      streetAddress: "100 Plaza Mayor",
      city: "Madrid",
    });
    assert.equal(embassy.code, "ESEMBSPA100MAD");
    assert.deepEqual(embassy.trace.ignoredStopWords, ["THE", "OF"]);

    // One-word name uses first 3 chars
    const oneWord = generateMidCode({
      countryCode: "DE",
      companyName: "Bergstrom",
      streetAddress: "25 Hauptstrasse",
      city: "Hamburg",
    });
    assert.equal(oneWord.code, "DEBER25HAM");

    // Isolated single-character initial ignored
    const initial = generateMidCode({
      countryCode: "PK",
      companyName: "Mir S. Jaan",
      streetAddress: "12 Shahrah-e-Faisal",
      city: "Lahore",
    });
    assert.equal(initial.code, "PKMIRJAA12LAH");
    assert.deepEqual(initial.trace.ignoredInitials, ["S"]);

    // Consecutive initials treated as one word
    const abc = generateMidCode({
      countryCode: "US",
      companyName: "A.B.C. Company",
      streetAddress: "500 Oak Ave",
      city: "Dallas",
    });
    assert.equal(abc.code, "USABCCOM500DAL");

    const spacedInitials = generateMidCode({
      countryCode: "US",
      companyName: "A. B. C. Company",
      streetAddress: "500 Oak Ave",
      city: "Dallas",
    });
    assert.equal(spacedInitials.code, "USABCCOM500DAL");

    // Plain article "A" (no period) is still ignored as a stop word
    const articleA = generateMidCode({
      countryCode: "US",
      companyName: "A Fine Mill",
      streetAddress: "10 Elm St",
      city: "Austin",
    });
    assert.equal(articleA.code, "USFINMIL10AUS");
    assert.deepEqual(articleA.trace.ignoredStopWords, ["A"]);

    const drSa = generateMidCode({
      countryCode: "GB",
      companyName: "Dr. S.A. Smith",
      streetAddress: "9 Baker Street",
      city: "London",
    });
    assert.equal(drSa.code, "GBDRSA9LON");

    // Ampersand & apostrophe ignored
    const ampersand = generateMidCode({
      countryCode: "IE",
      companyName: "O'Reilly & Sons",
      streetAddress: "88 Grafton Street",
      city: "Dublin",
    });
    assert.equal(ampersand.code, "IEORESON88DUB");

    // Alphanumeric name preserved
    const threeM = generateMidCode({
      countryCode: "CN",
      companyName: "3M Textiles Ltd",
      streetAddress: "208 Nanjing Road",
      city: "Shanghai",
    });
    assert.equal(threeM.code, "CN3MTEX208SHA");

    // Consecutive single-letter initials around "&" merge into one word
    const xyInitials = generateMidCode({
      countryCode: "FR",
      companyName: "X & Y",
      streetAddress: "1 Rue de Rivoli",
      city: "Paris",
    });
    assert.equal(xyInitials.isValid, true);
    assert.equal(xyInitials.code, "FRXY1PAR");
    assert.deepEqual(xyInitials.trace.mergedInitialGroups, ["X Y → XY"]);

    // Lone single-character initial fallback warns instead of failing
    const onlyInitial = generateMidCode({
      countryCode: "FR",
      companyName: "X.",
      streetAddress: "1 Rue de Rivoli",
      city: "Paris",
    });
    assert.equal(onlyInitial.isValid, true);
    assert.equal(onlyInitial.code, "FRX1PAR");
    assert.ok(onlyInitial.warnings.length > 0);
  });

  it("applies street address numeric rules and warns on 5+ digit numbers", () => {
    // Picks largest numeric value
    const multi = generateMidCode({
      countryCode: "US",
      companyName: "Acme Corp",
      streetAddress: "Suite 5, 5880 Main St",
      city: "Chicago",
    });
    assert.equal(multi.segments.addressNumber, "5880");
    assert.equal(multi.code, "USACMCOR5880CHI");
    assert.equal(multi.warnings.length, 0);

    // Commas inside number stripped without splitting
    const commas = generateMidCode({
      countryCode: "IN",
      companyName: "Bharat Mills",
      streetAddress: "12,34,56 Alaska Road",
      city: "Mumbai",
    });
    assert.equal(commas.segments.addressNumber, "1234");
    assert.equal(commas.code, "INBHAMIL1234MUM");
    assert.ok(commas.warnings.some((w) => w.includes("first 4 digits")));

    // Hyphens inside number stripped without splitting
    const hyphens = generateMidCode({
      countryCode: "JP",
      companyName: "Nippon Works",
      streetAddress: "12-34-56 Minato Ward",
      city: "Tokyo",
    });
    assert.equal(hyphens.segments.addressNumber, "1234");
    assert.equal(hyphens.code, "JPNIPWOR1234TOK");
    assert.ok(hyphens.warnings.length > 0);

    // More than 4 digits truncates to first 4 digits
    const fiveDigits = generateMidCode({
      countryCode: "US",
      companyName: "Pacific Goods",
      streetAddress: "11455 Harbor Blvd",
      city: "Miami",
    });
    assert.equal(fiveDigits.segments.addressNumber, "1145");
    assert.ok(fiveDigits.warnings.some((w) => w.includes("postal/ZIP")));

    // Spelled-out numbers / no digits omitted
    const noDigits = generateMidCode({
      countryCode: "IT",
      companyName: "Moda Italia",
      streetAddress: "One Thousand Via Roma",
      city: "Milan",
    });
    assert.equal(noDigits.segments.addressNumber, "");
    assert.equal(noDigits.code, "ITMODITA" + "MIL");
  });

  it("normalizes diacritics and punctuation in city names", () => {
    const stMichel = generateMidCode({
      countryCode: "FR",
      companyName: "Atelier Lumiere",
      streetAddress: "14 Rue Haute",
      city: "St. Michel",
    });
    assert.equal(stMichel.segments.city, "STM");
    assert.equal(stMichel.code, "FRATELUM14STM");

    const saoPaulo = generateMidCode({
      countryCode: "BR",
      companyName: "Café Brasil",
      streetAddress: "900 Paulista Ave",
      city: "São Paulo",
    });
    assert.equal(saoPaulo.code, "BRCAFBRA900SAO");
  });

  it("enforces official Canadian CBP province/territory codes", () => {
    assert.equal(CANADA_CBP_PROVINCES.length, 13);
    assert.equal(resolveCanadaCbpCode("ON"), "XO");
    assert.equal(resolveCanadaCbpCode("Quebec"), "XQ");
    assert.equal(resolveCanadaCbpCode("XC"), "XC");
    assert.equal(resolveCanadaCbpCode("ZZ"), null);

    // Missing province produces validation error
    const missing = generateMidCode({
      countryCode: "CA",
      companyName: "Maple Apparel",
      streetAddress: "210 King Street",
      city: "Toronto",
    });
    assert.equal(missing.isValid, false);
    assert.ok(missing.errors.some((e) => e.includes("XA–XY")));

    // Valid Ontario province code resolves to XO
    const ontario = generateMidCode({
      countryCode: "CA",
      provinceCode: "ON",
      companyName: "Maple Apparel",
      streetAddress: "210 King Street",
      city: "Toronto",
    });
    assert.equal(ontario.isValid, true);
    assert.equal(ontario.segments.country, "XO");
    assert.equal(ontario.code, "XOMAPAPP210TOR");
  });

  it("never exceeds 15 characters and validates required fields", () => {
    const maxLen = generateMidCode({
      countryCode: "AE",
      companyName: "International Manufacturing Logistics",
      streetAddress: "987654321 Industrial Zone",
      city: "Dubai",
    });
    assert.equal(maxLen.length, 15);
    assert.equal(maxLen.code, "AEINTMAN9876DUB");

    const invalid = generateMidCode({
      countryCode: "",
      companyName: "the and of",
      streetAddress: "",
      city: "",
    });
    assert.equal(invalid.isValid, false);
    assert.ok(invalid.errors.length >= 3);
  });

  it("parses CSV batches, generates codes, and neutralizes formula injection on export", () => {
    const csv = [
      "country_code,company_name,street_address,city,province_code",
      'PK,"GERRY\'S INTERNATIONAL.","Plot No. 43 Razi Road",Karachi,',
      'CA,"Northern Loom","250 Main St, Unit 4",Montreal,QC',
      'CN,"=SUM(1,2) Factory","18 West Lake Rd",Hangzhou,',
    ].join("\n");

    const parsed = parseMidBatchCsv(csv);
    assert.equal(parsed.length, 3);

    const results = generateMidCodesBatch(parsed);
    assert.equal(results[0].result.code, "PKGERINT43KAR");
    assert.equal(results[1].result.code, "XQNORLOO250MON");
    assert.equal(results[2].result.isValid, true);

    const exported = serializeMidBatchCsv(results);
    assert.ok(exported.includes("PKGERINT43KAR"));
    assert.ok(exported.includes("XQNORLOO250MON"));
    // Formula cell prefixed with single quote for spreadsheet safety
    assert.ok(exported.includes(`"'=SUM(1,2) Factory"`));
  });
});
