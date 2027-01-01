# Still Here

**"Sam left in March. Sam can still delete your production database."**

Entry for the AWS "Amplify Your Ideas" competition. Category: `#workplace-efficiency`.
Deadline: January 15, 2027, 11:59 PM PST. Our target: submit January 12.

## Who and why

- **User:** the founder or only IT person at a 20-300 person company with no security team.
- **Problem:** people leave, their accounts stay. Nobody has one list of who can still get in.
- **Today:** a spreadsheet, or nothing. Access-review products need budget, setup and admin connections.
- **Promise:** see every leftover account in 5 minutes. No admin access for us, and files stay in the browser.

## The flow

1. **Try the sample company** (no sign-in) or add your own files.
2. **Add a staff list:** name, work email, status, last day.
3. **Add account lists** from the tools you use. Someone with admin rights in each tool exports them.
4. **See the result:** "3 former staff, 11 live accounts, 1 with full cloud admin."
5. **Confirm the unsure ones.** Each match shows why it was made.
6. **Work the fix list,** most dangerous first, with steps to remove each account.
7. **Save the review** (sign-in needed): a dated record to print for an auditor or customer.

### Demo twist: "Play as Sam"

The sample company opens from Sam's side: a former engineer with a laptop and some forgotten accounts. Judges pick an
account and see what Sam could do. Then they switch to the owner, remove the access and try again as Sam. It is a
simulation with fixed choices. Nothing real is attacked.

## Scope

**In:** staff list, 4 account sources, matching, confirm step, fix list, Play as Sam, saved review, print view.

