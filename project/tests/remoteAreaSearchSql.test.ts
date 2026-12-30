import { describe, expect, it } from "vitest";
import {
  buildRemoteAreaRangeSearchWhere,
  buildRemoteAreaSortSql,
  parsePostalRangeSearch,
} from "../src/lib/remoteAreas/remoteAreaSearchSql";

describe("parsePostalRangeSearch", () => {
  it("parses pure numeric codes including leading zeros", () => {
    expect(parsePostalRangeSearch("97844")).toEqual({
      kind: "numeric",
      qNum: 97844,
      qCompact: "97844",
    });
    expect(parsePostalRangeSearch("  0825 ")).toEqual({
      kind: "numeric",
      qNum: 825,
      qCompact: "0825",
    });
  });

  it("parses alphanumeric postal codes containing digits", () => {
    expect(parsePostalRangeSearch("A0A 1M5")).toEqual({
      kind: "alphanumeric",
      qCompact: "A0A1M5",
    });
    expect(parsePostalRangeSearch("hs12aa")).toEqual({
      kind: "alphanumeric",
      qCompact: "HS12AA",
    });
  });

  it("returns null for plain text searches without digits", () => {
    expect(parsePostalRangeSearch("")).toBeNull();
    expect(parsePostalRangeSearch("United States")).toBeNull();
    expect(parsePostalRangeSearch("Tier B")).toBeNull();
    expect(parsePostalRangeSearch("Skardu")).toBeNull();
    expect(parsePostalRangeSearch("AB")).toBeNull();
  });
});

describe("buildRemoteAreaRangeSearchWhere", () => {
  it("binds numeric range bounds safely as SQL parameters", () => {
    const query = parsePostalRangeSearch("97844")!;
    const sql = buildRemoteAreaRangeSearchWhere({
      organizationId: 1,
      company: "UPS",
      country: "United States",
      entryType: "postal",
      search: "97844",
      hasSurchargeCols: true,
      rangeQuery: query,
    });

    expect(sql.text).toContain("LEAST(CAST(`low` AS DECIMAL(20,4)), CAST(`high` AS DECIMAL(20,4))) <= $12");
    expect(sql.text).toContain("GREATEST(CAST(`low` AS DECIMAL(20,4)), CAST(`high` AS DECIMAL(20,4))) >= $13");
    expect(sql.text).toContain("originSurcharge LIKE $10");
    expect(sql.text).toContain("REGEXP '^[0-9]+(\\\\.[0-9]+)?$'");
    expect(sql.values).toContain(97844);
    expect(sql.values).toContain("UPS");
    expect(sql.values).toContain("United States");
  });

  it("omits surcharge columns when schema guard reports they are absent", () => {
    const query = parsePostalRangeSearch("A0A 1M5")!;
    const sql = buildRemoteAreaRangeSearchWhere({
      organizationId: 1,
      search: "A0A 1M5",
      hasSurchargeCols: false,
      rangeQuery: query,
    });

    expect(sql.text).not.toContain("originSurcharge");
    expect(sql.text).not.toContain("destinationSurcharge");
    expect(sql.text).toContain("CHAR_LENGTH(REPLACE(UPPER(`low`), ' ', '')) = $8");
    expect(sql.values).toContain("A0A1M5");
    expect(sql.values).toContain(6);
  });
});

describe("buildRemoteAreaSortSql", () => {
  it("maps allowed sort fields safely and falls back to uploadedAt", () => {
    expect(buildRemoteAreaSortSql("low", "asc", true).text).toBe("`low` ASC");
    expect(buildRemoteAreaSortSql("originSurcharge", "desc", true).text).toBe("originSurcharge DESC");
    expect(buildRemoteAreaSortSql("originSurcharge", "desc", false).text).toBe("uploadedAt DESC");
    expect(buildRemoteAreaSortSql("malicious; DROP TABLE", "asc", true).text).toBe("uploadedAt ASC");
  });
});
