import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import {
  computeRemoteAreaStatus,
  parseRemoteAreaFile,
} from "../src/lib/rates/parser";

async function buildWorkbookBuffer(rows: unknown[][]): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Area Surcharge");
  for (const row of rows) ws.addRow(row);
  const ab = await wb.xlsx.writeBuffer();
  return Buffer.from(ab);
}

describe("parseRemoteAreaFile (UPS Origin & Destination Surcharge)", () => {
  it("skips definition prose rows, parses without IATA column, keeps only rows with origin or destination surcharge, and never mistakes Postal Code for IATA", async () => {
    const buffer = await buildWorkbookBuffer([
      [
        "If the destination postal code or city is listed below and a surcharge is listed in the Destination Surcharge column, a surcharge will apply for delivery of the shipment.",
      ],
      [
        "2. If the origin postal code or city is listed below and a surcharge is listed in the Origin Surcharge column, a surcharge will apply for pickup of the shipment.",
      ],
      [],
      [
        "Country or Territory",
        "Low Postal Code",
        "High Postal Code",
        "City",
        "Origin Surcharge",
        "Destination Surcharge",
      ],
      ["United States", "99501", "99950", "", "Extended", "Extended"],
      ["United States", "10001", "10005", "", "", "Remote"],
      ["Pakistan", "", "", "Skardu", "EAS", "No"],
      ["United States", "90210", "90210", "Beverly Hills", "-", "N/A"],
    ]);

    const parsed = await parseRemoteAreaFile(buffer, "UPS Remote Area 2026.xlsx", {
      isPdf: false,
      isCsv: false,
    });

    expect(parsed.company).toBe("UPS 2026");
    expect(parsed.entries).toHaveLength(3);

    expect(parsed.entries[0]).toMatchObject({
      country: "United States",
      iataCode: "US",
      low: "99501",
      high: "99950",
      city: null,
      originSurcharge: "Extended",
      destinationSurcharge: "Extended",
    });
    expect(parsed.entries[1]).toMatchObject({
      country: "United States",
      iataCode: "US",
      low: "10001",
      high: "10005",
      originSurcharge: null,
      destinationSurcharge: "Remote",
    });
    expect(parsed.entries[2]).toMatchObject({
      country: "Pakistan",
      iataCode: "PK",
      low: "0",
      high: "0",
      city: "Skardu",
      originSurcharge: "EAS",
      destinationSurcharge: null,
    });
  });

  it("supports single Postal Code column and companyOverride for UPS files", async () => {
    const csv = [
      "Country,Postal Code,Origin Surcharge,Destination Surcharge",
      "Canada,A0A 1A0,Remote,",
      "Canada,M5V 1A1,,",
    ].join("\n");

    const parsed = await parseRemoteAreaFile(Buffer.from(csv, "utf8"), "surcharge_list.csv", {
      isPdf: false,
      isCsv: true,
      companyOverride: "UPS",
    });

    expect(parsed.company).toBe("UPS");
    expect(parsed.entries).toHaveLength(1);
    expect(parsed.entries[0]).toMatchObject({
      company: "UPS",
      country: "Canada",
      iataCode: "CA",
      low: "A0A 1A0",
      high: "A0A 1A0",
      originSurcharge: "Remote",
      destinationSurcharge: null,
    });
  });

  it("parses the UPS EAS Definitions Excel layout with frozen header, autoFilter, text/zero-padded postal codes, Brunei city-only rows, and 7,141+ rows", async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("EAS Definitions", {
      views: [{ state: "frozen", ySplit: 1 }],
    });
    ws.addRow([
      "Country",
      "IATA Code",
      "Low",
      "High",
      "City",
      "Origin Surcharge",
      "Destination Surcharge",
    ]);

    const angolaRow = ws.addRow([
      "Angola",
      "AO",
      "000000",
      "999999",
      "",
      "No",
      "Extended Area Surcharge",
    ]);
    angolaRow.getCell(3).numFmt = "@";
    angolaRow.getCell(4).numFmt = "@";

    ws.addRow([
      "Argentina",
      "AR",
      1917,
      1917,
      "",
      "No",
      "Extended Area Surcharge",
    ]);
    ws.addRow([
      "Austria",
      "AT",
      1010,
      1020,
      "",
      "Extended Area Surcharge",
      "Extended Area Surcharge",
    ]);
    const au4 = ws.addRow([
      "Australia",
      "AU",
      800,
      899,
      "",
      "Extended Area Surcharge",
      "Extended Area Surcharge",
    ]);
    au4.getCell(3).numFmt = "0000";
    au4.getCell(4).numFmt = "0000";
    const au5 = ws.addRow([
      "Australia",
      "AU",
      1000,
      1050,
      "",
      "Remote Area Surcharge",
      "Remote Area Surcharge",
    ]);
    au5.getCell(3).numFmt = "00000";
    au5.getCell(4).numFmt = "00000";
    ws.addRow([
      "Brunei",
      "BN",
      0,
      0,
      "Kuala Belait",
      "No",
      "Extended Area Surcharge",
    ]);
    ws.addRow([
      "Brazil",
      "BR",
      7500,
      7995,
      "",
      "Pickup Area Surcharge",
      "Remote Area Surcharge",
    ]);
    ws.addRow([
      "Brazil",
      "BR",
      42505,
      42600,
      "",
      "Pickup Area Surcharge - Extended",
      "Remote Area Surcharge - Extended",
    ]);
    ws.addRow([
      "United States",
      "US",
      99501,
      99599,
      "",
      "Remote Pickup Area Surcharge** (US48)",
      "Remote Area Surcharge** (US48)",
    ]);

    const TARGET_DATA_ROWS = 7141;
    for (let r = ws.rowCount; r <= TARGET_DATA_ROWS; r++) {
      ws.addRow([
        "South Africa",
        "ZA",
        10000 + r,
        10000 + r,
        "",
        "Extended Area Surcharge",
        "Extended Area Surcharge",
      ]);
    }
    ws.autoFilter = `E1:E${ws.rowCount}`;

    const buffer = Buffer.from(await wb.xlsx.writeBuffer());
    const parsed = await parseRemoteAreaFile(buffer, "EAS_20DEC26.xlsx", {
      isPdf: false,
      isCsv: false,
      companyOverride: "UPS",
    });

    expect(parsed.company).toBe("UPS");
    expect(parsed.entries).toHaveLength(TARGET_DATA_ROWS);
    expect(parsed.entries[0]).toMatchObject({
      company: "UPS",
      country: "Angola",
      iataCode: "AO",
      low: "000000",
      high: "999999",
      city: null,
      originSurcharge: null,
      destinationSurcharge: "Extended Area Surcharge",
    });
    expect(parsed.entries[5]).toMatchObject({
      country: "Brunei",
      iataCode: "BN",
      low: "0",
      high: "0",
      city: "Kuala Belait",
      originSurcharge: null,
      destinationSurcharge: "Extended Area Surcharge",
    });
    expect(parsed.entries[6]).toMatchObject({
      country: "Brazil",
      iataCode: "BR",
      originSurcharge: "Pickup Area Surcharge",
      destinationSurcharge: "Remote Area Surcharge",
    });
    expect(parsed.entries[7]).toMatchObject({
      country: "Brazil",
      originSurcharge: "Pickup Area Surcharge - Extended",
      destinationSurcharge: "Remote Area Surcharge - Extended",
    });
    expect(parsed.entries[8]).toMatchObject({
      country: "United States",
      originSurcharge: "Remote Pickup Area Surcharge** (US48)",
      destinationSurcharge: "Remote Area Surcharge** (US48)",
    });
  });

  it("parses FedEx 2-row merged Origin/Destination Parcel & Freight tier headers accurately", async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Postal Codes and Tiers ", {
      views: [{ state: "frozen", ySplit: 2 }],
    });
    ws.addRow(["", "", "", "", "", "Origin Surcharge", "", "Destination Surcharge", ""]);
    ws.mergeCells("F1:G1");
    ws.mergeCells("H1:I1");
    ws.addRow([
      "Country ",
      "IATA Code",
      "Low",
      "High",
      "City",
      "Parcel Services",
      "Freight Services",
      "Parcel Services",
      "Freight Services",
    ]);
    ws.addRow(["Albania", "AL", "", "", "Berat", "Tier B", "Tier B", "Tier B", "Tier B"]);
    ws.addRow(["Andorra", "AD", "", "", "Andorra", "No", "No", "Tier B", "Tier B"]);
    ws.addRow(["Australia", "AU", "0822", "0822", "", "Tier C", "Tier C", "Tier C", "Tier C"]);
    ws.addRow(["China", "CN", "030500", "030500", "", "No", "No", "Tier B", "No"]);
    ws.addRow(["China", "CN", "066100", "066100", "", "No", "Tier B", "No", "Tier B"]);
    ws.addRow(["China", "CN", "116400", "116400", "", "Tier B", "No", "Tier B", "No"]);
    ws.addRow(["China", "CN", "350114", "350114", "", "No", "Tier B", "Tier B", "Tier B"]);
    ws.addRow(["Nowhere", "XX", "99999", "99999", "", "No", "No", "No", "No"]);
    ws.autoFilter = "A2:I10";

    const buffer = Buffer.from(await wb.xlsx.writeBuffer());
    const parsed = await parseRemoteAreaFile(buffer, "FedEx_Remote_Areas.xlsx", {
      isPdf: false,
      isCsv: false,
      companyOverride: "FedEx",
    });

    expect(parsed.company).toBe("FedEx");
    expect(parsed.entries).toHaveLength(7);
    expect(parsed.entries[0]).toMatchObject({
      company: "FedEx",
      country: "Albania",
      iataCode: "AL",
      low: "0",
      high: "0",
      city: "Berat",
      originSurcharge: "Parcel: Tier B · Freight: Tier B",
      destinationSurcharge: "Parcel: Tier B · Freight: Tier B",
    });
    expect(parsed.entries[1]).toMatchObject({
      country: "Andorra",
      city: "Andorra",
      originSurcharge: null,
      destinationSurcharge: "Parcel: Tier B · Freight: Tier B",
    });
    expect(parsed.entries[2]).toMatchObject({
      country: "Australia",
      low: "0822",
      high: "0822",
      originSurcharge: "Parcel: Tier C · Freight: Tier C",
      destinationSurcharge: "Parcel: Tier C · Freight: Tier C",
    });
    expect(parsed.entries[3]).toMatchObject({
      country: "China",
      low: "030500",
      originSurcharge: null,
      destinationSurcharge: "Parcel: Tier B",
    });
    expect(parsed.entries[4]).toMatchObject({
      country: "China",
      low: "066100",
      originSurcharge: "Freight: Tier B",
      destinationSurcharge: "Freight: Tier B",
    });
    expect(parsed.entries[5]).toMatchObject({
      country: "China",
      low: "116400",
      originSurcharge: "Parcel: Tier B",
      destinationSurcharge: "Parcel: Tier B",
    });
    expect(parsed.entries[6]).toMatchObject({
      country: "China",
      low: "350114",
      originSurcharge: "Freight: Tier B",
      destinationSurcharge: "Parcel: Tier B · Freight: Tier B",
    });
  });

  it("merges duplicate FedEx rows (e.g. US 54651–54662 split across Parcel and Freight tiers) into a single rule", async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Postal Codes and Tiers ");
    ws.addRow(["", "", "", "", "", "Origin Surcharge", "", "Destination Surcharge", ""]);
    ws.mergeCells("F1:G1");
    ws.mergeCells("H1:I1");
    ws.addRow([
      "Country ",
      "IATA Code",
      "Low",
      "High",
      "City",
      "Parcel Services",
      "Freight Services",
      "Parcel Services",
      "Freight Services",
    ]);
    ws.addRow(["United States", "US", 54651, 54662, "", "No", "Tier B", "No", "Tier B"]);
    ws.addRow(["United States", "US", 54651, 54662, "", "No", "No", "Tier A", "No"]);

    const buffer = Buffer.from(await wb.xlsx.writeBuffer());
    const parsed = await parseRemoteAreaFile(buffer, "ODA_12JUL2026.xlsx", {
      isPdf: false,
      isCsv: false,
      companyOverride: "FedEx",
    });

    expect(parsed.entries).toHaveLength(1);
    expect(parsed.entries[0]).toMatchObject({
      company: "FedEx",
      country: "United States",
      iataCode: "US",
      low: "54651",
      high: "54662",
      city: null,
      originSurcharge: "Freight: Tier B",
      destinationSurcharge: "Parcel: Tier A · Freight: Tier B",
    });
  });

  it("preserves non-UPS rows with blank surcharge columns in mixed-carrier CSV templates", async () => {
    const csv = [
      "Company,Country,IATA Code,Low,High,City,Origin Surcharge,Destination Surcharge",
      "DHL,United States,US,99501,99950,,,",
      "FedEx,United Kingdom,GB,HS1 2AA,HS9 5ZZ,,,",
      "UPS,United States,US,10001,10005,,,",
      "UPS,Pakistan,PK,0,0,Skardu,,Remote",
    ].join("\n");

    const parsed = await parseRemoteAreaFile(Buffer.from(csv, "utf8"), "remote_areas_template.csv", {
      isPdf: false,
      isCsv: true,
    });

    expect(parsed.entries.map((e) => e.company)).toEqual(["DHL", "FedEx", "UPS"]);
    expect(parsed.entries[2]).toMatchObject({
      company: "UPS",
      city: "Skardu",
      originSurcharge: null,
      destinationSurcharge: "Remote",
    });
  });

  it("parses inverted 2-row FedEx headers (Country + group row above Parcel/Freight sub-header row)", async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("ODA");
    ws.addRow(["Country", "IATA Code", "Low", "High", "City", "Origin Surcharge", "", "Destination Surcharge", ""]);
    ws.mergeCells("F1:G1");
    ws.mergeCells("H1:I1");
    ws.addRow(["", "", "", "", "", "Parcel Services", "Freight Services", "Parcel Services", "Freight Services"]);
    ws.addRow(["United States", "US", 42120, 42120, "", "No", "Tier B", "No", "Tier B"]);
    ws.addRow(["United States", "US", 42120, 42120, "", "No", "No", "Tier A", "No"]);

    const buffer = Buffer.from(await wb.xlsx.writeBuffer());
    const parsed = await parseRemoteAreaFile(buffer, "ODA_12JUL2026.xlsx", {
      isPdf: false,
      isCsv: false,
      companyOverride: "FedEx",
    });

    expect(parsed.entries).toHaveLength(1);
    expect(parsed.entries[0]).toMatchObject({
      company: "FedEx",
      country: "United States",
      low: "42120",
      high: "42120",
      originSurcharge: "Freight: Tier B",
      destinationSurcharge: "Parcel: Tier A · Freight: Tier B",
    });
    expect(parsed.diagnostics).toMatchObject({
      detectedSurchargeColumns: true,
      detectedTierColumns: true,
      withSurchargeCount: 1,
      withTieredCount: 1,
    });
  });

  it("parses FedEx headers with a blank separator row between group row and sub-header row", async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("ODA");
    ws.addRow(["", "", "", "", "", "Origin Surcharge", "", "Destination Surcharge", ""]);
    ws.mergeCells("F1:G1");
    ws.mergeCells("H1:I1");
    ws.addRow([]);
    ws.addRow(["Country", "IATA Code", "Low", "High", "City", "Parcel Services", "Freight Services", "Parcel Services", "Freight Services"]);
    ws.addRow(["United States", "US", 42120, 42120, "", "No", "Tier B", "Tier A", "Tier B"]);

    const buffer = Buffer.from(await wb.xlsx.writeBuffer());
    const parsed = await parseRemoteAreaFile(buffer, "ODA_12JUL2026.xlsx", {
      isPdf: false,
      isCsv: false,
      companyOverride: "FedEx",
    });

    expect(parsed.entries).toHaveLength(1);
    expect(parsed.entries[0]).toMatchObject({
      originSurcharge: "Freight: Tier B",
      destinationSurcharge: "Parcel: Tier A · Freight: Tier B",
    });
  });

  it("parses OPA/ODA single-row Parcel/Freight headers and reports diagnostics when surcharges are absent", async () => {
    const opaCsv = [
      "Country,IATA Code,Low,High,City,OPA Parcel,OPA Freight,ODA Parcel,ODA Freight",
      "United States,US,42120,42120,,No,Tier B,Tier A,Tier B",
    ].join("\n");
    const opaParsed = await parseRemoteAreaFile(Buffer.from(opaCsv, "utf8"), "fedex_opa_oda.csv", {
      isPdf: false,
      isCsv: true,
      companyOverride: "FedEx",
    });
    expect(opaParsed.entries).toHaveLength(1);
    expect(opaParsed.entries[0]).toMatchObject({
      originSurcharge: "Freight: Tier B",
      destinationSurcharge: "Parcel: Tier A · Freight: Tier B",
    });
    expect(opaParsed.diagnostics?.withTieredCount).toBe(1);

    const plainCsv = [
      "Country,IATA Code,Low,High,City",
      "United States,US,42120,42120,",
    ].join("\n");
    const plainParsed = await parseRemoteAreaFile(Buffer.from(plainCsv, "utf8"), "legacy_fedex.csv", {
      isPdf: false,
      isCsv: true,
      companyOverride: "FedEx",
    });
    expect(plainParsed.entries).toHaveLength(1);
    expect(plainParsed.diagnostics).toMatchObject({
      detectedSurchargeColumns: false,
      detectedTierColumns: false,
      withSurchargeCount: 0,
      withTieredCount: 0,
    });
  });
});

