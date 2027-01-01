import type { Account } from "./match.ts";

/** The four account sources, their plain names and the steps to remove an account from each. */
export const SOURCES: Record<string, { label: string; steps: string[] }> = {
  cloud: {
    label: "Cloud",
    steps: [
      "Check that no running system uses this person's access keys.",
      "Deactivate the keys and remove the console password.",
      "Wait a few days, then delete the user.",
    ],
  },
  code: {
    label: "Code",
    steps: ["Check that another owner exists.", "Remove the person from the organization.", "Revoke their deploy keys and tokens."],
  },
  email: {
    label: "Email",
    steps: ["Suspend the account and sign it out everywhere.", "Move the files and calendar to a colleague.", "Delete the account."],
  },
  chat: { label: "Chat", steps: ["Deactivate the member.", "Check for guest accounts under a private email."] },
};

export const sourceLabel = (source: string) => SOURCES[source]?.label ?? source;

export const accountName = (a: Account): string =>
  a.username === "<root_account>" ? "root account" : ((a.email ?? a.username ?? a.name) ?? "");

export const formatDate = (iso: string) =>
  new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));

/** Today as YYYY-MM-DD on the visitor's own calendar. toISOString would give the UTC day. */
export const localDay = (now = new Date()) => now.toLocaleDateString("en-CA");

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
