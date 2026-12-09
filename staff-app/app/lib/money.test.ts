import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  MAX_TOTAL_PENCE,
  depositPence,
  formatGbp,
  isImageData,
  isValidVatBps,
  parsePriceToPence,
  parseQtyToMilli,
  planAmountPence,
  quoteTotals,
  safeFilename,
} from "./rules.ts";

describe("parsePriceToPence: strict UK format, integer pence", () => {
  const good: [string, number][] = [
    ["0", 0], ["0.5", 50], ["12", 1200], ["12.5", 1250], ["12.50", 1250], ["£12.50", 1250], ["£ 12.50", 1250], [" 12.50 ", 1250],
    ["1,250", 125000], ["1,250.00", 125000], ["£1,250.99", 125099], ["9,999,999", 999999900], ["0.07", 7], ["10000000", 1_000_000_000],
  ];
  for (const [text, pence] of good) it(`accepts ${JSON.stringify(text)} as ${pence}p`, () => assert.equal(parsePriceToPence(text), pence));

  const bad = ["12,345,678", 
    "12,50", "1,25", "1,2500", "1.250,00", "£12.50£", "12.505", "12.", ".5", "-5", "+5", "(5)", "1e3", "1E3", "0x10", "Infinity", "NaN", "",
    "  ", "12 50", "1 250", "£", "abc", "12.5.0", "012", "00.50", "٣٤", "１２", "10000001", "99999999999999999999", "£1,23,456",
  ];
  for (const text of bad) it(`refuses ${JSON.stringify(text)}`, () => assert.equal(parsePriceToPence(text), null));

  it("refuses non-strings and absurd lengths", () => {
    assert.equal(parsePriceToPence(12 as unknown as string), null);
    assert.equal(parsePriceToPence(null as unknown as string), null);
    assert.equal(parsePriceToPence(`1${"0".repeat(40)}`), null);
  });
  it("never returns a fraction of a penny", () => {
    for (const t of ["0.01", "19.99", "0.1", "1.1", "4.35", "8.2", "1234.56"]) assert.ok(Number.isInteger(parsePriceToPence(t)), t);
    assert.equal(parsePriceToPence("4.35"), 435);
    assert.equal(parsePriceToPence("8.2"), 820);
    assert.equal(parsePriceToPence("1.1"), 110);
  });
});

describe("parseQtyToMilli", () => {
  it("accepts plain decimals and refuses nonsense", () => {
    assert.equal(parseQtyToMilli("1"), 1000);
    assert.equal(parseQtyToMilli("2.5"), 2500);
    assert.equal(parseQtyToMilli("0.001"), 1);
    for (const bad of ["", "abc", "-1", "0", "1e3", "Infinity", "NaN", "1,5"]) assert.equal(parseQtyToMilli(bad), null, bad);
    assert.equal(parseQtyToMilli(5 as unknown as string), null);
  });
});

describe("quoteTotals: VAT and totals", () => {
  const line = (qty: number, unit: number, kind = "labour") => ({ quantityMilli: qty, unitPence: unit, kind });
  it("adds VAT only when registered, rounding the VAT to the nearest penny", () => {
    assert.deepEqual(quoteTotals([line(1000, 10000)], false, 2000), { subtotalPence: 10000, vatPence: 0, totalPence: 10000 });
    assert.deepEqual(quoteTotals([line(1000, 10000)], true, 2000), { subtotalPence: 10000, vatPence: 2000, totalPence: 12000 });
    // 20% of £0.07 = 1.4p -> 1p; of £0.08 = 1.6p -> 2p; of £0.075.. halves go up
    assert.equal(quoteTotals([line(1000, 7)], true, 2000).vatPence, 1);
    assert.equal(quoteTotals([line(1000, 8)], true, 2000).vatPence, 2);
    assert.equal(quoteTotals([line(1000, 25)], true, 2000).vatPence, 5);
    assert.equal(quoteTotals([line(1000, 2)], true, 2500).vatPence, 1);
  });
  it("rounds each line to whole pence (quantity in thousandths)", () => {
    assert.equal(quoteTotals([line(2500, 333)], false, 0).subtotalPence, 833); // 2.5 x 3.33 = 8.325 -> 8.33
    assert.equal(quoteTotals([line(333, 100)], false, 0).subtotalPence, 33);
  });
  it("a discount cannot take the total below zero", () => {
    assert.equal(quoteTotals([line(1000, 1000), { quantityMilli: 1000, unitPence: 5000, kind: "discount" }], false, 0).totalPence, 0);
  });
  it("refuses an invalid VAT rate, instead of producing a wrong total", () => {
    for (const bps of [-1, 3001, 10000, 2000.5, Number.NaN, Number.POSITIVE_INFINITY]) assert.throws(() => quoteTotals([line(1000, 100)], true, bps), RangeError);
    // not registered: the stored rate is irrelevant
    assert.doesNotThrow(() => quoteTotals([line(1000, 100)], false, 99999));
  });
  it("refuses lines that are not safe integers, and totals above the cap", () => {
    assert.throws(() => quoteTotals([line(1000.5, 100)], false, 0), RangeError);
    assert.throws(() => quoteTotals([line(1000, Number.NaN)], false, 0), RangeError);
    assert.throws(() => quoteTotals([line(Number.MAX_SAFE_INTEGER, 100)], false, 0), RangeError);
    assert.throws(() => quoteTotals([line(1_000_000_000, 100_000_000)], false, 0), RangeError);
    assert.ok(MAX_TOTAL_PENCE <= Number.MAX_SAFE_INTEGER / 10);
  });
  it("many small lines add up exactly (no floating-point drift)", () => {
    const lines = Array.from({ length: 1000 }, () => line(1000, 10));
    assert.equal(quoteTotals(lines, false, 0).totalPence, 10000);
  });
});

