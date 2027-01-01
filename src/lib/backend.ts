import { createClient } from "@aws-amplifygen3/backend-client-js";

let client: ReturnType<typeof createClient> | undefined;

/**
 * One browser client for sign-in and the data API. Anon until a user signs in,
 * then it sends their JWT and row level security decides what they see.
 * Call from an event handler or effect in the browser, never while rendering:
 * the page also renders on the server, where there is no session.
 */
export function backend() {
  if (!client) {
    const url = process.env.AMPLIFY_BACKEND_URL;
    const key = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY;
    if (!url || !key) throw new Error("The backend is not set up. Start it with `aws amplifygen3 local run`.");
    client = createClient(url, key);
  }
  return client;
}

export type SavedReview = { id: number; label: string; created_at: string };
export type SavedFinding = {
  id: number;
  source: string;
  account: string;
  person: string | null;
  live: boolean;
  access: string;
  basis: string;
  state: string;
  last_used: string | null;
  created_at: string;
};
export type SavedDecision = { id: number; finding_id: number; action: string; note: string | null; created_at: string };
