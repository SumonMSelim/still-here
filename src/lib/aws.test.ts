import assert from "node:assert/strict";
import { test } from "node:test";
import { importAws } from "./aws.ts";

const HEAD =
  "user,arn,user_creation_time,password_enabled,password_last_used,password_last_changed,password_next_rotation,mfa_active," +
  "access_key_1_active,access_key_1_last_rotated,access_key_1_last_used_date,access_key_1_last_used_region,access_key_1_last_used_service," +
  "access_key_2_active,access_key_2_last_rotated,access_key_2_last_used_date,access_key_2_last_used_region,access_key_2_last_used_service," +
  "cert_1_active,cert_1_last_rotated,cert_2_active,cert_2_last_rotated,additional_credentials_info";

function row(user: string, over: Record<string, string> = {}) {
  const base: Record<string, string> = {
    user, arn: `arn:aws:iam::111122223333:user/${user}`, password_enabled: "false", password_last_used: "N/A",
    access_key_1_active: "false", access_key_1_last_used_date: "N/A", access_key_2_active: "false",
    access_key_2_last_used_date: "N/A", cert_1_active: "false", cert_2_active: "false",
  };
  return HEAD.split(",").map((h) => ({ ...base, ...over })[h] ?? "").join(",");
}

const ADMIN = { PolicyName: "AdministratorAccess", PolicyArn: "arn:aws:iam::aws:policy/AdministratorAccess" };

function details(user: object, groups: object[] = []) {
  return JSON.stringify({ UserDetailList: [{ UserName: "sam", GroupList: [], AttachedManagedPolicies: [], ...user }], GroupDetailList: groups });
}

function access(json?: string) {
  return importAws([HEAD, row("sam", { password_enabled: "true" })].join("\n"), json).items[0].access;
}

test("a password, key or certificate makes a user live", () => {
  const csv = [HEAD, row("none"), row("pw", { password_enabled: "true" }), row("key", { access_key_2_active: "true" }), row("cert", { cert_1_active: "true" })].join("\n");
  assert.deepEqual(importAws(csv).items.map((a) => a.live), [false, true, true, true]);
});

test("last used is the latest of password and keys", () => {
  const csv = [HEAD, row("sam", {
    password_last_used: "2026-05-01T10:00:00+00:00", access_key_1_last_used_date: "2026-11-02T10:00:00+00:00", access_key_2_last_used_date: "no_information",
  })].join("\n");
  assert.equal(importAws(csv).items[0].lastUsed, "2026-11-02");
});

test("without the permissions file, access is unknown", () => assert.equal(access(), "unknown"));

test("a direct admin policy proves admin", () => {
  assert.equal(access(details({ AttachedManagedPolicies: [ADMIN] })), "admin");
});

test("an admin policy through a group proves admin", () => {
  assert.equal(access(details({ GroupList: ["ops"] }, [{ GroupName: "ops", AttachedManagedPolicies: [ADMIN] }])), "admin");
});

test("a home-made policy with the admin name proves nothing", () => {
  const fake = { PolicyName: "AdministratorAccess", PolicyArn: "arn:aws:iam::111122223333:policy/AdministratorAccess" };
  assert.equal(access(details({ AttachedManagedPolicies: [fake] })), "unknown");
});

test("a permissions boundary means admin is not proven", () => {
  assert.equal(access(details({ AttachedManagedPolicies: [ADMIN], PermissionsBoundary: { PermissionsBoundaryArn: "arn:x" } })), "unknown");
});

test("the root account is a live admin", () => {
  const { items } = importAws([HEAD, row("<root_account>", { password_enabled: "not_supported" })].join("\n"));
  assert.deepEqual([items[0].live, items[0].access], [true, "admin"]);
});

test("the wrong files are refused with a clear message", () => {
  assert.throws(() => importAws("Name,Email\nA,a@x.test\n"), /credential report/);
  assert.throws(() => access("not json"), /permissions file/);
  assert.throws(() => access("{}"), /permissions file/);
});