describe("isValidVatBps", () => {
  it("accepts 0 to 30% in whole basis points only", () => {
    for (const ok of [0, 500, 2000, 3000]) assert.equal(isValidVatBps(ok), true);
    for (const bad of [-1, 3001, 20.5, "2000", null, undefined, Number.NaN]) assert.equal(isValidVatBps(bad), false);
  });
});

describe("formatGbp", () => {
  it("never shows NaN, Infinity or a fraction of a penny", () => {
    assert.equal(formatGbp(Number.NaN), "—");
    assert.equal(formatGbp(Number.POSITIVE_INFINITY), "—");
    assert.equal(formatGbp(undefined as unknown as number), "—");
    assert.equal(formatGbp(1), "£0.01");
    assert.equal(formatGbp(100000000), "£1,000,000.00");
    assert.equal(formatGbp(-250), "-£2.50");
  });
});

describe("deposit and plan amounts", () => {
  it("rounds to a whole penny, never above the total, never negative", () => {
    assert.equal(depositPence(10001, 5000), 5001); // 5000.5 rounds up
    assert.equal(depositPence(333, 3333), 111);
    assert.equal(depositPence(10000, 20000), 10000);
    assert.equal(depositPence(10000, -5), 0);
    assert.equal(depositPence(-5, 5000), 0);
    assert.equal(depositPence(Number.NaN, 5000), 0);
    assert.equal(depositPence(10000, Number.NaN), 0);
  });
  it("full plan is the whole total, deposit plan the deposit; balance never double counts", () => {
    assert.equal(planAmountPence("full", 12345, 5000), 12345);
    assert.equal(planAmountPence("deposit", 12345, 5000), 6173);
    assert.equal(12345 - planAmountPence("deposit", 12345, 5000), 6172);
  });
});

describe("image uploads are checked by content, not by the declared type", () => {
  const b64 = (bytes: number[]) => Buffer.from(bytes).toString("base64");
  const pad = (bytes: number[]) => b64([...bytes, ...Array(40).fill(0)]);
  it("accepts real JPEG, PNG and WEBP headers", () => {
    assert.equal(isImageData("image/jpeg", pad([0xff, 0xd8, 0xff, 0xe0])), true);
    assert.equal(isImageData("image/png", pad([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), true);
    assert.equal(isImageData("image/webp", pad([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50])), true);
  });
  it("refuses a mismatch, markup, bad base64 and oversize", () => {
    assert.equal(isImageData("image/png", pad([0xff, 0xd8, 0xff, 0xe0])), false);
    assert.equal(isImageData("image/jpeg", Buffer.from("<svg onload=alert(1)></svg>          ").toString("base64")), false);
    assert.equal(isImageData("image/svg+xml", pad([0xff, 0xd8, 0xff])), false);
    assert.equal(isImageData("image/png", "not base64!!"), false);
    assert.equal(isImageData("image/png", ""), false);
    assert.equal(isImageData("image/png", `iVBORw0KGgo${"A".repeat(800_000)}`), false);
    assert.equal(isImageData("image/png", 5 as unknown as string), false);
  });
});

describe("safeFilename", () => {
  it("strips paths, control characters and markup, and never returns an empty name", () => {
    assert.equal(safeFilename("../../etc/passwd"), "passwd");
    assert.equal(safeFilename("C:\\Users\\me\\floor.png"), "floor.png");
    assert.equal(safeFilename("a\u0000b<script>.png"), "abscript.png");
    assert.equal(safeFilename(""), "photo.jpg");
    assert.equal(safeFilename("///"), "photo.jpg");
    assert.ok(safeFilename("x".repeat(500)).length <= 120);
  });
});
