"use client";

import { useState } from "react";
import { accountName, formatDate, plural, SOURCES, sourceLabel } from "@/lib/display";
import { type Account, type Finding, fixList, leaverCards, type Links, matchAccounts, type Person } from "@/lib/match";
import { LeaverCards } from "@/components/leaver-cards";
import { SaveReview } from "@/components/save-review";
import { type Hints, SuggestOwners } from "@/components/suggest-owners";

const BUTTON = "min-h-11 rounded-md border border-ink px-4 font-semibold hover:bg-ink hover:text-white";

function AccountTitle({ account }: { account: Account }) {
  return (
    <p className="font-semibold break-words">
      {sourceLabel(account.source)}: {accountName(account)}
    </p>
  );
}

/** The pressed button disappears with its row, so the keyboard focus moves to the section it was in. */
function keepFocus(sectionId: string) {
  requestAnimationFrame(() => (document.getElementById(sectionId) ?? document.getElementById("result"))?.focus({ preventScroll: true }));
}

function Question({ finding, people, hint, answer }: {
  finding: Finding;
  people: Person[];
  hint?: Hints[string];
  answer: (value: string) => void;
}) {
  const { account, personId } = finding;
  const person = people.find((p) => p.id === personId);
  const suggested = people.find((p) => p.id === hint?.personId);
  return (
    <li className="py-5">
      <AccountTitle account={account} />
      {person ? (
        <>
          <p className="mt-1 text-muted">
            It has the same name as {person.name}
            {person.status === "left" ? ", who left" : ""}, but no matching email. Is it theirs?
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            <button type="button" className={BUTTON} onClick={() => answer(person.id)}>
              Yes, it&apos;s {person.name}
            </button>
            <button type="button" className={BUTTON} onClick={() => answer("nobody")}>
              No
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="mt-1 text-muted">Nobody on the staff list matches. Whose is it?</p>
          {suggested && (
            <p className="mt-2">
              <span className="font-semibold">AI suggests {suggested.name}.</span> {hint?.reason}
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-3">
            {suggested && (
              <button type="button" className={BUTTON} onClick={() => answer(suggested.id)}>
                Yes, it&apos;s {suggested.name}
              </button>
            )}
            <select
              aria-label={`Owner of ${accountName(account)}`}
              className="min-h-11 rounded-md border border-ink bg-white px-3"
              value=""
              onChange={(e) => answer(e.target.value)}
            >
              <option value="" disabled>
                Choose a person
              </option>
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                  {p.status === "left" ? " (left)" : ""}
                </option>
              ))}
            </select>
            <button type="button" className={BUTTON} onClick={() => answer("not-a-person")}>
              Not a person
            </button>
          </div>
        </>
      )}
    </li>
  );
}

