import { describe, expect, it } from "vitest";
import {
  appliesForDelivery,
  appliesForPickup,
  classifyEntryType,
  classifySurchargeKind,
  escapeCsvCell,
  formatCompactSurchargeSummary,
  formatCompactSurchargeValue,
  formatServiceTierSurcharge,
  formatSurchargeBadgeValue,
  formatSurchargeSummaryText,
  formatSurchargeTooltipText,
  formatTileSurchargeLabel,
  formatTileSurchargeValue,
  getCountrySearchAliases,
  isCityMatch,
  isDomesticOnlySurcharge,
  isPostalMatch,
  mergeSurchargeValues,
  normalizeSurchargeValue,
  parseServiceTierSurcharge,
  pickPreferredSampleMatch,
  resolveDirectionSurchargeTiers,
  stripSurchargeAmount,
  summarizeCarrierSurcharges,
  validateRemoteAreaInput,
} from "../src/lib/remoteAreas/remoteAreaUtils";

describe("classifyEntryType", () => {
  it("classifies postal ranges, single postal, city only, and combined rules", () => {
    expect(classifyEntryType({ low: "1000", high: "1999", city: null })).toBe("postal_range");
    expect(classifyEntryType({ low: "54000", high: "54000", city: "" })).toBe("single_postal");
    expect(classifyEntryType({ low: "0", high: "0", city: "Skardu" })).toBe("city_only");
    expect(classifyEntryType({ low: "99501", high: "99950", city: "Anchorage" })).toBe("combined");
  });
});

describe("isPostalMatch", () => {
  it("matches numeric ranges accurately", () => {
    expect(isPostalMatch({ low: "1000", high: "1999" }, "1500")).toBe(true);
    expect(isPostalMatch({ low: "1000", high: "1999" }, "2000")).toBe(false);
  });

  it("matches same-length alphanumeric ranges like Canadian postcodes", () => {
    expect(isPostalMatch({ low: "A0A 1A0", high: "A0A 2Z9" }, "A0A 1M5")).toBe(true);
    expect(isPostalMatch({ low: "A0A 1A0", high: "A0A 2Z9" }, "A0B 1M5")).toBe(false);
  });

  it("ignores empty or 0/0 postal placeholders", () => {
    expect(isPostalMatch({ low: "0", high: "0" }, "0")).toBe(false);
  });
});

describe("isCityMatch", () => {
  it("matches partial case-insensitive city names", () => {
    expect(isCityMatch({ city: "Skardu Valley" }, "skardu")).toBe(true);
    expect(isCityMatch({ city: null }, "skardu")).toBe(false);
  });
});

describe("validateRemoteAreaInput", () => {
  it("rejects missing carrier/country or empty range and city", () => {
    expect(validateRemoteAreaInput({ company: "", country: "US", low: "100" }).valid).toBe(false);
    expect(validateRemoteAreaInput({ company: "DHL", country: "", low: "100" }).valid).toBe(false);
    expect(validateRemoteAreaInput({ company: "DHL", country: "US" }).valid).toBe(false);
  });

  it("normalizes valid single-postal and city-only entries", () => {
    const postal = validateRemoteAreaInput({ company: "DHL", country: "US", low: "99501" });
    expect(postal.valid).toBe(true);
    expect(postal.normalized?.high).toBe("99501");
    expect(postal.normalized?.originSurcharge).toBeNull();
    expect(postal.normalized?.destinationSurcharge).toBeNull();

    const city = validateRemoteAreaInput({
      company: "UPS",
      country: "PK",
      city: "Skardu",
      originSurcharge: "No",
      destinationSurcharge: "Extended",
    });
    expect(city.valid).toBe(true);
    expect(city.normalized?.low).toBe("0");
    expect(city.normalized?.high).toBe("0");
    expect(city.normalized?.originSurcharge).toBeNull();
    expect(city.normalized?.destinationSurcharge).toBe("Extended");
  });
});

