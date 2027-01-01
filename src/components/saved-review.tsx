"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { backend, type SavedDecision, type SavedFinding } from "@/lib/backend";
import { formatDate, plural, sourceLabel } from "@/lib/display";

const BUTTON = "min-h-11 rounded-md border border-ink px-4 font-semibold hover:bg-ink hover:text-white";

const STATE_TEXT: Record<string, string> = {
  left: "Leaver account",
  current: "Current staff",
  unsure: "Needed an answer",
  unknown: "Owner not known",
  "not-a-person": "Not a person",
};

const ACCESS_TEXT: Record<string, string> = { admin: "Full admin", member: "Member", unknown: "Access not known" };

const ACTION_TEXT: Record<string, string> = { confirmed: "Owner confirmed", removed: "Removed", kept: "Kept", "not-a-person": "Not a person" };

const BASIS_TEXT: Record<string, string> = { email: "email", confirmed: "you", name: "name", none: "" };

type Row = SavedFinding & { decisions: SavedDecision[] };
type Head = { label: string; created_at: string };

const PAGE = 1000; // The most rows the backend returns in one answer.

async function loadReview(id: number): Promise<{ head: Head | null; rows: Row[] }> {
  const head = await backend().from("reviews").select("label,created_at").eq("id", id).maybeSingle();
  if (head.error) throw new Error(head.error.message);
  const rows: Row[] = [];
  while (head.data) {
    const page = await backend()
      .from("findings")
      .select("*,decisions(*)")
      .eq("review_id", id)
      .order("id")
      .range(rows.length, rows.length + PAGE - 1);
    if (page.error) throw new Error(page.error.message);
    rows.push(...(page.data as Row[]));
    if (page.data.length < PAGE) break;
  }
  return { head: head.data as Head | null, rows };
}

