import assert from "node:assert/strict";
import { test } from "node:test";
import { fixList, matchAccounts } from "./match.ts";
import { loadSample, RECORDED_HINTS } from "./sample.ts";

const { people, accounts, errors } = loadSample("2026-12-24");

test("the sample files load without errors", () => assert.deepEqual(errors, []));

test("the sample starts with Sam's cloud admin first and four accounts to fix", () => {
  const fixes = fixList(matchAccounts(people, accounts, {}));
  assert.equal(fixes.length, 4);
  assert.deepEqual([fixes[0].account.source, fixes[0].account.access, fixes[0].account.email], ["cloud", "admin", "sam@harborpine.test"]);
});

test("the sample has four name matches and four accounts nobody claims", () => {
  const states = matchAccounts(people, accounts, {}).filter((f) => f.account.live).map((f) => f.state);
  assert.equal(states.filter((s) => s === "unsure").length, 4);
  assert.equal(states.filter((s) => s === "unknown").length, 4);
});

test("the recorded suggestion points at the right account and person", () => {
  const [[account, hint]] = Object.entries(RECORDED_HINTS);
  assert.equal(accounts.find((a) => a.id === account)?.username, "leom-freelance");
  assert.equal(people.find((p) => p.id === hint.personId)?.name, "Leo Martin");
});
