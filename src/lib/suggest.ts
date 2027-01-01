import type { Finding, Person } from "./match.ts";

/** Names only: no emails, and the model is not told who left. */
export type SuggestRequest = { people: string[]; accounts: { username: string; name: string }[] };
export type Suggestion = { account: number; person: number; reason: string };

export const MAX_PEOPLE = 300;
export const MAX_ACCOUNTS = 50;
const MAX_TEXT = 100;

const clip = (text = "") => text.slice(0, MAX_TEXT);

/** A username that is an email address is cut to the part before the @. */
export function buildRequest(questions: Finding[], people: Person[]): SuggestRequest {
  return {
    people: people.slice(0, MAX_PEOPLE).map((p) => clip(p.name.split("@")[0])),
    accounts: questions
      .slice(0, MAX_ACCOUNTS)
      .map(({ account }) => ({ username: clip((account.username ?? account.email)?.split("@")[0]), name: clip(account.name?.split("@")[0]) })),
  };
}

const isText = (value: unknown) => typeof value === "string" && value.length <= MAX_TEXT;
const isList = (value: unknown, max: number): value is unknown[] => Array.isArray(value) && value.length > 0 && value.length <= max;

export function isRequest(body: unknown): body is SuggestRequest {
  const { people, accounts } = (body ?? {}) as Record<string, unknown>;
  const isAccount = (value: unknown) => {
    const { username, name } = (value ?? {}) as Record<string, unknown>;
    return isText(username) && isText(name);
  };
  return isList(people, MAX_PEOPLE) && people.every(isText) && isList(accounts, MAX_ACCOUNTS) && accounts.every(isAccount);
}

/** The short forms a username is often built from: lm, lmartin, martinl and leom for Leo Martin. */
function shortForms(name: string) {
  const words = name.toLowerCase().split(/\s+/);
  const [first, last] = [words[0], words[words.length - 1]];
  return new Set([words.map((w) => w[0]).join(""), first[0] + last, last + first[0], first + last[0]]);
}

/** True when several people share the short form in the username: "lm-dev" can't tell Leo Martin from Lucas Meyer. */
function isAmbiguous(username: string, people: string[]) {
  const parts = username.toLowerCase().split(/[^\p{L}]+/u);
  const forms = people.map(shortForms);
  return parts.some((part) => part.length > 1 && forms.filter((f) => f.has(part)).length > 1);
}

/** Keeps only answers that point at a real account and one clear person, one per account. */
export function readSuggestions(answer: unknown, request: SuggestRequest): Suggestion[] {
  const list = (answer as { matches?: unknown } | null)?.matches;
  if (!Array.isArray(list)) return [];
  const seen = new Set<unknown>();
  return list.flatMap((item): Suggestion[] => {
    const { account, person, reason } = (item ?? {}) as Suggestion;
    if (!Number.isInteger(account) || !Number.isInteger(person) || seen.has(account)) return [];
    if (!request.accounts[account] || request.people[person] === undefined) return [];
    // The model is told to skip these, but does not always listen.
    if (isAmbiguous(request.accounts[account].username, request.people)) return [];
    seen.add(account);
    return [{ account, person, reason: clip(typeof reason === "string" ? reason : "") }];
  });
}
