"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

const BUTTON = "min-h-11 rounded-md border border-ink px-4 font-semibold hover:bg-ink hover:text-white";

type Way = "cloud" | "code" | "chat" | "email";

/** A simulation with fixed choices: nothing real is attacked. */
const WAYS: { id: Way; label: string; where: string; works: string; locked: string; remove: string }[] = [
  {
    id: "cloud",
    label: "Cloud keys",
    where: "Access keys saved in Sam's laptop's cloud settings",
    works:
      "The keys still work, and they still have full admin. Anything in the company's cloud can be read, changed or deleted, and nothing asks for a second step.",
    locked: "Access denied. The keys are gone, so this laptop can no longer reach the company's cloud.",
    remove: "Deactivate the keys and remove the console password",
  },
  {
    id: "code",
    label: "Code token",
    where: "A token saved on Sam's laptop",
    works: "The token still works and still pushes straight to the main branch. A change from this laptop would go live.",
    locked: "Unauthorized. Sam was removed from the organization, and the token was revoked with it.",
    remove: "Remove Sam from the organization and revoke the token",
  },
  {
    id: "chat",
    label: "Chat account",
    where: "Signed in on Sam's phone",
    works: "The account is still active. Every private channel, customer conversations included, is readable from Sam's phone.",
    locked: "Account not found. The member was deactivated.",
    remove: "Deactivate the member",
  },
  {
    id: "email",
    label: "Email",
    where: "A session in Sam's mail app",
    works: "",
    locked: "Suspended. IT switched this account off in March. This is what the other three should look like.",
    remove: "Already switched off",
  },
];

export function PlaySam() {
  const [actor, setActor] = useState<"sam" | "owner">("sam");
  const [removed, setRemoved] = useState<Way[]>(["email"]);
  const [picked, setPicked] = useState<Way | null>(null);

  const title = useRef<HTMLHeadingElement>(null);
  const shown = useRef(actor);

  // Changing sides replaces the page, so start the new one at its title.
  useEffect(() => {
    if (shown.current === actor) return;
    shown.current = actor;
    window.scrollTo(0, 0);
    title.current?.focus({ preventScroll: true });
  }, [actor]);

  const way = WAYS.find((w) => w.id === picked);
  const locked = (id: Way) => removed.includes(id);
  const outcome = way && (locked(way.id) ? way.locked : way.works);
  const allRemoved = WAYS.every((w) => locked(w.id));

  const head = (
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <Link href="/" className="font-display text-lg font-extrabold">
        Still Here
      </Link>
      <p className="text-sm text-muted">A simulation with fixed choices. Nothing real is attacked.</p>
    </div>
  );

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-8">
      {head}

      {actor === "sam" ? (
        <>
          <h1 ref={title} tabIndex={-1} className="mt-8 font-display text-3xl leading-tight font-extrabold sm:text-5xl">
            You are Sam.
          </h1>
          <p className="mt-4 max-w-xl text-lg text-muted">
            You left Harbor &amp; Pine on March 14, 2026. Your laptop and phone still hold old sign-ins. Pick one and see
            what it still opens.
          </p>

          {allRemoved && (
            <div className="mt-8 rounded-lg bg-safe-soft p-6" aria-live="polite">
              <p className="font-display text-2xl font-bold text-safe">Sam is locked out of all of them.</p>
              <p className="mt-2">
                That is what a finished fix list looks like from the other side.{" "}
                <Link href="/sample" className="font-semibold underline">
                  Run the check yourself
                </Link>
                .
              </p>
            </div>
          )}

          <ul className="mt-8 grid gap-3 sm:grid-cols-2">
            {WAYS.map((w) => (
              <li key={w.id}>
                <button type="button" className={`${BUTTON} w-full text-left`} onClick={() => setPicked(w.id)}>
                  {w.label}
                  {locked(w.id) && <span className="block text-sm font-normal opacity-70">Switched off</span>}
                </button>
              </li>
            ))}
          </ul>

          {way && outcome && (
            <div className={`mt-8 rounded-lg p-6 ${locked(way.id) ? "bg-safe-soft" : "bg-alarm-soft"}`} aria-live="polite">
              <h2 className="font-display text-2xl font-bold">{way.label}</h2>
              <p className="mt-1 text-sm text-muted">{way.where}</p>
              <p className="mt-3 text-lg">{outcome}</p>
              <div className="mt-4 flex flex-wrap gap-3">
                <button type="button" className={BUTTON} onClick={() => setPicked(null)}>
                  Try something else
                </button>
                <button type="button" className={BUTTON} onClick={() => setActor("owner")}>
                  Now stop Sam
                </button>
              </div>
            </div>
          )}
        </>
      ) : (
        <>
          <h1 ref={title} tabIndex={-1} className="mt-8 font-display text-3xl leading-tight font-extrabold sm:text-5xl">
            You are the owner.
          </h1>
          <p className="mt-4 max-w-xl text-lg text-muted">
            You ran Still Here and worked the fix list. Remove each way in, then try again as Sam.
          </p>

          <ul className="mt-8 space-y-4">
            {WAYS.map((w) => {
              const done = locked(w.id);
              return (
                <li key={w.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-white p-5">
                  <div>
                    <p className="font-display text-xl font-bold">{w.label}</p>
                    <p className="text-muted">{w.remove}</p>
                  </div>
                  {done ? (
                    <span className="rounded-md bg-safe px-2.5 py-1 text-sm font-semibold text-white">Removed</span>
                  ) : (
                    <button type="button" className={BUTTON} onClick={() => setRemoved((old) => [...old, w.id])}>
                      Remove
                    </button>
                  )}
                </li>
              );
            })}
          </ul>

          <div className="mt-8 flex flex-wrap gap-3">
            <button
              type="button"
              className={BUTTON}
              onClick={() => {
                setPicked(null);
                setActor("sam");
              }}
            >
              Try again as Sam
            </button>
            <button
              type="button"
              className={BUTTON}
              onClick={() => {
                setPicked(null);
                setRemoved(["email"]);
                setActor("sam");
              }}
            >
              Start over
            </button>
          </div>
        </>
      )}
    </main>
  );
}
