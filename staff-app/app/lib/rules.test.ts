import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildOpenStarts,
  canCustomerRespond,
  dedupeKey,
  formatGbp,
  formatQty,
  isQuoteExpired,
  lineTotalPence,
  londonLocalToUtc,
  londonDateString,
  formatClock,
  quoteTotals,
  reminderKindsDue,
  validateOfferSlots,
} from "./rules.ts";

describe("money", () => {
  it("formats pence and quantities", () => {
    assert.equal(formatGbp(12550), "£125.50");
    assert.equal(formatGbp(0), "£0.00");
    assert.equal(formatQty(2500), "2.5");
    assert.equal(formatQty(1000), "1");
  });

  it("totals labour and materials and adds VAT only when registered", () => {
    const items = [
      { quantityMilli: 1000, unitPence: 8000 },
      { quantityMilli: 2500, unitPence: 2000 },
    ];
    assert.equal(lineTotalPence(2500, 2000), 5000);
    const plain = quoteTotals(items, false, 2000);
    assert.deepEqual(plain, { subtotalPence: 13000, vatPence: 0, totalPence: 13000 });
    const taxed = quoteTotals(items, true, 2000);
    assert.equal(taxed.vatPence, 2600);
    assert.equal(taxed.totalPence, 15600);
  });
});

describe("dedupe", () => {
  it("treats spacing and case as the same enquiry", () => {
    assert.equal(
      dedupeKey(" Ada@Example.com ", "SW1A 1AA", "  Replace  hall  "),
      dedupeKey("ada@example.com", "sw1a1aa", "replace hall"),
    );
  });
});

describe("london time", () => {
  it("converts winter GMT and summer BST", () => {
    assert.equal(londonLocalToUtc("2026-01-15", "10:30"), "2026-01-15T10:30:00.000Z");
    assert.equal(londonLocalToUtc("2026-07-15", "10:30"), "2026-07-15T09:30:00.000Z");
  });
});

describe("offer slots", () => {
  const now = new Date("2026-11-21T09:00:00.000Z");

  it("rejects overlaps, the past, and more than 10", () => {
    const clash = validateOfferSlots({
      starts: ["2026-11-21T12:00:00.000Z", "2026-11-21T12:30:00.000Z"],
      durationMin: 60,
      windowDays: 7,
      now,
      busy: [],
    });
    assert.equal(clash.ok, false);

    const past = validateOfferSlots({
      starts: ["2026-11-21T09:10:00.000Z"],
      durationMin: 60,
      windowDays: 7,
      now,
      busy: [],
    });
    assert.equal(past.ok, false);

    const tooMany = validateOfferSlots({
      starts: Array.from({ length: 11 }, (_, i) => new Date(now.getTime() + (i + 2) * 3600_000).toISOString()),
      durationMin: 30,
      windowDays: 7,
      now,
      busy: [],
    });
    assert.equal(tooMany.ok, false);
  });

  it("rejects a slot that clashes with a booked visit", () => {
    const result = validateOfferSlots({
      starts: ["2026-11-22T10:00:00.000Z"],
      durationMin: 60,
      windowDays: 7,
      now,
      busy: [{ startsAt: "2026-11-22T10:30:00.000Z", endsAt: "2026-11-22T11:30:00.000Z" }],
    });
    assert.equal(result.ok, false);
  });

  it("accepts two separate future times", () => {
    const result = validateOfferSlots({
      starts: ["2026-11-22T10:00:00.000Z", "2026-11-23T14:00:00.000Z"],
      durationMin: 60,
      windowDays: 7,
      now,
      busy: [],
    });
    assert.equal(result.ok, true);
    if (result.ok) assert.equal(result.slots.length, 2);
  });
});