describe("normalizeSurchargeValue", () => {
  it("normalizes blank and negative placeholders to null", () => {
    for (const v of ["", "  ", null, undefined, "No", "N", "N/A", "na", "-", "—", "none", "false", "0", "0.00"]) {
      expect(normalizeSurchargeValue(v)).toBeNull();
    }
  });

  it("preserves meaningful surcharge labels and truthy markers", () => {
    expect(normalizeSurchargeValue("  Extended  ")).toBe("Extended");
    expect(normalizeSurchargeValue("RAS")).toBe("RAS");
    expect(normalizeSurchargeValue("Yes")).toBe("Yes");
    expect(normalizeSurchargeValue("$25.00")).toBe("$25.00");
  });
});

describe("summarizeCarrierSurcharges", () => {
  it("aggregates origin and destination surcharges across multiple matching rows", () => {
    const summary = summarizeCarrierSurcharges([
      { originSurcharge: "Remote", destinationSurcharge: null },
      { originSurcharge: null, destinationSurcharge: "Extended" },
      { originSurcharge: "Remote", destinationSurcharge: "RAS" },
    ]);
    expect(summary.hasOriginSurcharge).toBe(true);
    expect(summary.hasDestinationSurcharge).toBe(true);
    expect(summary.originSurcharge).toBe("Remote");
    expect(summary.destinationSurcharge).toBe("Extended, RAS");
    expect(summary.surchargeUnspecified).toBe(false);
  });

  it("marks legacy rules with neither surcharge as unspecified", () => {
    const summary = summarizeCarrierSurcharges([
      { originSurcharge: null, destinationSurcharge: null },
    ]);
    expect(summary.hasOriginSurcharge).toBe(false);
    expect(summary.hasDestinationSurcharge).toBe(false);
    expect(summary.hasOriginRemoteSurcharge).toBe(false);
    expect(summary.hasDestinationRemoteSurcharge).toBe(false);
    expect(summary.isRemoteChargeApplicable).toBe(true);
    expect(summary.matchStatus).toBe("remote");
    expect(summary.surchargeUnspecified).toBe(true);
  });

  it("distinguishes UPS Remote/Extended conditions from standard Pickup/Delivery Area Surcharges", () => {
    // All real labels from EAS_20DEC26.xlsx
    expect(classifySurchargeKind("Pickup Area Surcharge - Extended")).toBe("remote");
    expect(classifySurchargeKind("Delivery Area Surcharge - Extended")).toBe("remote");
    expect(classifySurchargeKind("Remote Pickup Area Surcharge** (US48)")).toBe("remote");
    expect(classifySurchargeKind("Remote Area Surcharge** (US48)")).toBe("remote");
    expect(classifySurchargeKind("Remote Area Surcharge")).toBe("remote");
    expect(classifySurchargeKind("Remote Area Surcharge - Extended (AK)")).toBe("remote");
    expect(classifySurchargeKind("Remote Area Surcharge (HI)")).toBe("remote");
    expect(classifySurchargeKind("Extended Area Surcharge")).toBe("remote");
    expect(classifySurchargeKind("Pickup Area Surcharge")).toBe("area_surcharge");
    expect(classifySurchargeKind("Delivery Area Surcharge")).toBe("area_surcharge");
    expect(classifySurchargeKind("No")).toBe("none");

    // 47995: Extended pickup & extended delivery → Remote Area applies
    const zip47995 = summarizeCarrierSurcharges([
      {
        originSurcharge: "Pickup Area Surcharge - Extended",
        destinationSurcharge: "Delivery Area Surcharge - Extended",
      },
    ]);
    expect(zip47995.matchStatus).toBe("remote");
    expect(zip47995.isRemoteChargeApplicable).toBe(true);
    expect(zip47995.hasOriginRemoteSurcharge).toBe(true);
    expect(zip47995.hasDestinationRemoteSurcharge).toBe(true);

    // 47997: Standard Pickup & Delivery Area Surcharge → NOT Remote Area charge
    const zip47997 = summarizeCarrierSurcharges([
      {
        originSurcharge: "Pickup Area Surcharge",
        destinationSurcharge: "Delivery Area Surcharge",
      },
    ]);
    expect(zip47997.matchStatus).toBe("area_surcharge");
    expect(zip47997.isRemoteChargeApplicable).toBe(false);
    expect(zip47997.hasOriginSurcharge).toBe(true);
    expect(zip47997.hasDestinationSurcharge).toBe(true);
    expect(zip47997.hasOriginRemoteSurcharge).toBe(false);
    expect(zip47997.hasDestinationRemoteSurcharge).toBe(false);
    expect(
      formatCompactSurchargeSummary({ isUps: true, matchStatus: zip47997.matchStatus })
    ).toBe("No Remote charge · Area surcharge");
    expect(formatCompactSurchargeValue("Pickup Area Surcharge")).toBe("Pickup Std");
    expect(formatCompactSurchargeValue("Delivery Area Surcharge")).toBe("Delivery Std");
    expect(formatSurchargeTooltipText("Origin Surcharge (Pickup)", "Pickup Area Surcharge")).toBe(
      "Origin Surcharge (Pickup): Pickup Area Surcharge (standard area surcharge — no Remote/Extended Area charge)"
    );

    // 48001: Remote US48 (**) → Domestic shipments only per UPS EAS Instruction 3
    const zip48001 = summarizeCarrierSurcharges([
      {
        originSurcharge: "Remote Pickup Area Surcharge** (US48)",
        destinationSurcharge: "Remote Area Surcharge** (US48)",
      },
    ]);
    expect(zip48001.matchStatus).toBe("remote");
    expect(zip48001.isRemoteChargeApplicable).toBe(true);
    expect(zip48001.isOriginDomesticOnly).toBe(true);
    expect(zip48001.isDestinationDomesticOnly).toBe(true);
    expect(zip48001.isDomesticOnly).toBe(true);
    expect(isDomesticOnlySurcharge("Remote Area Surcharge** (US48)")).toBe(true);
    expect(isDomesticOnlySurcharge("Extended Area Surcharge")).toBe(false);
    expect(
      formatCompactSurchargeSummary({
        isUps: true,
        hasOriginSurcharge: zip48001.hasOriginSurcharge,
        hasDestinationSurcharge: zip48001.hasDestinationSurcharge,
        hasOriginRemoteSurcharge: zip48001.hasOriginRemoteSurcharge,
        hasDestinationRemoteSurcharge: zip48001.hasDestinationRemoteSurcharge,
        isDomesticOnly: zip48001.isDomesticOnly,
        matchStatus: zip48001.matchStatus,
      })
    ).toBe("Domestic only · Pickup & delivery");
    expect(
      formatSurchargeSummaryText({
        isUps: true,
        hasOriginSurcharge: zip48001.hasOriginSurcharge,
        hasDestinationSurcharge: zip48001.hasDestinationSurcharge,
        hasOriginRemoteSurcharge: zip48001.hasOriginRemoteSurcharge,
        hasDestinationRemoteSurcharge: zip48001.hasDestinationRemoteSurcharge,
        isDomesticOnly: zip48001.isDomesticOnly,
        matchStatus: zip48001.matchStatus,
      })
    ).toContain("Domestic shipments only (**)");
    expect(
      formatSurchargeTooltipText("Destination Surcharge (Delivery)", "Remote Area Surcharge** (US48)")
    ).toContain("Domestic shipments only");

    // Mixed row: Standard Pickup + Remote Delivery → Remote applies on delivery only
    const mixed = summarizeCarrierSurcharges([
      {
        originSurcharge: "Pickup Area Surcharge",
        destinationSurcharge: "Remote Area Surcharge",
      },
    ]);
    expect(mixed.matchStatus).toBe("remote");
    expect(mixed.isRemoteChargeApplicable).toBe(true);
    expect(mixed.hasOriginRemoteSurcharge).toBe(false);
    expect(mixed.hasDestinationRemoteSurcharge).toBe(true);
    expect(
      formatCompactSurchargeSummary({
        isUps: true,
        hasOriginSurcharge: mixed.hasOriginSurcharge,
        hasDestinationSurcharge: mixed.hasDestinationSurcharge,
        hasOriginRemoteSurcharge: mixed.hasOriginRemoteSurcharge,
        hasDestinationRemoteSurcharge: mixed.hasDestinationRemoteSurcharge,
        matchStatus: mixed.matchStatus,
      })
    ).toBe("Delivery surcharge applies");
    expect(
      formatSurchargeSummaryText({
        isUps: true,
        hasOriginSurcharge: mixed.hasOriginSurcharge,
        hasDestinationSurcharge: mixed.hasDestinationSurcharge,
        hasOriginRemoteSurcharge: mixed.hasOriginRemoteSurcharge,
        hasDestinationRemoteSurcharge: mixed.hasDestinationRemoteSurcharge,
        matchStatus: mixed.matchStatus,
      })
    ).toBe("Remote charge applies on delivery only (standard Pickup Area Surcharge on origin)");

    // pickPreferredSampleMatch prioritizes remote row over standard area surcharge row
    const picked = pickPreferredSampleMatch([
      { id: 1, originSurcharge: "Pickup Area Surcharge", destinationSurcharge: "Delivery Area Surcharge" },
      { id: 2, originSurcharge: "Pickup Area Surcharge - Extended", destinationSurcharge: "Remote Area Surcharge" },
    ]);
    expect(picked?.id).toBe(2);
  });
});

