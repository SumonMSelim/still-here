"use client";

import { useState } from "react";
import { SignIn } from "@/components/sign-in";
import { backend } from "@/lib/backend";
import type { Finding, Person } from "@/lib/match";
import { buildRequest, type Suggestion } from "@/lib/suggest";

const BUTTON = "min-h-11 rounded-md border border-ink px-4 font-semibold hover:bg-ink hover:text-white";

/** A suggestion per account id. It only pre-fills a question: a person still has to agree. */
export type Hints = Record<string, { personId: string; reason: string }>;

export function SuggestOwners({ questions, people, recorded, onHints }: {
  questions: Finding[];
  people: Person[];
  /** Saved answers for the sample company, so the public demo needs no sign-in and costs nothing. */
  recorded?: Hints;
  onHints: (hints: Hints) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [needsSignIn, setNeedsSignIn] = useState(false);

  const show = (hints: Hints) => {
    const found = questions.filter((q) => hints[q.account.id]).length;
    setMessage(found ? `${found} suggested below. Check each one before you agree.` : "No clear owner found. These need your own answer.");
    onHints(hints);
  };

  const ask = async () => {
    if (recorded) return show(recorded);
    setBusy(true);
    setMessage("");
    try {
      const { data } = await backend().auth.getSession();
      if (!data.session) {
        setNeedsSignIn(true);
        setMessage("Sign in to ask for suggestions.");
      } else {
        setNeedsSignIn(false);
        const response = await fetch("/api/suggest", {
          method: "POST",
          headers: { "content-type": "application/json", authorization: `Bearer ${data.session.access_token}` },
          body: JSON.stringify(buildRequest(questions, people)),
        });
        const answer = (await response.json()) as { suggestions?: Suggestion[]; error?: string };
        if (!answer.suggestions) throw new Error(answer.error);
        show(Object.fromEntries(answer.suggestions.map((s) => [questions[s.account].account.id, { personId: people[s.person].id, reason: s.reason }])));
      }
    } catch (error) {
      setMessage((error as Error).message || "Suggestions are not available right now.");
    }
    setBusy(false);
  };

  return (
    <div className="mt-4 rounded-lg border border-line bg-white p-5">
      <p>
        AI can suggest owners for unclear usernames.{" "}
        {recorded
          ? "For this sample it replays a recorded answer."
          : "It gets the names of your staff and these accounts, never emails, files or who left."}
      </p>
      <button type="button" className={`${BUTTON} mt-3`} onClick={ask} disabled={busy}>
        {busy ? "Asking…" : "Suggest owners"}
      </button>
      {message && (
        <p className="mt-3 text-muted" role="status">
          {message}
        </p>
      )}
      {needsSignIn && <SignIn onDone={ask} />}
    </div>
  );
}
