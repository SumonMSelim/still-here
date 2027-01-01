import assert from "node:assert/strict";
import { test } from "node:test";
import { guessColumns, importAccounts, importStaff, readCsv } from "./import.ts";

const TODAY = "2026-12-24";

function staff(csv: string) {
  const table = readCsv(csv);
  return importStaff(table, guessColumns(table.headers), TODAY);
}

function accounts(csv: string) {
  const table = readCsv(csv);
  return importAccounts(table, guessColumns(table.headers), "chat");
}

test("staff with a past last day have left", () => {
  const { items, errors } = staff("Name,Email,Last day\nSam Khan,sam@acme.test,2026-03-14\n");
  assert.deepEqual(errors, []);
  assert.equal(items[0].status, "left");
});

test("a last day today or later still counts as current, whatever the status says", () => {
  const { items } = staff("Name,Email,Status,Last day\nA,a@x.test,Left,2026-12-24\nB,b@x.test,Leaving,2026-12-31\n");
  assert.deepEqual(items.map((p) => p.status), ["current", "current"]);
});

test("status is used when there is no last day", () => {
  const { items } = staff("Name,Email,Status\nA,a@x.test,Terminated\nB,b@x.test,Active\nC,c@x.test,\n");
  assert.deepEqual(items.map((p) => p.status), ["left", "current", "current"]);
});

test("an unreadable status or date is an error, never a silent current", () => {
  const { items, errors } = staff("Name,Email,Status,Last day\nA,a@x.test,Zzz,\nB,b@x.test,,03/04/2026\nC,c@x.test,,2026-02-30\n");
  assert.deepEqual(items, []);
  assert.deepEqual(errors.map((e) => e.row), [2, 3, 4]);
});

test("the same staff email twice is an error", () => {
  const { items, errors } = staff("Name,Email\nA,a@x.test\nA,A@x.test\n");
  assert.equal(items.length, 1);
  assert.equal(errors[0].row, 3);
});

test("semicolon files with a byte order mark work", () => {
  const { items } = staff("\uFEFFName;Email;Last day\n\"Khan; Sam\";sam@acme.test;2026-03-14\n");
  assert.deepEqual([items[0].name, items[0].status], ["Khan; Sam", "left"]);
});

test("an account row that identifies nobody is rejected with its row number", () => {
  const { items, errors } = accounts("Name,Email,Username,Status\nSam,sam@acme.test,sam,Active\n,,,Active\n\nMaya,,,\n");
  assert.equal(items.length, 2);
  assert.deepEqual(errors.map((e) => e.row), [3]);
});

test("suspended accounts are not live, and an unknown status counts as live", () => {
  const { items } = accounts("Email,Status\na@x.test,Suspended\nb@x.test,Deactivated\nc@x.test,Zzz\nd@x.test,\n");
  assert.deepEqual(items.map((a) => a.live), [false, false, true, true]);
});

test("owners and admins are recognized, a missing role is unknown", () => {
  const { items } = accounts("Email,Role\na@x.test,Owner\nb@x.test,Member\nc@x.test,\n");
  assert.deepEqual(items.map((a) => a.access), ["admin", "member", "unknown"]);
});

test("a username that is an email address is used as the email", () => {
  assert.equal(accounts("Username\nsam@acme.test\n").items[0].email, "sam@acme.test");
});

test("a file with no identifying column is refused", () => {
  assert.throws(() => accounts("Color,Size\nred,1\n"), /name, email or username/);
});

test("a chat export that puts the role in the status column still shows admins and deactivated members", () => {
  const { items } = accounts("username,email,status,fullname\nmaya,maya@x.test,Admin,Maya Ito\nsam,sam@x.test,Deactivated,Sam Khan\n");
  assert.deepEqual(items.map((a) => [a.name, a.access, a.live]), [["Maya Ito", "admin", true], ["Sam Khan", "unknown", false]]);
});

test("a person without a name is shown by email", () => {
  assert.equal(staff("Email\nsam@acme.test\n").items[0].name, "sam@acme.test");
});