describe("appliesForDelivery / appliesForPickup", () => {
  it("respects UPS origin-only and destination-only rules", () => {
    const originOnly = { originSurcharge: "Extended", destinationSurcharge: null };
    expect(appliesForPickup(originOnly)).toBe(true);
    expect(appliesForDelivery(originOnly)).toBe(false);

    const destOnly = { originSurcharge: null, destinationSurcharge: "Remote" };
    expect(appliesForPickup(destOnly)).toBe(false);
    expect(appliesForDelivery(destOnly)).toBe(true);

    const both = { originSurcharge: "EAS", destinationSurcharge: "RAS" };
    expect(appliesForPickup(both)).toBe(true);
    expect(appliesForDelivery(both)).toBe(true);
  });

  it("keeps legacy rows with neither column populated applicable for both", () => {
    const legacy = { originSurcharge: null, destinationSurcharge: null };
    expect(appliesForPickup(legacy)).toBe(true);
    expect(appliesForDelivery(legacy)).toBe(true);
  });
});

describe("formatSurchargeBadgeValue & formatSurchargeSummaryText", () => {
  it("formats generic markers and descriptive labels cleanly", () => {
    expect(formatSurchargeBadgeValue(null)).toBe("None");
    expect(formatSurchargeBadgeValue("Yes")).toBe("Applies");
    expect(formatSurchargeBadgeValue("X")).toBe("Applies");
    expect(formatSurchargeBadgeValue("Extended")).toBe("Extended");
  });

  it("returns clear summary copy for each combination", () => {
    expect(
      formatSurchargeSummaryText({ isUps: true, hasOriginSurcharge: true, hasDestinationSurcharge: true })
    ).toBe("Origin (pickup) & destination (delivery) surcharges apply");
    expect(
      formatSurchargeSummaryText({ isUps: true, hasOriginSurcharge: false, hasDestinationSurcharge: true })
    ).toBe("Destination surcharge applies (delivery only)");
    expect(
      formatSurchargeSummaryText({ isUps: true, hasOriginSurcharge: true, hasDestinationSurcharge: false })
    ).toBe("Origin surcharge applies (pickup only)");
    expect(
      formatSurchargeSummaryText({ isUps: true, surchargeUnspecified: true })
    ).toBe("Remote area match (surcharge direction unspecified)");
    expect(
      formatSurchargeSummaryText({ isUps: false, isFedEx: true, surchargeUnspecified: true })
    ).toBe("Remote area match (service tiers unspecified)");
    expect(
      formatSurchargeSummaryText({ isUps: false, surchargeUnspecified: true })
    ).toBe("Remote area surcharge applies");
  });

  it("formats compact summaries and shortens verbose UPS surcharge labels", () => {
    expect(
      formatCompactSurchargeSummary({ isUps: true, hasOriginSurcharge: true, hasDestinationSurcharge: true })
    ).toBe("Pickup & delivery surcharges apply");
    expect(
      formatCompactSurchargeSummary({ isUps: true, hasDestinationSurcharge: true })
    ).toBe("Delivery surcharge applies");
    expect(
      formatCompactSurchargeSummary({ isUps: true, hasOriginSurcharge: true })
    ).toBe("Pickup surcharge applies");
    expect(
      formatCompactSurchargeSummary({ isUps: true, surchargeUnspecified: true })
    ).toBe("Remote match · direction unspecified");
    expect(
      formatCompactSurchargeSummary({ isUps: false, isFedEx: true, surchargeUnspecified: true })
    ).toBe("Remote match · tiers unspecified");

    expect(formatCompactSurchargeValue(null)).toBe("—");
    expect(formatCompactSurchargeValue("Yes")).toBe("Applies");
    expect(formatCompactSurchargeValue("Extended Area Surcharge")).toBe("Extended");
    expect(formatCompactSurchargeValue("Remote Area Surcharge")).toBe("Remote");
    expect(formatCompactSurchargeValue("Pickup Area Surcharge - Extended")).toBe("Pickup Ext");
    expect(formatCompactSurchargeValue("Delivery Area Surcharge - Extended")).toBe("Delivery Ext");
    expect(formatCompactSurchargeValue("Remote Pickup Area Surcharge** (US48)")).toBe("Remote (US48)**");
    expect(formatCompactSurchargeValue("Remote Area Surcharge - Extended (AK)")).toBe("Remote Ext (AK)");

    expect(formatTileSurchargeValue(null)).toBe("—");
    expect(formatTileSurchargeValue("Yes")).toBe("Applies");
    expect(formatTileSurchargeValue("Pickup Area Surcharge - Extended")).toBe("Pickup Area Surcharge-Ext");
    expect(formatTileSurchargeValue("Delivery Area Surcharge - Extended")).toBe("Delivery Area Surcharge-Ext");
    expect(formatTileSurchargeValue("Pickup Area Surcharge")).toBe("Pickup Area Surcharge");
    expect(formatTileSurchargeValue("Delivery Area Surcharge")).toBe("Delivery Area Surcharge");
    expect(formatTileSurchargeValue("Remote Pickup Area Surcharge** (US48)")).toBe(
      "Remote Pickup Area Surcharge**"
    );
    expect(formatTileSurchargeValue("Remote Area Surcharge** (US48)")).toBe(
      "Remote Area Surcharge**"
    );
    expect(formatTileSurchargeValue("Remote Area Surcharge - Extended (AK)")).toBe(
      "Remote Area Surcharge-Ext (AK)"
    );

    // Strip monetary/numeric surcharge amounts on result tiles while keeping labels & region codes
    expect(stripSurchargeAmount("$25.00")).toBe("");
    expect(stripSurchargeAmount("USD 45.50/kg")).toBe("");
    expect(stripSurchargeAmount("Rs. 1,200")).toBe("");
    expect(stripSurchargeAmount("35.00")).toBe("");
    expect(stripSurchargeAmount("45.00 EUR")).toBe("");
    expect(stripSurchargeAmount("Extended ($25.00)")).toBe("Extended");
    expect(stripSurchargeAmount("Remote Area Surcharge - $35/kg")).toBe("Remote Area Surcharge");
    expect(stripSurchargeAmount("Tier B ($42.50)")).toBe("Tier B");
    expect(stripSurchargeAmount("Remote Pickup Area Surcharge** (US48)")).toBe(
      "Remote Pickup Area Surcharge** (US48)"
    );

    expect(formatTileSurchargeLabel("$25.00")).toBe("Applies");
    expect(formatTileSurchargeLabel("35.00")).toBe("Applies");
    expect(formatTileSurchargeLabel("Tier B ($42.50)")).toBe("Tier B");
    expect(formatTileSurchargeValue("$25.00")).toBe("Applies");
    expect(formatTileSurchargeValue("Extended ($25.00)")).toBe("Extended");
    expect(formatTileSurchargeValue("Parcel: Tier B ($42.50) · Freight: $95.00")).toBe(
      "P: Tier B · F: Applies"
    );
    expect(
      formatSurchargeTooltipText("Origin Surcharge (Pickup)", "Parcel: Tier B ($42.50) · Freight: $95.00")
    ).toBe("Origin Surcharge (Pickup) — Parcel Services: Tier B | Freight Services: Applies");
    expect(
      formatSurchargeTooltipText("Destination Surcharge (Delivery)", "Remote Area Surcharge** (US48) - USD 30")
    ).toBe(
      "Destination Surcharge (Delivery): Remote Area Surcharge** (Contiguous US) [Domestic shipments only — not applicable to international shipments]"
    );
  });

  it("formats, parses, aggregates, and renders FedEx Parcel & Freight tiers cleanly", () => {
    expect(formatServiceTierSurcharge("Tier B", "Tier B")).toBe("Parcel: Tier B · Freight: Tier B");
    expect(formatServiceTierSurcharge("Tier B", "No")).toBe("Parcel: Tier B");
    expect(formatServiceTierSurcharge("No", "Tier C")).toBe("Freight: Tier C");
    expect(formatServiceTierSurcharge("No", "No")).toBeNull();

    expect(parseServiceTierSurcharge("Parcel: Tier B · Freight: Tier C")).toEqual({
      hasServiceTiers: true,
      parcel: "Tier B",
      freight: "Tier C",
      raw: "Parcel: Tier B · Freight: Tier C",
    });
    expect(parseServiceTierSurcharge("Extended Area Surcharge")).toEqual({
      hasServiceTiers: false,
      parcel: null,
      freight: null,
      raw: "Extended Area Surcharge",
    });

    const summary = summarizeCarrierSurcharges([
      {
        originSurcharge: "Parcel: Tier B · Freight: Tier B",
        destinationSurcharge: "Parcel: Tier B · Freight: Tier C",
      },
      {
        originSurcharge: "Freight: Tier C",
        destinationSurcharge: "Parcel: Tier B",
      },
    ]);
    expect(summary.hasOriginSurcharge).toBe(true);
    expect(summary.hasDestinationSurcharge).toBe(true);
    expect(summary.originParcelSurcharge).toBe("Tier B");
    expect(summary.originFreightSurcharge).toBe("Tier B, Tier C");
    expect(summary.originSurcharge).toBe("Parcel: Tier B · Freight: Tier B, Tier C");
    expect(summary.destinationParcelSurcharge).toBe("Tier B");
    expect(summary.destinationFreightSurcharge).toBe("Tier C");
    expect(summary.destinationSurcharge).toBe("Parcel: Tier B · Freight: Tier C");

    expect(formatCompactSurchargeValue("Parcel: Tier B · Freight: Tier B")).toBe("P/F: Tier B");
    expect(formatCompactSurchargeValue("Parcel: Tier B · Freight: Tier C")).toBe("P: Tier B · F: Tier C");
    expect(formatCompactSurchargeValue("Parcel: Tier B")).toBe("P: Tier B");
    expect(formatCompactSurchargeValue("Freight: Tier C")).toBe("F: Tier C");

    expect(
      formatSurchargeTooltipText("Origin Surcharge (Pickup)", "Parcel: Tier B · Freight: Tier C")
    ).toBe("Origin Surcharge (Pickup) — Parcel Services: Tier B | Freight Services: Tier C");
    expect(
      formatSurchargeTooltipText("Destination Surcharge (Delivery)", "Parcel: Tier B")
    ).toBe("Destination Surcharge (Delivery) — Parcel Services: Tier B | Freight Services: None");

    expect(appliesForPickup({ originSurcharge: "Freight: Tier B", destinationSurcharge: null })).toBe(true);
    expect(appliesForDelivery({ originSurcharge: "Freight: Tier B", destinationSurcharge: null })).toBe(false);
    expect(appliesForDelivery({ originSurcharge: null, destinationSurcharge: "Parcel: Tier B" })).toBe(true);
    expect(appliesForPickup({ originSurcharge: null, destinationSurcharge: "Parcel: Tier B" })).toBe(false);
  });

  it("merges split surcharge values for duplicate postal ranges without losing tiers", () => {
    expect(mergeSurchargeValues("Freight: Tier B", null)).toBe("Freight: Tier B");
    expect(mergeSurchargeValues("Freight: Tier B", "Parcel: Tier A")).toBe(
      "Parcel: Tier A · Freight: Tier B"
    );
    expect(
      mergeSurchargeValues("Parcel: Tier B · Freight: Tier B", "Parcel: Tier B · Freight: Tier B")
    ).toBe("Parcel: Tier B · Freight: Tier B");
    expect(mergeSurchargeValues("Parcel: Tier A", "Parcel: Tier B")).toBe(
      "Parcel: Tier A, Tier B"
    );
    expect(mergeSurchargeValues("Extended", "Remote")).toBe("Extended, Remote");
    expect(mergeSurchargeValues("Extended", "Extended")).toBe("Extended");
  });

  it("resolves Parcel & Freight tier values from combined strings or explicit API fields", () => {
    expect(
      resolveDirectionSurchargeTiers({
        combined: "Parcel: Tier A · Freight: Tier B",
      })
    ).toEqual({
      hasServiceTiers: true,
      parcel: "Tier A",
      freight: "Tier B",
      fallbackValue: null,
    });

    expect(
      resolveDirectionSurchargeTiers({
        combined: null,
        parcel: "Tier A",
        freight: "Tier B",
      })
    ).toEqual({
      hasServiceTiers: true,
      parcel: "Tier A",
      freight: "Tier B",
      fallbackValue: null,
    });

    expect(
      resolveDirectionSurchargeTiers({
        combined: "Freight: Tier B",
        parcel: null,
        freight: "Tier B",
      })
    ).toEqual({
      hasServiceTiers: true,
      parcel: null,
      freight: "Tier B",
      fallbackValue: null,
    });

    expect(
      resolveDirectionSurchargeTiers({
        combined: "Extended Area Surcharge",
      })
    ).toEqual({
      hasServiceTiers: false,
      parcel: null,
      freight: null,
      fallbackValue: "Extended Area Surcharge",
    });

    expect(resolveDirectionSurchargeTiers({ combined: null })).toEqual({
      hasServiceTiers: false,
      parcel: null,
      freight: null,
      fallbackValue: null,
    });
  });
});

describe("escapeCsvCell", () => {
  it("quotes and escapes internal quotes", () => {
    expect(escapeCsvCell('ACME "Air"')).toBe('"ACME ""Air"""');
  });
});

describe("getCountrySearchAliases", () => {
  it("includes common aliases for US, GB, and AE without duplicates", () => {
    const us = getCountrySearchAliases("US", "United States").map((a) => a.toLowerCase());
    expect(us).toContain("us");
    expect(us).toContain("usa");
    expect(us).toContain("united states");
    expect(us).toContain("united states of america");

    const gb = getCountrySearchAliases("GB", "United Kingdom").map((a) => a.toLowerCase());
    expect(gb).toContain("gb");
    expect(gb).toContain("uk");

    const ae = getCountrySearchAliases("AE", "United Arab Emirates").map((a) => a.toLowerCase());
    expect(ae).toContain("ae");
    expect(ae).toContain("uae");
  });

  it("returns code and name for countries without extra aliases", () => {
    expect(getCountrySearchAliases("PK", "Pakistan")).toEqual(["PK", "Pakistan"]);
  });
});