**Out for now:** live connections to tools (see [Future plan](#future-plan)), automatic removal, reminders, teams and roles, payments, more sources.

## Sources

One CSV importer with a column picker. Presets only pre-fill the picker, so a changed export still works.

| Source | What we know it contains | Gap |
| --- | --- | --- |
| Cloud (AWS) | Credential report: user, password and key status, last used, MFA | No permissions. Admin rights need a second file, `get-account-authorization-details` (JSON) |
| Code (GitHub) | Username, display name, 2FA, owner or member | No email or last activity, so matching is hard here |
| Email (Google Workspace) | User list as CSV | Exact columns not documented. Check with a real export |
| Chat (Slack) | Member list as CSV, all plans | Exact columns not documented. Check with a real export |

## Matching rules

Code decides. AI only suggests.

| Order | Rule | Result |
| --- | --- | --- |
| 1 | Same email, ignoring case | Certain |
| 2 | Link confirmed by the user earlier in this review | Certain |
| 3 | Same full name, and only one person and one account in that source have it | Likely, user confirms |
| 4 | Anything else | Unknown owner. AI may suggest, user confirms |

- An account is **Left** only if it matches someone marked as left. Missing from the staff list means **Unknown owner**, never "former staff".
- AI output can never mark someone as left or change the fix order.
- Shared and robot accounts are marked by the user as **Not a person**.
- "Full cloud admin" is shown only when the authorization file proves it (`AdministratorAccess`, direct or through a group). Otherwise: "Access level not known".

**Fix order:** proven admin or owner first, then most recently used. Accounts with no way to sign in are left out.

### Examples to test

| Staff | Account | Expected |
| --- | --- | --- |
| Sam Khan, `sam@acme.test`, left | `SAM@acme.test` | Left, certain |
| Sam Khan, left | GitHub `skhan-dev`, name "Sam Khan" | Likely, needs confirming |
| Two people named Sam Khan | GitHub name "Sam Khan" | Unknown owner |
| Not on the list | `deploy-bot` | Unknown owner |
| Last day is today or later | `sam@acme.test` | Current |
| Sam Khan, left | Account already suspended | Not counted as live |
| Any | Row with no email, name or username | Rejected with its row number |

**When a file is unclear:** an unknown staff status or date is an error with its row number, never a silent "current". An
unknown account status counts as live, so a leftover account is never hidden.

## Build

- **App:** Next.js and TypeScript on Amplify Gen 3, free Basic plan.
- **In the browser:** file reading and matching. Raw files are never uploaded.
- **AI:** Bedrock, small model, signed-in users only, after an explicit click. It receives only staff names and the usernames of unclear accounts, never emails or who left. The database allows 10 requests a day per user and 100 overall. The sample replays a recorded model answer, so the public demo costs nothing.
- **Database:** managed Postgres, row level security on every table.

| Table | Holds | Rule |
| --- | --- | --- |
| `reviews` | owner, label, date | Owner only |
| `findings` | review, source, account, person, access level, match reason | Owner only. No update or delete |
| `suggestion_requests` | owner, time | Insert only, and refused above the daily limit |
| `decisions` | finding, action (confirmed, removed, kept, not a person), note, time | Owner only. Insert only, so the history can't be edited |

"Removed" means the user says so. The app shows "marked removed" until a new export proves it is gone.

**Security checks:** size and row limits on files, all file text shown as plain text, a content security policy, and
`scripts/check-access.mjs`, which proves that user A can't read or add to user B's review.

## Free plan limits to respect

- 5 vCPU-hours of compute a month, **shared by builds and the live site**. Test locally, deploy rarely.
- 1 GB of database storage per branch.
- The backend pauses after 7 days without use. Judging ends February 12, so check the live app every few days.
- The sample and Play as Sam must work even if the database is paused.

## Video, under 3 minutes

| Time | Shows |
| --- | --- |
| 0:00 | "Can you list every account your last leaver had?" Then the survey figure: 64% of 1,000 former employees could still reach sensitive company data (Sagiss, 2026) |
| 0:20 | Play as Sam: still inside, months after leaving |
| 0:50 | Add the lists, watch the leftover accounts appear |
| 1:30 | An unsure match: why it is unsure, a human decides |
| 1:55 | Fix it, try as Sam again, locked out |
| 2:15 | Saved record, cost to run, how Amplify was used, what we learned |

## Plan

| Dates | Step | Done when |
| --- | --- | --- |
| Dec 24 | Matching rules and importer | Done: every example above passes as a test |
| Dec 25-31 | Sample company, result, confirm step, fix list, file import | Done: full flow works on a phone without sign-in |
| Jan 1-7 | Play as Sam, sign-in, saved review, AI suggestions | Done: user A can't see user B's data |
| Jan 8-9 | Polish, accessibility | Every screen works by keyboard and on a phone |
| Jan 10-11 | README, article, video | All rules below ticked |
| Jan 12 | Submit | 3 days spare |

**Cut first if late:** AI suggestions, then print view. Never cut Play as Sam.

## Future plan

**Connect to services directly, so nobody exports files by hand.** Each connection reads the user list, and nothing else.

**The rule: no static credentials.** We never ask for a password, an access key or a personal token. Every connection
uses credentials that expire on their own and that the customer can cut off from their side.

| Source | How it connects | What expires |
| --- | --- | --- |
| Cloud (AWS) | The customer creates a read-only role that trusts Still Here, with an external ID. We assume it for each check | Role session, within an hour |
| Code (GitHub) | The customer installs an app with read access to members only | Installation token, 1 hour |
| Email (Google Workspace) | An admin approves read-only directory access with OAuth | Access token, about 1 hour |
| Chat (Slack) | An admin approves read-only member access with OAuth and token rotation | Access token, 12 hours |

- **What we would still have to protect:** OAuth refresh tokens and the signing key of our code host app. They live longer, so they stay encrypted on the server, never reach the browser, and are deleted when the customer disconnects.
- **What changes in the privacy promise:** with a live connection the user list passes through our server, not only the browser. The app must say so before anyone connects. File import stays for people who prefer it.
- **Order:** cloud first, because it has the worst leftovers and needs no stored token. Then code, email and chat.
- **What it makes possible:** repeat checks on a schedule, and proof that an account marked as removed is really gone.

## Competition rules checklist

- [ ] Country of residence and employment are eligible
- [ ] One entry only
- [ ] Proof the Amplify skill was installed and used (save screenshots from day one)
- [ ] Public GitHub repo, OSI license, README that lets someone else run it
- [ ] Live public URL, sample works without sign-in
- [ ] Video under 3 minutes, competition named aloud, `#AWSAmplifyCompetition` first in the description
- [ ] No third-party logos or trademarks in the video: say "code host", "chat", "email", also on screen
- [ ] Article of 500+ words: overview, aha moment, tip, lessons, running cost, category, all links
- [ ] New work: no code copied from Upmo or pqscope

## Success

- 5 minutes from first file to a full list.
- Judges can finish the sample company without instructions.

## Open questions

1. Do the real Google and Slack exports include status and last activity? Until checked, the column picker covers it.
2. Companies using AWS single sign-on have few IAM users. That needs another export and is not covered.
