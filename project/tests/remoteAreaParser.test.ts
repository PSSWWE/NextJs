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
        9000 + (r % 990),
        9000 + (r % 990),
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
