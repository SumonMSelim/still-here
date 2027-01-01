import { importAws } from "./aws.ts";
import { guessColumns, importAccounts, importStaff, readCsv } from "./import.ts";

/** A made-up company. It goes through the same importers as real files. */
export const SAMPLE_COMPANY = "Harbor & Pine";

const STAFF = `Name,Email,Last day
Maya Ito,maya@harborpine.test,
Tom Becker,tom@harborpine.test,
Aisha Bello,aisha@harborpine.test,
Lucas Meyer,lucas@harborpine.test,
Nora Lind,nora@harborpine.test,
Diego Santos,diego@harborpine.test,
Sam Khan,sam@harborpine.test,2026-03-14
Priya Nair,priya@harborpine.test,2026-08-28
Leo Martin,leo@harborpine.test,2026-10-30`;

const EMAIL = `Full name,Email,Status,Role,Last sign in
Maya Ito,maya@harborpine.test,Active,Super admin,2026-12-23
Tom Becker,tom@harborpine.test,Active,Member,2026-12-23
Aisha Bello,aisha@harborpine.test,Active,Member,2026-12-22
Lucas Meyer,lucas@harborpine.test,Active,Member,2026-12-23
Nora Lind,nora@harborpine.test,Active,Member,2026-12-21
Diego Santos,diego@harborpine.test,Active,Member,2026-12-23
Sam Khan,sam@harborpine.test,Suspended,Member,2026-03-13
Priya Nair,priya@harborpine.test,Active,Member,2026-11-19
Leo Martin,leo@harborpine.test,Suspended,Member,2026-10-30`;

const CHAT = `Display name,Email,Status,Role,Last active
Maya Ito,maya@harborpine.test,Active,Owner,2026-12-23
Tom Becker,tom@harborpine.test,Active,Member,2026-12-23
Aisha Bello,aisha@harborpine.test,Active,Member,2026-12-23
Lucas Meyer,lucas@harborpine.test,Active,Member,2026-12-23
Nora Lind,nora@harborpine.test,Active,Member,2026-12-22
Diego Santos,diego@harborpine.test,Active,Member,2026-12-23
Sam Khan,sam@harborpine.test,Active,Member,2026-04-02
Priya Nair,priya@harborpine.test,Active,Member,2026-12-18
Leo Martin,leo@harborpine.test,Deactivated,Member,2026-10-30`;

const CODE = `Username,Display name,Role
maya-ito,Maya Ito,Owner
tbecker,Tom Becker,Member
diego-codes,Diego Santos,Member
skhan-dev,Sam Khan,Owner
leom-freelance,,Member
harborpine-bot,,Member`;

const CLOUD_REPORT = `user,arn,password_enabled,password_last_used,access_key_1_active,access_key_1_last_used_date
<root_account>,arn:aws:iam::111122223333:root,not_supported,2025-01-09T08:12:00+00:00,false,N/A
maya@harborpine.test,arn:aws:iam::111122223333:user/maya@harborpine.test,true,2026-12-20T09:30:00+00:00,false,N/A
diego@harborpine.test,arn:aws:iam::111122223333:user/diego@harborpine.test,true,2026-12-22T14:02:00+00:00,true,2026-12-23T16:40:00+00:00
sam@harborpine.test,arn:aws:iam::111122223333:user/sam@harborpine.test,false,2026-03-12T11:20:00+00:00,true,2026-12-19T02:47:00+00:00
deploy-bot,arn:aws:iam::111122223333:user/deploy-bot,false,N/A,true,2026-12-23T18:05:00+00:00`;

const ADMIN_POLICY = [{ PolicyArn: "arn:aws:iam::aws:policy/AdministratorAccess" }];

const CLOUD_PERMISSIONS = JSON.stringify({
  UserDetailList: [
    { UserName: "maya@harborpine.test", GroupList: ["platform"] },
    { UserName: "sam@harborpine.test", GroupList: ["platform"] },
  ],
  GroupDetailList: [{ GroupName: "platform", AttachedManagedPolicies: ADMIN_POLICY }],
});

export function loadSample(today: string) {
  const read = (csv: string) => {
    const table = readCsv(csv);
    return [table, guessColumns(table.headers)] as const;
  };
  const staff = importStaff(...read(STAFF), today);
  const lists = [
    importAws(CLOUD_REPORT, CLOUD_PERMISSIONS),
    importAccounts(...read(CODE), "code"),
    importAccounts(...read(EMAIL), "email"),
    importAccounts(...read(CHAT), "chat"),
  ];
  return {
    people: staff.items,
    accounts: lists.flatMap((l) => l.items),
    errors: [staff, ...lists].flatMap((l) => l.errors),
  };
}

/** What the model answered for this sample, recorded so the public demo needs no sign-in. */
export const RECORDED_HINTS = { "code-6": { personId: "staff-10", reason: "leo and m" } };
