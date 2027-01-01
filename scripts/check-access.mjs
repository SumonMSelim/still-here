// Proves the database rules against a running local stack: node scripts/check-access.mjs [backend-url]
// It makes two throwaway users. Never point it at production.
import assert from "node:assert/strict";

const url = process.argv[2] ?? "http://localhost:3001";
const KEY = "hpk_v1.local";

async function call(path, { jwt, method = "GET", body, headers } = {}) {
  const response = await fetch(url + path, {
    method,
    headers: {
      apikey: KEY,
      origin: "http://localhost:3000",
      "content-type": "application/json",
      prefer: "return=representation",
      ...(jwt && { authorization: `Bearer ${jwt}` }),
      ...headers,
    },
    body: body && JSON.stringify(body),
  });
  const text = await response.text();
  return { status: response.status, data: text ? JSON.parse(text) : null, headers: response.headers };
}

async function newUser(name) {
  const password = crypto.randomUUID();
  const up = await call("/auth/sign-up/email", { method: "POST", body: { email: `${name}-${Date.now()}@example.com`, password, name } });
  assert.equal(up.status, 200, `sign-up failed: ${JSON.stringify(up.data)}`);
  const cookie = up.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  const token = await call("/auth/token", { headers: { cookie } });
  assert.ok(token.data?.token, `no token: ${token.status}`);
  return token.data.token;
}

// The backend answers 409 when a policy refuses an insert, and 403 when the role has no grant at all.
const REFUSED = 409;

const finding = { source: "cloud", account: "sam@acme.test", person: "Sam Khan", live: true, access: "admin", basis: "email", state: "left", last_used: "2026-12-19" };
const save = (jwt, findings) => call("/rest/rpc/save_review", { jwt, method: "POST", body: { p_label: "Check", p_findings: findings } });

const ana = await newUser("ana");
const ben = await newUser("ben");

const saved = await save(ana, [{ ...finding, decision: { action: "removed", note: "gone" } }, { ...finding, decision: null }]);
assert.equal(saved.status, 200);
const id = saved.data;
const mine = await call(`/rest/findings?review_id=eq.${id}&select=*,decisions(*)&order=id`, { jwt: ana });
assert.deepEqual(mine.data.map((f) => f.decisions.length), [1, 0]);
console.log("ok  the owner reads back their findings and decisions");

for (const table of ["reviews", "findings", "decisions"]) {
  assert.deepEqual((await call(`/rest/${table}`, { jwt: ben })).data, []);
  assert.notEqual((await call(`/rest/${table}`)).status, 200);
}
console.log("ok  another user reads nothing, a signed-out visitor is refused");

const intrusion = await call("/rest/findings", { jwt: ben, method: "POST", body: { ...finding, review_id: id } });
assert.equal(intrusion.status, REFUSED);
const note = await call("/rest/decisions", { jwt: ben, method: "POST", body: { finding_id: mine.data[0].id, action: "kept" } });
assert.equal(note.status, REFUSED);
await call(`/rest/reviews?id=eq.${id}`, { jwt: ben, method: "DELETE" });
assert.equal((await call(`/rest/reviews?id=eq.${id}`, { jwt: ana })).data.length, 1);
console.log("ok  another user can't add to or delete the review");

assert.equal((await call(`/rest/findings?review_id=eq.${id}`, { jwt: ana, method: "PATCH", body: { person: "Nobody" } })).status, 403);
assert.equal((await call(`/rest/findings?review_id=eq.${id}`, { jwt: ana, method: "DELETE" })).status, 403);
console.log("ok  even the owner can't edit or remove single findings");

const before = (await call("/rest/reviews", { jwt: ana })).data.length;
assert.notEqual((await save(ana, [finding, { ...finding, source: "made-up" }])).status, 200);
assert.equal((await call("/rest/reviews", { jwt: ana })).data.length, before);
console.log("ok  a save that fails half way leaves nothing behind");

const large = await save(ana, Array(5000).fill(finding));
assert.equal(large.status, 200, `large save: ${JSON.stringify(large.data)}`);
console.log("ok  5,000 accounts fit in one save");

const ask = (jwt, body = {}) => call("/rest/suggestion_requests", { jwt, method: "POST", body, headers: { prefer: "return=minimal" } });
assert.equal((await ask(ben, { created_at: "2020-01-01" })).status, 403);
const answers = [];
for (let i = 0; i < 11; i++) answers.push((await ask(ben)).status);
assert.deepEqual(answers, [...Array(10).fill(201), REFUSED]);
assert.notEqual((await ask()).status, 201);
console.log("ok  the 11th AI request in a day is refused by the database");

await call(`/rest/reviews?id=eq.${id}`, { jwt: ana, method: "DELETE" });
assert.deepEqual((await call(`/rest/findings?review_id=eq.${id}`, { jwt: ana })).data, []);
console.log("ok  deleting a review deletes its findings");