/** A saved review, read-only: the dated record to print for an auditor or a customer. */
export function SavedReview({ id }: { id: number }) {
  const router = useRouter();
  const [review, setReview] = useState<Head | null | undefined>(undefined);
  const [findings, setFindings] = useState<Row[]>([]);
  const [failed, setFailed] = useState("");
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    let alive = true;
    loadReview(id).then(
      ({ head, rows }) => {
        if (!alive) return;
        setFindings(rows);
        setReview(head);
      },
      () => alive && setFailed("This review can't be loaded right now. Try again in a minute."),
    );
    return () => {
      alive = false;
    };
  }, [id]);

  const remove = async () => {
    const { error } = await backend().from("reviews").delete().eq("id", id);
    if (error) setFailed("The review was not deleted. Try again in a minute.");
    else router.push("/account");
  };

  if (failed) {
    return (
      <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-8">
        <p className="mt-10 font-semibold text-alarm" role="alert">
          {failed}
        </p>
        <Link href="/account" className="mt-3 inline-block font-semibold underline">
          Your reviews
        </Link>
      </main>
    );
  }

  if (review === undefined) {
    return (
      <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-8">
        <p className="mt-10 text-muted" role="status">Loading…</p>
      </main>
    );
  }

  if (review === null) {
    return (
      <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-8">
        <h1 className="mt-8 font-display text-3xl font-extrabold">No saved review here</h1>
        <p className="mt-3 text-muted">
          It may belong to another account, or it was deleted. See{" "}
          <Link href="/account" className="font-semibold underline">
            your reviews
          </Link>
          .
        </p>
      </main>
    );
  }

  // The same order the review screen used: proven admins first, then most recently used.
  const fixes = findings
    .filter((f) => f.state === "left" && f.live)
    .sort((a, b) => Number(b.access === "admin") - Number(a.access === "admin") || (b.last_used ?? "").localeCompare(a.last_used ?? ""));
  const rest = findings.filter((f) => !(f.state === "left" && f.live));
  const decisions = findings.flatMap((finding) => finding.decisions.map((decision) => ({ finding, decision })));
  const admins = fixes.filter((f) => f.access === "admin").length;

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-8">
      <div className="flex flex-wrap items-baseline justify-between gap-2 no-print">
        <Link href="/account" className="font-display text-lg font-extrabold">
          Still Here
        </Link>
        <button type="button" className={BUTTON} onClick={() => window.print()}>
          Print
        </button>
      </div>

      <h1 className="mt-8 font-display text-3xl font-extrabold">{review.label}</h1>
      <p className="mt-1 text-muted">Saved {new Date(review.created_at).toLocaleString("en-US")}.</p>

      <div className="mt-8 rounded-lg bg-paper p-6 ring-1 ring-line">
        <p className="font-display text-2xl font-bold">
          {fixes.length
            ? `${new Set(fixes.map((f) => f.person)).size === 1 ? "1 person who left" : `${new Set(fixes.map((f) => f.person)).size} people who left`} could still use ${plural(fixes.length, "account")}.`
            : "No open leaver accounts on the lists checked."}
        </p>
        {admins > 0 && <p className="mt-1">{plural(admins, "account")} with full admin rights.</p>}
      </div>

      {fixes.length > 0 && (
        <section className="mt-10">
          <h2 className="font-display text-2xl font-bold">To remove</h2>
          <ul className="mt-4 space-y-3">
            {fixes.map((f) => (
              <li key={f.id} className="rounded-lg border border-line bg-white p-5">
                <p className="font-display text-xl font-bold">{f.person ?? "Unknown person"}</p>
                <p className="font-semibold">
                  {sourceLabel(f.source)}: {f.account}
                </p>
                <p className="mt-1 text-muted">
                  {f.last_used ? `Last used ${formatDate(f.last_used)}. ` : "Last use not known. "}
                  {BASIS_TEXT[f.basis] ? `Matched by ${BASIS_TEXT[f.basis]}.` : ""}
                  {f.decisions.some((d) => d.action === "removed") && " Marked as removed at the time."}
                </p>
                {f.access === "admin" && <p className="mt-1 font-semibold text-alarm">Full admin</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {rest.length > 0 && (
        <section className="mt-10">
          <h2 className="font-display text-2xl font-bold">Everything else on the lists</h2>
          <table className="mt-4 w-full border-collapse text-sm">
            <thead>
              <tr className="text-left">
                <th className="border-b border-line py-2 pr-3">Account</th>
                <th className="border-b border-line py-2 pr-3">Person</th>
                <th className="border-b border-line py-2 pr-3">State</th>
                <th className="border-b border-line py-2">Access</th>
              </tr>
            </thead>
            <tbody>
              {rest.map((f) => (
                <tr key={f.id} className="align-top">
                  <td className="border-b border-line py-2 pr-3">
                    {sourceLabel(f.source)}: {f.account}
                  </td>
                  <td className="border-b border-line py-2 pr-3">{f.person ?? "Nobody"}</td>
                  <td className="border-b border-line py-2 pr-3">{STATE_TEXT[f.state] ?? f.state}{f.live ? "" : " (switched off)"}</td>
                  <td className="border-b border-line py-2">{ACCESS_TEXT[f.access] ?? f.access}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {decisions.length > 0 && (
        <section className="mt-10">
          <h2 className="font-display text-2xl font-bold">Decisions made during the review</h2>
          <ul className="mt-3 space-y-1 text-sm">
            {decisions.map(({ finding, decision }) => (
              <li key={decision.id} className="border-b border-line py-2">
                {sourceLabel(finding.source)}: {finding.account}. {ACTION_TEXT[decision.action] ?? decision.action}
                {decision.note ? `: ${decision.note}` : ""}
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="mt-10 border-t border-line pt-6 text-sm text-muted">
        Saved from Still Here. “Marked as removed” means the user said so at the time; a new export proves it.
      </p>

      <div className="no-print mt-8 flex flex-wrap items-center gap-3">
        {confirming ? (
          <>
            <p className="font-semibold">Delete this review for good?</p>
            <button type="button" className={BUTTON} onClick={remove}>
              Yes, delete it
            </button>
            <button type="button" className={BUTTON} onClick={() => setConfirming(false)}>
              Keep it
            </button>
          </>
        ) : (
          <button type="button" className={BUTTON} onClick={() => setConfirming(true)}>
            Delete this review
          </button>
        )}
      </div>
    </main>
  );
}
