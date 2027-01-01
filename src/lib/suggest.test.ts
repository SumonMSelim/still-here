import assert from "node:assert/strict";
import { test } from "node:test";
import type { Finding, Person } from "./match.ts";
import { buildRequest, isRequest, readSuggestions } from "./suggest.ts";

const request = { people: ["Maya Ito", "Leo Martin"], accounts: [{ username: "leom-freelance", name: "" }, { username: "bot", name: "" }] };

test("the request holds names and usernames, never full emails or who left", () => {
  const leo: Person = { id: "leo", name: "Leo Martin", email: "leo@acme.test", status: "left", lastDay: "2026-10-30" };
  const finding = (over: object): Finding => ({ account: { id: "a", source: "code", live: true, access: "admin", ...over }, state: "unknown", basis: "none" });
  assert.deepEqual(buildRequest([finding({ username: "leom", email: "x@private.test" }), finding({ email: "lm@private.test" })], [leo]), {
    people: ["Leo Martin"],
    accounts: [{ username: "leom", name: "" }, { username: "lm", name: "" }],
  });
});

test("only well-formed requests are accepted", () => {
  assert.equal(isRequest(request), true);
  const bad = [null, {}, { ...request, people: [] }, { ...request, people: [1] }, { ...request, accounts: [{}] }, { ...request, accounts: [null] },
    { ...request, people: ["x".repeat(101)] }, { ...request, people: Array(301).fill("a") }];
  for (const body of bad) assert.equal(isRequest(body), false);
});

test("made-up, repeated and malformed answers are dropped", () => {
  const good = { account: 0, person: 1, reason: "leo + m" };
  const matches = [good, { account: 0, person: 0 }, { account: 9, person: 0 }, { account: 1, person: 7 }, { account: "1", person: 0 }, { account: -1, person: 0 }, null];
  assert.deepEqual(readSuggestions({ matches }, request), [good]);
  assert.deepEqual(readSuggestions("nonsense", request), []);
  assert.deepEqual(readSuggestions(null, request), []);
});

test("a short name that two people share is never turned into a suggestion", () => {
  const accounts = [{ username: "lm-dev", name: "" }, { username: "leom-freelance", name: "" }];
  const matches = [{ account: 0, person: 0, reason: "LM" }, { account: 1, person: 0, reason: "leo + m" }];
  assert.deepEqual(readSuggestions({ matches }, { people: ["Leo Martin", "Lucas Meyer"], accounts }), [matches[1]]);
  assert.deepEqual(readSuggestions({ matches }, { people: ["Leo Martin", "Maya Ito"], accounts }), matches);
  const smith = { people: ["Anna Smith", "Adam Smith"], accounts: [{ username: "asmith", name: "" }] };
  assert.deepEqual(readSuggestions({ matches: [{ account: 0, person: 0, reason: "a + smith" }] }, smith), []);
});
