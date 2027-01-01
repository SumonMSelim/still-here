import { accountName } from "./display.ts";
import type { Finding, Links, Person } from "./match.ts";

/** One row for the save_review database function. decision is null when the user made no choice for that account. */
export type FindingRow = {
  source: string;
  account: string;
  person: string | null;
  live: boolean;
  access: string;
  basis: string;
  state: string;
  last_used: string | null;
  decision: DecisionRow | null;
};

type DecisionRow = { action: "confirmed" | "removed" | "kept" | "not-a-person"; note: string | null };

export function buildSave(findings: Finding[], links: Links, removed: string[], people: Person[]): FindingRow[] {
  const nameOf = new Map(people.map((p) => [p.id, p.name]));

  const decide = ({ account }: Finding): DecisionRow | null => {
    if (removed.includes(account.id)) return { action: "removed", note: "Marked as removed. A new export will prove it." };
    const link = links[account.id];
    if (!link) return null;
    if (link === "not-a-person") return { action: "not-a-person", note: null };
    if (link === "nobody") return { action: "kept", note: "Nobody on the staff list matches." };
    return { action: "confirmed", note: nameOf.get(link) ?? null };
  };

  return findings.map((f) => ({
    source: f.account.source,
    account: accountName(f.account),
    person: nameOf.get(f.personId ?? "") ?? null,
    live: f.account.live,
    access: f.account.access,
    basis: f.basis,
    state: f.state,
    last_used: f.account.lastUsed ?? null,
    decision: decide(f),
  }));
}
