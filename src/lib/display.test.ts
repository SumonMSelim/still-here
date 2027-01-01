import assert from "node:assert/strict";
import { test } from "node:test";
import { localDay } from "./display.ts";

test("the day is the visitor's own, not the UTC one", () => {
  // Build servers run in UTC, where the two days are always the same and the test would prove nothing.
  process.env.TZ = "Europe/Amsterdam";
  assert.equal(localDay(new Date("2027-01-01T23:47:00Z")), "2027-01-02");
  process.env.TZ = "America/Los_Angeles";
  assert.equal(localDay(new Date("2027-01-02T04:00:00Z")), "2027-01-01");
});
