"use client";

import { useState } from "react";
import { backend } from "@/lib/backend";

const BUTTON = "min-h-11 rounded-md border border-ink px-4 font-semibold hover:bg-ink hover:text-white";
const INPUT = "min-h-11 rounded-md border border-ink bg-white px-3";

/** Sign in or make an account, in place, so the answers on screen survive. */
export function SignIn({ onDone }: { onDone: () => void }) {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const { auth } = backend();
      const { error } =
        mode === "in" ? await auth.signIn.email({ email, password }) : await auth.signUp.email({ email, password, name: email.split("@")[0] });
      if (!error) return onDone();
      setMessage(error.status === 0 ? "The server can't be reached. Try again in a minute." : error.message);
    } catch (error) {
      setMessage((error as Error).message);
    }
    setBusy(false);
  };

  return (
    <form className="mt-4 grid max-w-sm gap-3" onSubmit={submit}>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-semibold">Work email</span>
        <input className={INPUT} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-semibold">Password, 8 characters or more</span>
        <input
          className={INPUT}
          type="password"
          required
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete={mode === "in" ? "current-password" : "new-password"}
        />
      </label>
      <button type="submit" className={BUTTON} disabled={busy}>
        {busy ? "Working…" : mode === "in" ? "Sign in" : "Make account"}
      </button>
      {message && (
        <p className="text-sm font-semibold text-alarm" role="alert">
          {message}
        </p>
      )}
      <p className="text-sm text-muted">
        {mode === "in" ? "New here? " : "Already have an account? "}
        <button
          type="button"
          className="min-h-11 font-semibold underline"
          onClick={() => {
            setMode(mode === "in" ? "up" : "in");
            setMessage("");
          }}
        >
          {mode === "in" ? "Make an account" : "Sign in"}
        </button>
      </p>
    </form>
  );
}
