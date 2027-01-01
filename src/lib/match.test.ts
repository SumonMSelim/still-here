import assert from "node:assert/strict";
import { test } from "node:test";
import { type Account, fixList, leaverCards, matchAccounts, type Person } from "./match.ts";

const sam: Person = { id: "sam", name: "Sam Khan", email: "sam@acme.test", status: "left" };
const maya: Person = { id: "maya", name: "Maya Ito", email: "maya@acme.test", status: "current" };

function account(over: Partial<Account>): Account {
  return { id: "a1", source: "code", live: true, access: "unknown", ...over };
}

function one(people: Person[], over: Partial<Account>, links = {}) {
  return matchAccounts(people, [account(over)], links)[0];
}

test("same email ignoring case is a certain match to a leaver", () => {
  const f = one([sam, maya], { email: "SAM@acme.test" });
  assert.deepEqual([f.state, f.basis, f.personId], ["left", "email", "sam"]);
});

test("same email as a current person is current", () => {
  assert.equal(one([sam, maya], { email: "maya@acme.test" }).state, "current");
});

test("same full name is only unsure, never left", () => {
  const f = one([sam, maya], { username: "skhan-dev", name: "sam  KHAN" });
  assert.deepEqual([f.state, f.basis, f.personId], ["unsure", "name", "sam"]);
});

test("two people with the same name give no suggestion", () => {
  const f = one([sam, { ...sam, id: "sam2", email: "sam2@acme.test" }], { name: "Sam Khan" });
  assert.deepEqual([f.state, f.personId], ["unknown", undefined]);
});

test("two accounts with the same name in one source give no suggestion", () => {
  const found = matchAccounts([sam], [account({ name: "Sam Khan" }), account({ id: "a2", name: "Sam Khan" })], {});
  assert.deepEqual(found.map((f) => f.state), ["unknown", "unknown"]);
});

test("the same name in two different sources is still suggested", () => {
  const found = matchAccounts([sam], [account({ name: "Sam Khan" }), account({ id: "a2", source: "chat", name: "Sam Khan" })], {});
  assert.deepEqual(found.map((f) => f.state), ["unsure", "unsure"]);
});

test("an account missing from the staff list is unknown, not left", () => {
  assert.equal(one([sam], { username: "deploy-bot" }).state, "unknown");
});

test("accents are ignored in names but vowel signs in other scripts are not", () => {
  assert.equal(one([{ ...sam, name: "José Díaz" }], { name: "Jose Diaz" }).state, "unsure");
  assert.equal(one([{ ...sam, name: "কি" }], { name: "কা" }).state, "unknown");
});

test("a confirmed link decides the state", () => {
  const f = one([sam], { username: "skhan-dev" }, { a1: "sam" });
  assert.deepEqual([f.state, f.basis], ["left", "confirmed"]);
});

test("a user can mark an account as not a person", () => {
  assert.equal(one([sam], { username: "deploy-bot" }, { a1: "not-a-person" }).state, "not-a-person");
});

test("a rejected name suggestion becomes unknown", () => {
  assert.equal(one([sam], { name: "Sam Khan" }, { a1: "nobody" }).state, "unknown");
});

test("the fix list holds live leaver accounts, admins first, then most recently used", () => {
  const email = "sam@acme.test";
  const found = matchAccounts([sam, maya], [
    account({ id: "never", email }),
    account({ id: "old", email, lastUsed: "2026-01-01" }),
    account({ id: "new", email, lastUsed: "2026-12-01" }),
    account({ id: "admin", email, access: "admin" }),
    account({ id: "suspended", email, live: false }),
    account({ id: "current", email: "maya@acme.test" }),
  ], {});
  assert.deepEqual(fixList(found).map((f) => f.account.id), ["admin", "new", "old", "never"]);
});

test("a leaver is gone only when every account is removed and no possible one is open", () => {
  const people = [sam, { ...sam, id: "leo", name: "Leo Martin", email: "leo@acme.test" }, maya];
  const accounts = [
    account({ id: "mail", source: "email", email: "sam@acme.test" }),
    account({ id: "git", name: "Sam Khan" }),
    account({ id: "leo-off", email: "leo@acme.test", live: false }),
  ];
  const stamp = (links: Record<string, string>, removed: string[]) =>
    leaverCards(people, matchAccounts(people, accounts, links), removed).map((c) => [c.person.id, c.stamp]);
  assert.deepEqual(stamp({}, []), [["sam", "still here"]]);
  assert.deepEqual(stamp({}, ["mail"]), [["sam", "not sure"]]);
  assert.deepEqual(stamp({ git: "sam" }, ["mail"]), [["sam", "still here"]]);
  assert.deepEqual(stamp({ git: "sam" }, ["mail", "git"]), [["sam", "gone"]]);
});
