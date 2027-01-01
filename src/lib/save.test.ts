import assert from "node:assert/strict";
import { test } from "node:test";
import { type Account, matchAccounts, type Person } from "./match.ts";
import { buildSave } from "./save.ts";

const sam: Person = { id: "sam", name: "Sam Khan", email: "sam@acme.test", status: "left" };
const maya: Person = { id: "maya", name: "Maya Ito", email: "maya@acme.test", status: "current" };

function account(over: Partial<Account>): Account {
  return { id: "a1", source: "code", live: true, access: "unknown", ...over };
}

test("a save records the finding and the user's confirmed link", () => {
  const found = matchAccounts([sam, maya], [account({ id: "a1", email: "SAM@acme.test", access: "admin", lastUsed: "2026-03-12" })], {});
  const rows = buildSave(found, {}, [], [sam, maya]);
  assert.deepEqual(rows[0], {
    source: "code",
    account: "SAM@acme.test",
    person: "Sam Khan",
    live: true,
    access: "admin",
    basis: "email",
    state: "left",
    last_used: "2026-03-12",
    decision: null,
  });
});

test("every user choice becomes a decision, with removed before a link", () => {
  const found = matchAccounts([sam, maya], [
    account({ id: "linked", email: "maya@acme.test" }),
    account({ id: "bot", username: "deploy-bot" }),
    account({ id: "unknown", username: "zz" }),
    account({ id: "gone", email: "sam@acme.test" }),
    account({ id: "both", email: "sam@acme.test" }),
  ], { linked: "maya", bot: "not-a-person", unknown: "nobody", gone: "sam" });
  const rows = buildSave(found, { linked: "maya", bot: "not-a-person", unknown: "nobody", gone: "sam" }, ["gone", "both"], [sam, maya]);
  assert.deepEqual(rows.map((r) => r.decision), [
    { action: "confirmed", note: "Maya Ito" },
    { action: "not-a-person", note: null },
    { action: "kept", note: "Nobody on the staff list matches." },
    { action: "removed", note: "Marked as removed. A new export will prove it." },
    { action: "removed", note: "Marked as removed. A new export will prove it." },
  ]);
});
