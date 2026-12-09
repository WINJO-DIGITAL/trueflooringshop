import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseEnquiry } from "./enquiry-parse.ts";

const f = (o: Record<string, string>) => new URLSearchParams(o);

describe("parseEnquiry", () => {
  it("accepts a normal enquiry and normalises contact details", () => {
    const r = parseEnquiry(f({ name: " Sam Jones ", email: "SAM@Example.com", phone: "07700 900123", postcode: "ab1 2cd", message: "Kitchen floor", kind: "fit" }));
    assert.ok(!("error" in r));
    if (!("error" in r)) { assert.equal(r.name, "Sam Jones"); assert.equal(r.email, "sam@example.com"); assert.equal(r.kind, "fit"); }
  });
  it("needs a name and a way to reply", () => {
    assert.ok("error" in parseEnquiry(f({ email: "a@b.co" })));
    assert.ok("error" in parseEnquiry(f({ name: "Sam" })));
  });
  it("rejects a bad email and silently drops honeypot hits", () => {
    assert.ok("error" in parseEnquiry(f({ name: "Sam", email: "nope" })));
    const bot = parseEnquiry(f({ name: "Bot", email: "a@b.co", website: "spam" }));
    assert.deepEqual(bot, { error: "ok" });
  });
  it("falls back to a safe kind", () => {
    const r = parseEnquiry(f({ name: "Sam", email: "a@b.co", kind: "<script>" }));
    assert.ok(!("error" in r) && r.kind === "fit");
  });
});
