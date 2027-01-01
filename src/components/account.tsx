"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { SignIn } from "@/components/sign-in";
import { backend, type SavedReview } from "@/lib/backend";

const BUTTON = "min-h-11 rounded-md border border-ink px-4 font-semibold hover:bg-ink hover:text-white";

type View = { kind: "checking" } | { kind: "signed-out" } | { kind: "failed" } | { kind: "ready"; email?: string; reviews: SavedReview[] };

async function loadView(): Promise<View> {
  try {
    const session = await backend().auth.getSession();
    if (session.error) return { kind: "failed" };
    if (!session.data.session) return { kind: "signed-out" };
    const { data, error } = await backend().from("reviews").select("id,label,created_at").order("created_at", { ascending: false });
    if (error) return { kind: "failed" };
    return { kind: "ready", email: session.data.session.user.email, reviews: data as SavedReview[] };
  } catch {
    return { kind: "failed" };
  }
}

/** The saved reviews of the signed-in user. */
export function Account() {
  const [view, setView] = useState<View>({ kind: "checking" });
  const refresh = useCallback(() => loadView().then(setView), []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const signOut = async () => {
    await backend().auth.signOut();
    refresh();
  };

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-8">
      <Link href="/" className="font-display text-lg font-extrabold">
        Still Here
      </Link>
      <h1 className="mt-8 font-display text-3xl font-extrabold">Saved reviews</h1>
      <p className="mt-2 max-w-xl text-muted">
        A saved review is a dated record you can print for an auditor or a customer. The files you check stay in your browser; only the
        result is saved.
      </p>

      {view.kind === "checking" && (
        <p className="mt-10 text-muted" role="status">
          Checking sign-in…
        </p>
      )}

      {view.kind === "failed" && (
        <div className="mt-8" role="alert">
          <p className="font-semibold text-alarm">Saved reviews can&apos;t be loaded right now.</p>
          <p className="mt-1 text-muted">Checking accounts still works without them.</p>
          <button type="button" className={`${BUTTON} mt-3`} onClick={refresh}>
            Try again
          </button>
        </div>
      )}

      {view.kind === "signed-out" && <SignIn onDone={refresh} />}

      {view.kind === "ready" && (
        <>
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-white p-5">
            <p className="min-w-0 break-words">Signed in as {view.email}</p>
            <button type="button" className={BUTTON} onClick={signOut}>
              Sign out
            </button>
          </div>
          {view.reviews.length === 0 ? (
            <p className="mt-8 text-muted">
              None yet. Check the{" "}
              <Link href="/sample" className="font-semibold underline">
                sample company
              </Link>{" "}
              or{" "}
              <Link href="/own" className="font-semibold underline">
                your own files
              </Link>
              , then press “Save this review”.
            </p>
          ) : (
            <ul className="mt-8 divide-y divide-line rounded-lg border border-line bg-white">
              {view.reviews.map((review) => (
                <li key={review.id} className="px-5 py-4">
                  <Link href={`/saved/${review.id}`} className="font-display text-lg font-bold underline">
                    {review.label}
                  </Link>
                  <p className="text-sm text-muted">{new Date(review.created_at).toLocaleString("en-US")}</p>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </main>
  );
}
