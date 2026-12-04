---
status: 'Review' # To Do | In Progress | Review | Done
assignee: 'Product Owner'
lastUpdated: '2026-12-04'
---

# `/new-project` confirms every account before it creates anything

## 🔗 Resources

- **Design change**: none
- **Related**: `docs/tasks/new-project-bootstrap.md` (D15, D16, D20), `.ai/shared/workflows/new-project.md` Step 0
- **Why**: a run used whatever the Sanity CLI was signed in with, an account the owner never
  chose. The preflight checked only that each tool was signed in, never as whom.

## 👤 User Story

**As** the agency owner,
**I want** `/new-project` to show me which account every service is signed in with and let me
confirm or switch each one before anything is asked or created,
**So that** no client project is created under the wrong account.

## ✅ Acceptance Criteria

- **Given** a `/new-project` run, **when** the preflight runs, **then** its report names the
  signed-in account of GitHub (login), Vercel (user name), Sanity (name and email) and Google
  (the gcloud account and the account behind the analytics sign-in); the agent adds the Lovable
  account and workspace from the `lovable` MCP.
- **Given** that report, **when** Step 0 ends, **then** the agent asks the owner, with the option
  dialog and one question per service, to use each account or switch it; "switch" gives the
  one-line logout and login commands, then the preflight runs again and asks again.
- **Given** the confirmed accounts, **when** the answers file is written, **then** it holds them
  (`accounts`; the analytics sign-in is `null` for a project without analytics), and `provision`,
  `emailjs`, `deploy` and `cleanup` stop with a clear error, before calling any
  service, when a signed-in account differs from the confirmed one or is missing.
- **Given** the EmailJS step (manual, no CLI), **when** the agent hands it to the owner, **then**
  it first asks the owner to confirm they are signed in to the client's own EmailJS account (D23).
- **Given** the G1 plan, **when** it is shown, **then** it lists the confirmed accounts.
- `docs/NEW_PROJECT.md` and `docs/tasks/new-project-bootstrap.md` (new decision D36) say the same.

**Owner's G1 answers (2026-12-04)**: plan approved with the guard; Lovable included (confirmed by
the agent through the MCP, not by the script); the Google sign-in gains the email permission.

## Edge cases

- A tool signed out: the report shows `null`; the agent gives the sign-in line, as today.
- Google's analytics sign-in made before this change has no email scope: the report shows
  `null` and the agent asks the owner to repeat the one-line Google sign-in once.
- An answers file without `accounts` (written before this change): `provision`, `emailjs`,
  `deploy` and `cleanup` refuse it and say that Step 0 must confirm the accounts.
- The owner switches an account mid-run: the next command stops; the agent asks again.
- A network failure while reading an account: that account shows `null`, the rest of the report
  stays, and the guard stops.

## 🧭 Tech Lead plan (Gate G1)

### Contracts

- `tools/new-project/accounts.ts` (new):
  - `signedInAccounts(): Promise<SignedInAccounts>`: `{ github: string | null, vercel: string | null,
sanity: { name, email } | null, google: { gcloud: string | null, analytics: string | null } }`.
  - `accountMismatches(confirmed: ConfirmedAccounts, current: SignedInAccounts, analytics: boolean): string[]`:
    one plain line per service that differs or is missing; the analytics sign-in only with
    analytics (pure, unit-tested).
  - `assertConfirmedAccounts(answers)`: throws with those lines; called first by `provision`,
    `emailjs`, `deploy` and `cleanup`.
- Sources: `gh api user` (exists); `vercel whoami` (returns the name instead of a boolean);
  Sanity `GET /users/me` with the CLI's own login (as `organizations()` does); `gcloud config get-value account`;
  the analytics sign-in's email from Google's `userinfo` endpoint, which needs the `userinfo.email` scope
  added to `ADC_SCOPES` (the owner repeats the one-line Google sign-in once).
- `answers.ts`: `AnswersSchema` gains a required `accounts` object (`AccountsSchema`; `google.analytics`
  nullable, required with analytics); `answers.spec.ts`
  and the existing fixtures updated.
- `cli.ts`: `preflight` adds `accounts` to its report; the four commands call the guard.

### Directory tree

```
tools/new-project/
  accounts.ts            new: read the signed-in accounts, compare with the confirmed ones
  accounts.spec.ts       new: accountMismatches cases
  answers.ts             accounts in the schema
  answers.spec.ts        updated
  cli.ts                 preflight report + guard in provision, emailjs, deploy, cleanup
  github.ts · sanity.ts · vercel.ts · google.ts   who-am-I readers, ADC email scope
.ai/shared/workflows/new-project.md    Step 0: confirm accounts; Step 1: write them; G1 lists them; EmailJS confirm
docs/NEW_PROJECT.md                   the account confirmation in the owner's view
docs/tasks/new-project-bootstrap.md   D36
```

### Owner → tasks

- backend-engineer: `accounts.ts`, readers, schema, CLI guard.
- qa-engineer: `accounts.spec.ts`, `answers.spec.ts`; `pnpm verify`; `pnpm new-project preflight`
  run on this machine to show the real report; the guard checked with an answers file whose
  accounts differ (the command stops before any service call).
- tech-lead: workflow and docs.

### Risks

- The Google sign-in gains one scope: the owner repeats one line once.
- Nothing is created to test this: the guard is proved with a mismatching answers file and
  `provision` stopping at once.