describe("open diary", () => {
  it("offers weekday hours and skips a clash", () => {
    const now = new Date("2026-11-16T08:00:00.000Z");
    const starts = buildOpenStarts({
      now,
      windowDays: 1,
      visitMinutes: 60,
      days: [1],
      start: "09:00",
      end: "12:00",
      busy: [{ startsAt: londonLocalToUtc("2026-11-16", "10:00"), endsAt: londonLocalToUtc("2026-11-16", "11:00") }],
    });
    assert.deepEqual(starts, [
      londonLocalToUtc("2026-11-16", "09:00"),
      londonLocalToUtc("2026-11-16", "11:00"),
    ]);
  });
});

describe("quotes and reminders", () => {
  it("expires a sent quote the day after its validity date", () => {
    assert.equal(isQuoteExpired("sent", "2026-11-20", "2026-11-21"), true);
    assert.equal(isQuoteExpired("sent", "2026-11-21", "2026-11-21"), false);
    assert.equal(isQuoteExpired("draft", "2026-11-01", "2026-11-21"), false);
    assert.equal(canCustomerRespond("sent", "2026-11-21", "2026-11-21"), true);
    assert.equal(canCustomerRespond("accepted", "2026-12-01", "2026-11-21"), false);
  });

  it("fires the morning reminder, the 30-minute reminder and the customer reminder once", () => {
    const startsAt = new Date("2026-11-21T15:00:00.000Z");
    const morning = reminderKindsDue({
      now: new Date("2026-11-21T08:00:00.000Z"),
      startsAt,
      morningHour: 7,
      customerHours: 24,
      already: [],
    });
    assert.deepEqual(morning.sort(), ["customer", "owner_morning"]);

    const soon = reminderKindsDue({
      now: new Date("2026-11-21T14:40:00.000Z"),
      startsAt,
      morningHour: 7,
      customerHours: 24,
      already: ["owner_morning", "customer"],
    });
    assert.deepEqual(soon, ["owner_30"]);

    const again = reminderKindsDue({
      now: new Date("2026-11-21T14:50:00.000Z"),
      startsAt,
      morningHour: 7,
      customerHours: 24,
      already: ["owner_morning", "customer", "owner_30"],
    });
    assert.deepEqual(again, []);
  });
});

describe("clock changes", () => {
  it("keeps working-hour visits on the right wall time across the spring change", () => {
    // Clocks go forward on Sunday 28 March 2027: 09:00 that day is 08:00 UTC, the day before is 09:00 UTC.
    assert.equal(londonLocalToUtc("2027-03-27", "09:00"), "2027-03-27T09:00:00.000Z");
    assert.equal(londonLocalToUtc("2027-03-28", "09:00"), "2027-03-28T08:00:00.000Z");
  });

  it("keeps working-hour visits on the right wall time across the autumn change", () => {
    // Clocks go back on Sunday 25 October 2026.
    assert.equal(londonLocalToUtc("2026-10-24", "09:00"), "2026-10-24T08:00:00.000Z");
    assert.equal(londonLocalToUtc("2026-10-25", "09:00"), "2026-10-25T09:00:00.000Z");
  });

  it("maps the hour that does not exist on the spring day to a real instant, never a crash", () => {
    const iso = londonLocalToUtc("2027-03-28", "01:30");
    assert.ok(!Number.isNaN(new Date(iso).getTime()));
  });

  it("offers hourly visits at 09:00, 10:00 and 11:00 London time on and around the change", () => {
    const starts = buildOpenStarts({
      now: new Date("2026-10-20T08:00:00.000Z"),
      windowDays: 8,
      visitMinutes: 60,
      days: [1, 2, 3, 4, 5, 6, 7],
      start: "09:00",
      end: "12:00",
      busy: [],
    });
    for (const day of ["2026-10-24", "2026-10-25", "2026-10-26"]) {
      const clocks = starts.filter((iso) => londonDateString(new Date(iso)) === day).map(formatClock);
      assert.deepEqual(clocks, ["09:00", "10:00", "11:00"], day);
    }
  });
});