describe("computeRemoteAreaStatus scope", () => {
  const rules = [
    {
      company: "UPS",
      country: "US",
      iataCode: "US",
      low: "10001",
      high: "10010",
      city: null,
      originSurcharge: "Extended",
      destinationSurcharge: null,
    },
    {
      company: "UPS",
      country: "US",
      iataCode: "US",
      low: "20001",
      high: "20010",
      city: null,
      originSurcharge: null,
      destinationSurcharge: "Remote",
    },
  ];

  it("excludes origin-only rules on delivery scope and destination-only rules on pickup scope", () => {
    expect(computeRemoteAreaStatus(rules, "US", null, "10005", { scope: "any" }).isRemote).toBe(true);
    expect(computeRemoteAreaStatus(rules, "US", null, "10005", { scope: "pickup" }).isRemote).toBe(true);
    expect(computeRemoteAreaStatus(rules, "US", null, "10005", { scope: "delivery" }).isRemote).toBe(false);

    expect(computeRemoteAreaStatus(rules, "US", null, "20005", { scope: "any" }).isRemote).toBe(true);
    expect(computeRemoteAreaStatus(rules, "US", null, "20005", { scope: "delivery" }).isRemote).toBe(true);
    expect(computeRemoteAreaStatus(rules, "US", null, "20005", { scope: "pickup" }).isRemote).toBe(false);
  });
});
