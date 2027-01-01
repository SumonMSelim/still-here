export type Person = {
  id: string;
  name: string;
  email: string;
  status: "current" | "left";
  lastDay?: string;
};

export type Account = {
  id: string;
  source: string;
  email?: string;
  username?: string;
  name?: string;
  live: boolean;
  access: "admin" | "member" | "unknown";
  lastUsed?: string;
};

/** What the user decided for an account: a person's id, or one of these two answers. */
export type Links = Record<string, string | "not-a-person" | "nobody">;

export type Finding = {
  account: Account;
  state: "left" | "current" | "unsure" | "unknown" | "not-a-person";
  basis: "email" | "confirmed" | "name" | "none";
  personId?: string;
};

function normalizeName(name = "") {
  // Only Latin accents are dropped: in other scripts, combining marks change the word.
  return name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}

function groupBy<T>(items: T[], key: (item: T) => string) {
  const groups = new Map<string, T[]>();
  for (const item of items) groups.set(key(item), [...(groups.get(key(item)) ?? []), item]);
  return groups;
}

export function matchAccounts(people: Person[], accounts: Account[], links: Links): Finding[] {
  const byId = new Map(people.map((p) => [p.id, p]));
  const byEmail = new Map(people.map((p) => [p.email.toLowerCase(), p]));
  const byName = groupBy(people, (p) => normalizeName(p.name));
  const accountKey = (a: Account) => JSON.stringify([a.source, normalizeName(a.name)]);
  const accountsByName = groupBy(accounts, accountKey);

  return accounts.map((account): Finding => {
    const link = links[account.id];
    if (link === "not-a-person") return { account, state: "not-a-person", basis: "confirmed" };

    const linked = link ? byId.get(link) : undefined;
    if (linked) return { account, state: linked.status, basis: "confirmed", personId: linked.id };

    const sameEmail = account.email ? byEmail.get(account.email.toLowerCase()) : undefined;
    if (sameEmail) return { account, state: sameEmail.status, basis: "email", personId: sameEmail.id };

    const name = normalizeName(account.name);
    const sameName = byName.get(name) ?? [];
    if (name && link !== "nobody" && sameName.length === 1 && accountsByName.get(accountKey(account))?.length === 1) {
      return { account, state: "unsure", basis: "name", personId: sameName[0].id };
    }
    return { account, state: "unknown", basis: "none" };
  });
}

/** Live accounts of people who left: admins first, then most recently used. */
export function fixList(findings: Finding[]): Finding[] {
  return findings
    .filter((f) => f.state === "left" && f.account.live)
    .sort(
      (a, b) =>
        Number(b.account.access === "admin") - Number(a.account.access === "admin") ||
        (b.account.lastUsed ?? "").localeCompare(a.account.lastUsed ?? ""),
    );
}

export type LeaverCard = { person: Person; open: number; stamp: "still here" | "not sure" | "gone" };

/** One card per leaver who has, or may have, a live account on the lists. */
export function leaverCards(people: Person[], findings: Finding[], removed: string[]): LeaverCard[] {
  const live = groupBy(findings.filter((f) => f.account.live), (f) => f.personId ?? "");
  return people
    .filter((p) => p.status === "left" && live.has(p.id))
    .map((person) => {
      const theirs = live.get(person.id) ?? [];
      const open = theirs.filter((f) => f.state === "left" && !removed.includes(f.account.id)).length;
      return { person, open, stamp: open ? "still here" : theirs.some((f) => f.state === "unsure") ? "not sure" : "gone" };
    });
}
