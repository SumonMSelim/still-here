# Still Here

**Sam left in March. Sam can still delete your production database.**

Still Here finds the accounts that people who left your company can still use. It compares your staff list with the user
lists of your tools, shows what to remove first, and asks you about the ones it can't be sure of.

**Live app:** https://still-here.amplify.app | **Demo video:** https://youtu.be/aVR5PC7Ulr0

It is for the founder or only IT person at a small company: no security team, no budget for an access-review product.

## What it does

- **Try it in one click.** A made-up company, Harbor & Pine, works without sign-in.
- **Check your own files.** Add a staff list and the user lists of your cloud, code, email and chat tools. The files are read in your browser and never uploaded.
- **See who is still in.** Each leaver gets a card stamped STILL HERE until every account is marked as removed.
- **Fix the worst first.** Proven admins come first, then the accounts used most recently.
- **Play as Sam.** Sit in the former employee's chair, see what still opens, then lock it and try again.
- **Ask AI about odd usernames.** It may suggest that `leom-freelance` is Leo Martin. A person always decides.
- **Save a dated record** to print for an auditor or a customer.

## How it works

```mermaid
flowchart LR
  files[Your CSV files] --> browser[Browser: read and match]
  browser -- result only, on save --> db[(Amplify Postgres, row level security)]
  browser -- unclear names, on click --> api[Next.js route on Amplify]
  api -- spend one request --> db
  api --> bedrock[Amazon Bedrock, Nova 2 Lite]
```

- **Code decides, AI suggests.** Matching is plain, tested code in `src/lib/match.ts`. AI can't mark anyone as left or change the order.
- **The database is the gatekeeper for AI.** Each request must first insert a row. Row level security refuses the 11th in a day per user, or the 101st overall, so there is no separate limiter to run.
- **The browser backs up the privacy promise.** A content security policy lets page scripts connect only to this app and its own backend.
- **A saved record can't be edited.** Nobody can change a saved finding or decision. The owner can only delete the whole review.

| Folder | Holds |
| --- | --- |
| `src/lib` | File reading, matching, the sample company, and their tests |
| `src/components`, `src/app` | Screens and the one API route |
| `migrations` | Database tables and access rules |
| `scripts` | The access check against a running backend |
| `docs/SPEC.md` | The full plan and the reasons behind it |

## Run it

You need Node.js 22.12 or later, Docker and a recent AWS CLI v2 with `aws amplifygen3`.

```sh
npm ci
aws amplifygen3 local run
```

Open http://localhost:3000. Everything works without an AWS account except live AI suggestions, which need AWS
credentials with access to Amazon Bedrock.

## Check it

```sh
docker run --rm -v "$PWD":/app -w /app node:24-alpine sh -c "npm test && npm run typecheck && npm run lint"
node scripts/check-access.mjs   # with the local stack running: proves one user can't reach another's data
```

## Deploy it

```sh
aws amplifygen3 deploy --env preview
aws amplifygen3 integration connect bedrock --name <name> --app <app> --env preview --arn <inference profile ARN>
```

Deploy once more after connecting Bedrock, so the app picks it up.

## Known limits

- It knows only what is in the files. An account on no list is not found.
- Full cloud admin is shown only when the permissions file proves it. Custom policies show as "access not known".
- "Removed" means you said so. Only a new export proves it.

## What comes next

**Live connections instead of files.** Exporting lists by hand is the slowest step. The plan is to read user lists
directly from each service with no static credentials: no passwords, access keys or personal tokens, only short-lived,
read-only access that you can cut off at any time. See [Future plan](docs/SPEC.md#future-plan).

## License

[MIT](LICENSE)