function Fix({ finding, person, onRemoved }: { finding: Finding; person: Person; onRemoved: () => void }) {
  const { account, basis } = finding;
  const usedAfterLeaving = person.lastDay && account.lastUsed && account.lastUsed > person.lastDay;
  return (
    <li className="rounded-lg border border-line bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-display text-xl font-bold">{person.name}</p>
          <AccountTitle account={account} />
        </div>
        {account.access === "admin" && (
          <span className="rounded-md bg-alarm px-2.5 py-1 text-sm font-semibold text-white">Full admin</span>
        )}
      </div>
      <p className="mt-2 text-muted">
        {person.lastDay ? `Left ${formatDate(person.lastDay)}. ` : "Has left. "}
        {account.lastUsed ? `Last used ${formatDate(account.lastUsed)}. ` : "Last use not known. "}
        {basis === "email" ? "Matched by email." : "Matched by you."}
      </p>
      {usedAfterLeaving && <p className="mt-2 font-semibold text-alarm">Used after they left. Find out by whom.</p>}
      <details className="mt-3">
        <summary className="cursor-pointer py-2 font-semibold">How to remove it</summary>
        <ol className="mt-1 list-decimal space-y-1 pl-5">
          {(SOURCES[account.source]?.steps ?? ["Remove the account in the tool's admin settings."]).map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </details>
      <button type="button" className={`${BUTTON} mt-3`} onClick={onRemoved}>
        Mark as removed
      </button>
    </li>
  );
}

export function Review({ people, accounts, recorded }: { people: Person[]; accounts: Account[]; recorded?: Hints }) {
  const [hints, setHints] = useState<Hints>({});
  const [links, setLinks] = useState<Links>({});
  const [removed, setRemoved] = useState<string[]>([]);

  const findings = matchAccounts(people, accounts, links);
  const personOf = (f: Finding) => people.find((p) => p.id === f.personId);
  const allFixes = fixList(findings);
  const fixes = allFixes.filter((f) => !removed.includes(f.account.id));
  const done = allFixes.filter((f) => removed.includes(f.account.id));
  const leavers = new Set(fixes.map((f) => f.personId)).size;
  const admins = fixes.filter((f) => f.account.access === "admin").length;

  // Possible leavers come first: those answers can reveal a new problem.
  const isLeaver = (f: Finding) => Number(personOf(f)?.status === "left");
  const questions = findings
    .filter((f) => f.account.live && (f.state === "unsure" || f.state === "unknown"))
    .sort((a, b) => isLeaver(b) - isLeaver(a));
  const answered = findings.filter((f) => links[f.account.id] && f.state !== "unknown");
  const unknown = questions.filter((f) => f.state === "unknown");
  const cards = leaverCards(people, findings, removed);

  const answer = (id: string, value: string) => {
    setLinks((old) => ({ ...old, [id]: value }));
    keepFocus("questions");
  };
  const remove = (id: string) => {
    setRemoved((old) => [...old, id]);
    keepFocus("fixes");
  };
  const undoAnswer = (id: string) => {
    setLinks((old) => Object.fromEntries(Object.entries(old).filter(([key]) => key !== id)));
    keepFocus("decisions");
  };
  const undoRemove = (id: string) => {
    setRemoved((old) => old.filter((other) => other !== id));
    keepFocus("decisions");
  };

  return (
    <>
      <div aria-live="polite" className={`mt-8 rounded-lg p-6 sm:p-8 ${fixes.length ? "bg-alarm-soft" : questions.length ? "border border-line bg-white" : "bg-safe-soft"}`}>
        <h1 id="result" tabIndex={-1} className="font-display text-3xl leading-tight font-extrabold text-balance sm:text-5xl">
          {fixes.length ? (
            <>
              {leavers === 1 ? "1 person who left" : `${leavers} people who left`} can still use{" "}
              <span className="text-alarm">{plural(fixes.length, "account")}</span>.
            </>
          ) : questions.length ? (
            "Almost there. Some accounts have no owner yet."
          ) : (
            <span className="text-safe">No open leaver accounts on these lists.</span>
          )}
        </h1>
        <p className="mt-3 text-lg">
          {admins > 0 && `${plural(admins, "account")} with full admin rights. `}
          {questions.length > 0 ? `${plural(questions.length, "account")} still ${questions.length === 1 ? "needs" : "need"} your answer.` : "Every live account in these lists is explained."}
        </p>
      </div>

      {cards.length > 0 && <LeaverCards cards={cards} />}

      {fixes.length > 0 && (
        <section className="mt-12">
          <h2 id="fixes" tabIndex={-1} className="font-display text-2xl font-bold">
            Remove these first
          </h2>
          <ul className="mt-4 space-y-4">
            {fixes.map((f) => (
              <Fix key={f.account.id} finding={f} person={personOf(f)!} onRemoved={() => remove(f.account.id)} />
            ))}
          </ul>
        </section>
      )}

      {questions.length > 0 && (
        <section className="mt-12">
          <h2 id="questions" tabIndex={-1} className="font-display text-2xl font-bold">
            Whose accounts are these?
          </h2>
          {unknown.length > 0 && <SuggestOwners questions={unknown} people={people} recorded={recorded} onHints={setHints} />}
          <ul className="mt-2 divide-y divide-line">
            {questions.map((f) => (
              <Question key={f.account.id} finding={f} people={people} hint={hints[f.account.id]} answer={(value) => answer(f.account.id, value)} />
            ))}
          </ul>
        </section>
      )}

      {(done.length > 0 || answered.length > 0) && (
        <section className="mt-12">
          <h2 id="decisions" tabIndex={-1} className="font-display text-2xl font-bold">
            Your decisions
          </h2>
          <ul className="mt-2 divide-y divide-line">
            {done.map((f) => (
              <Decision key={`removed-${f.account.id}`} account={f.account} text="Marked as removed. Check with a new export." undo={() => undoRemove(f.account.id)} />
            ))}
            {answered.map((f) => (
              <Decision
                key={`answer-${f.account.id}`}
                account={f.account}
                text={f.state === "not-a-person" ? "Not a person." : `Belongs to ${personOf(f)?.name}.`}
                undo={() => undoAnswer(f.account.id)}
              />
            ))}
          </ul>
        </section>
      )}

      <SaveReview findings={findings} links={links} removed={removed} people={people} />

      <p className="mt-12 border-t border-line pt-6 text-muted">
        Checked {plural(accounts.length, "account")} against {people.length} people.{" "}
        {findings.filter((f) => f.state === "current").length} belong to current staff and{" "}
        {findings.filter((f) => !f.account.live).length} are already switched off.
      </p>
    </>
  );
}

function Decision({ account, text, undo }: { account: Account; text: string; undo: () => void }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-4">
      <div className="min-w-0">
        <AccountTitle account={account} />
        <p className="text-muted">{text}</p>
      </div>
      <button type="button" className={BUTTON} onClick={undo} aria-label={`Undo for ${accountName(account)}`}>
        Undo
      </button>
    </li>
  );
}
