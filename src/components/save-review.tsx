"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { SignIn } from "@/components/sign-in";
import { backend } from "@/lib/backend";
import { formatDate } from "@/lib/display";
import { type Finding, type Links, type Person } from "@/lib/match";
import { buildSave } from "@/lib/save";

const BUTTON = "min-h-11 rounded-md border border-ink px-4 font-semibold hover:bg-ink hover:text-white";

/**
 * Saves the current result as a dated record. The files stay in the browser;
 * only the outcome travels: findings and the user's decisions.
 */
export function SaveReview({ findings, links, removed, people }: {
  findings: Finding[];
  links: Links;
  removed: string[];
  people: Person[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [needsSignIn, setNeedsSignIn] = useState(false);

  const save = async () => {
    setBusy(true);
    setMessage("");
    try {
      const { data } = await backend().auth.getSession();
      if (!data.session) {
        setNeedsSignIn(true);
        setMessage("Sign in to keep this review. Your files never leave this browser; only the result does.");
      } else {
        setNeedsSignIn(false);
        const saved = await backend().rpc("save_review", {
          p_label: `Review of ${formatDate(new Date().toISOString().slice(0, 10))}`,
          p_findings: buildSave(findings, links, removed, people),
        });
        if (saved.error) throw new Error(saved.error.message);
        router.push(`/saved/${saved.data}`);
        return;
      }
    } catch (error) {
      setMessage(`Nothing was saved. ${(error as Error).message}`);
    }
    setBusy(false);
  };

  return (
    <div className="mt-12">
      <button type="button" className={BUTTON} onClick={save} disabled={busy}>
        {busy ? "Saving…" : "Save this review"}
      </button>
      {message && (
        <p className="mt-3 text-muted" role="status">
          {message}
        </p>
      )}
      {needsSignIn && <SignIn onDone={save} />}
    </div>
  );
}
