import { type Imported, readCsv } from "./import.ts";
import type { Account } from "./match.ts";

type Attached = { AttachedManagedPolicies?: { PolicyArn?: string }[] };
type User = Attached & { UserName: string; GroupList?: string[]; PermissionsBoundary?: object };
type Group = Attached & { GroupName: string };

/** AWS's own policy, not a home-made one with the same name. */
const hasAdminPolicy = (holder: Attached) =>
  (holder.AttachedManagedPolicies ?? []).some((p) => /^arn:aws[\w-]*:iam::aws:policy\/AdministratorAccess$/.test(p.PolicyArn ?? ""));

/**
 * Users proven to be full admins.
 * shortcut: custom, inline and role-based admin rights are not detected and show as "unknown", add them if users ask.
 */
function readAdmins(json: string): Set<string> {
  let details: { UserDetailList?: User[]; GroupDetailList?: Group[] };
  try {
    details = JSON.parse(json);
  } catch {
    throw new Error("The permissions file is not valid JSON.");
  }
  if (!Array.isArray(details?.UserDetailList)) throw new Error("The permissions file has no list of users.");
  const adminGroups = new Set((details.GroupDetailList ?? []).filter(hasAdminPolicy).map((g) => g.GroupName));
  return new Set(
    details.UserDetailList
      // A boundary can take admin rights away, so they are not proven.
      .filter((u) => !u.PermissionsBoundary && (hasAdminPolicy(u) || u.GroupList?.some((g) => adminGroups.has(g))))
      .map((u) => u.UserName),
  );
}

/** Reads the IAM credential report and, if given, the output of get-account-authorization-details. */
export function importAws(credentialReport: string, authorizationDetails?: string): Imported<Account> {
  const { headers, rows } = readCsv(credentialReport);
  if (!headers.includes("user") || !headers.includes("access_key_1_active")) {
    throw new Error("This is not an IAM credential report.");
  }
  const admins = authorizationDetails ? readAdmins(authorizationDetails) : new Set<string>();

  const items = rows
    .filter((cells) => cells.some((c) => c.trim()))
    .map((cells): Account => {
      const cell = (name: string) => cells[headers.indexOf(name)] ?? "";
      const username = cell("user");
      const isRoot = username === "<root_account>";
      const used = ["password_last_used", "access_key_1_last_used_date", "access_key_2_last_used_date"]
        .map((c) => cell(c).match(/^\d{4}-\d{2}-\d{2}/)?.[0])
        .filter((d) => d !== undefined);
      return {
        id: `cloud-${cell("arn") || username}`,
        source: "cloud",
        username,
        email: username.includes("@") ? username : undefined,
        live:
          isRoot ||
          ["password_enabled", "access_key_1_active", "access_key_2_active", "cert_1_active", "cert_2_active"].some(
            (c) => cell(c).toLowerCase() === "true",
          ),
        access: isRoot || admins.has(username) ? "admin" : "unknown",
        lastUsed: used.sort().at(-1),
      };
    });
  return { items, errors: [] };
}
