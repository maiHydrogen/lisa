import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { SHEETS, dedupeById, parseWorkbook } from "@/lib/import";
import { loadFixture } from "./fixture";

const toSerial = (stamp: string) => Date.parse(stamp.slice(0, 19) + "Z") / 86_400_000 + 25569;

/** Rebuilds a workbook from fixture rows, with Excel serials like the real file. */
function buildWorkbook(change: (name: string, rows: unknown[][]) => void = () => {}) {
  const fixture = loadFixture();
  const book = XLSX.utils.book_new();
  for (const [table, { sheet, columns }] of Object.entries(SHEETS)) {
    const source = fixture[table as keyof typeof SHEETS] as unknown as Record<string, unknown>[];
    const rows = [
      Object.keys(columns),
      ...source.map((row) => Object.entries(columns).map(([name, kind]) => {
        const value = row[name];
        if (value === null) return "";
        if (kind === "time") return toSerial(value as string);
        if (kind === "date") return toSerial(`${value as string}T00:00:00`);
        return value;
      })),
    ];
    change(sheet, rows);
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(rows), sheet);
  }
  return XLSX.write(book, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
}

describe("workbook import", () => {
  it("round-trips values and keeps India clock times", () => {
    const { data } = parseWorkbook(buildWorkbook());
    expect(data.targets[0].effective_at).toBe("2025-01-15T09:00:00+05:30");
    expect(data.event[0].history_start).toBe("2025-01-15");
    expect(data.sponsor_interactions).toEqual(loadFixture().sponsor_interactions);
  });

  it("removes repeated rows", () => {
    const file = buildWorkbook((sheet, rows) => {
      if (sheet === "Sponsor interactions") rows.push(rows[1]);
    });
    expect(parseWorkbook(file).duplicatesRemoved.sponsor_interactions).toBe(1);
  });

  it("names a missing column", () => {
    const file = buildWorkbook((sheet, rows) => {
      if (sheet === "Brands") rows[0] = rows[0].map((h) => (h === "industry" ? "sector_name" : h));
    });
    expect(() => parseWorkbook(file)).toThrow('Sheet "Brands" is missing columns: industry');
  });

  it("points at a bad cell", () => {
    const file = buildWorkbook((sheet, rows) => {
      if (sheet === "Targets") rows[1] = rows[1].map(() => "soon");
    });
    expect(() => parseWorkbook(file)).toThrow('Sheet "Targets" row 2');
  });

  it("rejects one ID with two different payloads", () => {
    expect(() => dedupeById([{ id: 1, v: "a" }, { id: 1, v: "b" }], "id")).toThrow("Conflicting");
  });
});
