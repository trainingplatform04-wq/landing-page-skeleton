---
status: 'Review' # To Do | In Progress | Review | Done
assignee: 'Tech Lead'
lastUpdated: '2026-11-29'
---

# `/new-project` creates a whole client project

## 🔗 Resources

- **Design change**: none
- **Related Issues**: —
- **Decisions**: the owner's answers of 2026-11-29 (question rounds in the `/new-project` planning
  session), recorded in the table below. Anything not in it is not decided and is not built.

## 👤 User Story

**As** the agency owner,
**I want** `/new-project` to create a new repository, its services and its first Development site
from the skeleton,
**So that** a new client starts with everything configured and the team only builds features and
designs.

## 🧾 Decisions (owner, 2026-11-29)

| #   | Topic                           | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| --- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| D1  | Where it runs                   | From the skeleton folder; it creates `../<slug>` next to it                                                                                                                                                                                                                                                                                                                                                                                            |
| D2  | GitHub                          | New **private** repository under `oelleuch1`, named `<slug>`                                                                                                                                                                                                                                                                                                                                                                                           |
| D3  | Branches                        | `skeleton` = the skeleton's `develop`, full history. `main` and `develop` = **separate history**, one commit `feat: setup` with the configured minimal code                                                                                                                                                                                                                                                                                            |
| D4  | Minimal code                    | Core + the examples chosen in the question round; skeleton history docs left out (design changes 0001–0003, briefs, tasks, legal audit, FitFlow task); templates kept                                                                                                                                                                                                                                                                                  |
| D5  | Skeleton link                   | Remote `skeleton` in the clone; `skeleton` branch guarded by a **CI check** (GitHub Free has no branch protection on private repos)                                                                                                                                                                                                                                                                                                                    |
| D6  | Skeleton updates                | `/skeleton-sync` in client repos: refreshes the `skeleton` branch and lists what changed; porting into `develop` is a normal `/feature`                                                                                                                                                                                                                                                                                                                |
| D7  | `/new-project` in clients       | Skeleton only; client repos get `/skeleton-sync`                                                                                                                                                                                                                                                                                                                                                                                                       |
| D8  | Languages                       | One default + any number of others, any language; default without URL prefix (as today)                                                                                                                                                                                                                                                                                                                                                                |
| D9  | Translations                    | URL paths, UI texts, seed copy drafted by the AI, reviewed at G1 of the run                                                                                                                                                                                                                                                                                                                                                                            |
| D10 | Legal pages                     | From the client's country: Impressum only for DE/AT/CH, otherwise Legal notice + Privacy                                                                                                                                                                                                                                                                                                                                                               |
| D11 | Time zone, currency             | Two direct questions every time                                                                                                                                                                                                                                                                                                                                                                                                                        |
| D12 | Names                           | Slug everywhere: folder, repo, npm name `<slug>`; Vercel `<slug>-webapp`, `<slug>-studio`; Sanity project = client name                                                                                                                                                                                                                                                                                                                                |
| D13 | Business data                   | Asked, optional (legal name, address, email, phone); missing fields stay demo placeholders                                                                                                                                                                                                                                                                                                                                                             |
| D14 | Demo seed                       | Same structure, texts adapted to the client's business and languages; demo images kept                                                                                                                                                                                                                                                                                                                                                                 |
| D15 | Accounts                        | One owner login per service. Shared: Vercel (personal account, Hobby for now), GitHub (`oelleuch1`), one **new dedicated** Google Cloud project. **Per client** (free, owner, 2026-11-30): a Sanity **organization**, a GTM account and a GA4 account, created by the owner after G1 (no API creates them). A GitHub organization per client is out: Vercel Hobby can't deploy a private organization repository                                       |
| D16 | Agency one-time setup           | **Inside `/new-project`**: the first run detects what is missing (sign-ins, the Google Cloud project) and walks the owner through it; every run guides the client accounts of D15                                                                                                                                                                                                                                                                      |
| D17 | Tooling                         | A Node script using `gh`, `sanity`, `vercel`, `gcloud` and REST APIs                                                                                                                                                                                                                                                                                                                                                                                   |
| D18 | Local state                     | Only the web app's and the Studio's `.env` files; a rerun finds finished steps by looking them up by name                                                                                                                                                                                                                                                                                                                                              |
| D19 | Reruns                          | Resumable: each step skips itself when already done                                                                                                                                                                                                                                                                                                                                                                                                    |
| D20 | Gate                            | G1 (plan) before anything is created outside the machine                                                                                                                                                                                                                                                                                                                                                                                               |
| D21 | Analytics                       | Asked yes/no; yes = GA4 property + web stream and GTM container (from `docs/analytics/gtm-container.json`) created by API, published, `NUXT_PUBLIC_GTM_ID` set                                                                                                                                                                                                                                                                                         |
| D22 | PageSpeed key                   | **One key shared by every client** (owner, 2026-11-30), in the agency Google Cloud project; cleanup keeps it                                                                                                                                                                                                                                                                                                                                           |
| D23 | EmailJS                         | Guided manual step on the **client's own** EmailJS account; the three values are pasted, then written to Vercel                                                                                                                                                                                                                                                                                                                                        |
| D24 | Sanity editors                  | Invited by email, role **Editor**: the client's own email (one per client, created by the owner, 2026-11-30; `clientEmail`, never one of the owner's accounts, owner 2026-12-06) and any other editor. Not invited to GitHub                                                                                                                                                                                                                           |
| D25 | Custom domain                   | Not part of the command                                                                                                                                                                                                                                                                                                                                                                                                                                |
| D26 | Deploys                         | **No production deploy** at creation; the run ends with a verified Development site (deploy, seed, smoke)                                                                                                                                                                                                                                                                                                                                              |
| D27 | Brand                           | From the client's **Lovable** project (MCP, free tools): theme imported once, then code holds the tokens as today                                                                                                                                                                                                                                                                                                                                      |
| D28 | Lovable screens                 | Listed in the question round; each one the owner marks approved gets its D2 changeset + task; the others become a `/design` backlog                                                                                                                                                                                                                                                                                                                    |
| D29 | No Lovable project              | Skeleton theme; the first `/design` creates the Lovable project                                                                                                                                                                                                                                                                                                                                                                                        |
| D30 | Lovable without conventions     | Imported anyway; conventions written to its project knowledge (free)                                                                                                                                                                                                                                                                                                                                                                                   |
| D31 | Local gates                     | Full gates (`pnpm verify` + E2E) pass before `feat: setup` is pushed                                                                                                                                                                                                                                                                                                                                                                                   |
| D32 | Test of this feature            | One real throwaway project created end to end, then fully deleted                                                                                                                                                                                                                                                                                                                                                                                      |
| D33 | Vercel ↔ GitHub                 | Unknown which GitHub account Vercel is connected to: the first run checks it and reports                                                                                                                                                                                                                                                                                                                                                               |
| D34 | Lovable first (2026-12-01)      | With a Lovable project, Lovable is the only source of truth: its screens are the pages, built identical (sections, texts, header, footer), its hard-coded content becomes Sanity content and seed; the examples question is not asked and every skeleton example is removed; only the legal pages, consent window and language switcher are added, in its design; the pages are built right after the first deploy, one PR each for the owner's review |
| D35 | Owner reviews (2026-12-01)      | Every PR waits for the owner's go before it merges (gate R); questions are options to pick; owner steps are exact click paths or one short command line; the agency signs in to Google with its own OAuth client                                                                                                                                                                                                                                       |
| D36 | Accounts confirmed (2026-12-04) | Every run shows the account each service is signed in with (GitHub, Vercel, Sanity, Google `gcloud` and analytics, Lovable; EmailJS asked at its step) and the owner confirms or switches each one before the questions; the confirmed accounts go into the answers file and `provision`, `emailjs`, `deploy`, `cleanup` stop when one differs (`docs/tasks/new-project-account-check.md`)                                                             |

## ✅ Acceptance Criteria

- **Given** the skeleton on `develop`, **when** `/new-project <client>` runs, **then** it asks one
  question round (options to pick), shows a plan and creates nothing before the owner approves it.
- **Given** the approval, **when** the run ends, **then** `../<slug>` exists with remotes `origin`
  (private `oelleuch1/<slug>`) and `skeleton`, and the repository has `skeleton` (skeleton
  history), `main` and `develop` (one commit `feat: setup` each).
- **Given** the chosen languages, **when** the site builds, **then** the default language has no
  URL prefix, every language has its routes, UI texts and seed copy, and no German remains when
  German was not chosen.
- **Given** the services, **when** the run ends, **then** Sanity (project, `development` and
  `production` datasets, CORS, seed token, editor invites), Vercel (two projects, every env row,
  Deployment Protection off, deploy token), GitHub (3 secrets, the Dependabot copy, 8 variables)
  and, if chosen, GA4 + GTM are configured without the owner typing a value, except EmailJS.
- **Given** a failure halfway, **when** the command runs again, **then** finished steps are
  skipped and it continues.
- **Given** the end of the run, **when** Development is opened, **then** the Deploy run is green,
  the smoke test passes and the seeded pages show; production was never deployed.
- **Given** a push or PR to `skeleton` that is not a `/skeleton-sync`, **when** CI runs, **then**
  it fails with the reason.
- **Given** a Lovable project, **when** setup imports it, **then** colours, radius and fonts
  (self-hosted) are in `app.config.ts` and `assets/css/main.css`, the registry names the project,
  and each screen marked approved has `docs/design/changes/<id>-<page>/` and `docs/tasks/<page>.md`.

## Edge cases

- Folder or repository `<slug>` already exists: stop, name it, never overwrite.
- A Vercel or Sanity name already taken worldwide: stop, propose `<slug>-<n>`, the owner picks.
- An agency sign-in or the Google Cloud project missing (first run), or a client account (every run): guided step, then the run continues.
- A sign-in expired: the command asks for that one sign-in and continues.
- Values never appear in files, commits or chat (operating-model §6); only in `.env`, Vercel and
  GitHub secrets.

---

## 🧭 Tech Lead plan (Gate G1)

### 1. The run, end to end

```
/new-project <client>                       (run from the skeleton, on develop, clean tree)
 0  Preflight      tools + sign-ins (gh, vercel, sanity, gcloud, lovable); first run: agency setup (D16)
 1  Questions      one round, options to pick (list in §2)
 2  Plan → 🚦 G1   names, languages, examples kept, legal country, TZ/currency, translations draft,
                   Lovable theme + screens, the services that will be created
    Client accounts the owner creates the client's Sanity organization (and GTM + GA4 accounts
                   with analytics), D15; their ids go into the answers file
 3  Local build    ../<slug>: clone skeleton develop → transform (§3) → local gates (D31)
 4  GitHub         create private repo, Actions OFF, push `skeleton`, then `main` + `develop`
                   (orphan `feat: setup`), default branch develop
 5  Sanity         project in the client's org, datasets, CORS, seed token, editor invites
 6  Vercel         2 projects (git-connected, Node 24, Studio root `studio`), protection off,
                   every env row (batch API), deploy token
 7  Google         PageSpeed key; analytics yes: GA4 property + stream, GTM container + publish
 8  EmailJS        guided manual step, 3 values → Vercel
 9  GitHub config  secrets (+ Dependabot copy), 8 variables, Actions ON, local .env files
10  Development    run Deploy on develop → watch → smoke + seed → report URLs
```

Every step from 4 starts with "already done?" (looked up by name), so a rerun continues (D19).
Production stays undeployed because `main` is pushed while Actions are off and Vercel's Git
auto-deploys are already disabled in `vercel.json` (D26).

### 2. Question round (one round, options)

Client name (→ slug) · site name · country (→ legal pages) · time zone · currency · default
language · other languages · examples to keep (About, FAQ, Testimonials, Offers, Magazine, Home sections) ·
business details (optional) · Lovable project (list from the workspace, or none) · approved
screens (if a Lovable project) · analytics yes/no · the client's email and other Sanity editor
emails · EmailJS now or later.

### 3. The transform (`feat: setup` content)

| Change              | Files                                                                                                                                      |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Names               | `package.json` `name`, `nuxt.config.ts` `site.name`, `studio/sanity.config.ts` `title`, README                                             |
| Languages           | `constants/i18n.constants.ts`, `constants/routes.constants.ts`, `i18n/locales/<code>.json` (added/removed), seed copy keys                 |
| Legal               | Imprint/privacy route names and seed texts by country (D10)                                                                                |
| Time zone, currency | `constants/date.constants.ts`, `utils/price/price.utils.ts` (currency moves to a constant)                                                 |
| Examples            | Rows of `docs/SKELETON.md` for each removed example                                                                                        |
| Brand (Lovable)     | `app.config.ts`, `assets/css/main.css`, self-hosted fonts; `docs/design/design-system.md` registry                                         |
| Approved screens    | `docs/design/changes/<id>-<page>/`, `docs/tasks/<page>.md`                                                                                 |
| Seed                | `studio/seed/seed.copy.ts` adapted (D14), business data (D13)                                                                              |
| Tests               | E2E fixtures, specs that assume `de`/`en` (24 files today: `tests/e2e/*`, `utils/date`, `utils/price`, `studio/seed`, `studio/utils/slug`) |
| Left out (D4, D7)   | skeleton history docs, `/new-project` (command, workflow, Antigravity skill, `tools/new-project/`)                                         |
| Added               | `/skeleton-sync` (command, workflow, Antigravity skill), the `skeleton` CI guard                                                           |

### 4. Directory tree (this PR, skeleton repository)

```
tools/new-project/                     NEW  the provisioning script (skeleton only)
  index.ts                                  step runner: preflight → … → development, resumable
  questions.ts                              question-round schema, validation, slug
  transform/                                one module per §3 row (+ co-located *.spec.ts)
  services/{github,sanity,vercel,google,emailjs}.ts   one module per service, idempotent steps
  shell.ts                                  CLI + REST calls, values never logged
  *.spec.ts                                 unit tests with faked CLIs/REST
tools/skeleton-sync/                   NEW  copied into client repos: refresh `skeleton`, list changes
.github/workflows/skeleton-guard.yml   NEW  fails PRs into / foreign pushes to `skeleton` (client repos only)
.ai/shared/workflows/new-project.md    REWRITE  the run above, agents and gates
.ai/shared/workflows/skeleton-sync.md  NEW
.claude/commands/skeleton-sync.md      NEW  pointer
.agents/skills/skeleton-sync/          NEW  pointer
.claude/commands/new-project.md, .agents/skills/new-project/   UPDATE descriptions
constants/date.constants.ts, utils/price/price.utils.ts, constants/   UPDATE  currency becomes a constant
docs/NEW_PROJECT.md                    REWRITE  human view of the run, agency setup, manual steps
docs/deployment/DEPLOYMENT.md          UPDATE  "automated by /new-project" per part, manual fallback kept
docs/design/DESIGN_WORKFLOW.md, docs/adr/0005-design-track-lovable.md   UPDATE  theme imported once at creation (D27)
docs/SKELETON.md, CLAUDE.md, README.md UPDATE  commands, tools/, skeleton branch
tests/orchestration/orchestration.spec.ts   UPDATE  new command, pointers, paths
package.json                           UPDATE  `new-project`, `skeleton-sync` scripts
```

### 5. Owner → tasks

| #   | Owner             | Task                                                                                 | Needs |
| --- | ----------------- | ------------------------------------------------------------------------------------ | ----- |
| 1   | devops-engineer   | Script skeleton: runner, resumable steps, `shell.ts`, preflight + agency setup (D16) | —     |
| 2   | devops-engineer   | GitHub: repo, Actions off/on, branches, secrets, Dependabot secret, variables        | 1     |
| 3   | devops-engineer   | Sanity: project in org, datasets, CORS, `tokens create`, `users invite`              | 1     |
| 4   | devops-engineer   | Vercel: projects, settings, protection off, env batch, `POST /v3/user/tokens`        | 1, 3  |
| 5   | devops-engineer   | Google: dedicated project, one shared PageSpeed key, GA4 + GTM via API, publish      | 1     |
| 6   | devops-engineer   | EmailJS guided step; Development deploy, watch, report                               | 2–5   |
| 7   | backend-engineer  | Transform: names, languages, legal, TZ/currency, examples, seed copy, fixtures       | 1     |
| 8   | designer-engineer | Lovable import: theme → tokens + fonts, registry, screens → changesets + tasks       | 7     |
| 9   | devops-engineer   | `/skeleton-sync` + `skeleton-guard.yml`                                              | 2     |
| 10  | qa-engineer       | Unit specs for every module; local gates; real throwaway run (D32) and full cleanup  | 2–9   |
| 11  | tech-lead         | Workflows, pointers, docs, ADR 0005 update, drift test                               | all   |

### 6. Risks

- **Real accounts and money**: the script creates resources in real accounts. Every create is
  preceded by a lookup; the G1 plan of each run lists exactly what will be created; the throwaway
  test (D32) is deleted in full.
- **Secrets**: tokens pass only from one API to the next (Sanity → GitHub secret, Vercel → GitHub
  secret, Google → GitHub secret) and into `.env`; never printed, never in a file the repo tracks.
- **Vercel Hobby**: commercial use is not allowed on Hobby; a client project goes live only after
  the plan is upgraded (noted in the hand-back, D15).
- **Vercel ↔ GitHub link** (D33): if Vercel's GitHub app can't see `oelleuch1` repos, project
  creation stops with the exact click path.
- **Sanity organizations and GTM/GA4 accounts can't be created by API**: the owner creates the
  client's ones by hand after G1, guided by the run (D15).
- **Language change is wide**: 24 files assume `de`/`en` today; the transform is tested per locale
  set (`de+en`, `en` only, `fr+en+ar`) in unit specs, and the throwaway run uses a non-German
  default.
- **Lovable projects without conventions** (D30): theme extraction reads CSS variables; when a
  value can't be mapped, the run lists it in the G1 plan instead of guessing.
- **Web performance**: no page code changes in the skeleton beyond a currency constant; the client
  site is measured on its first Development deploy by the existing gate.
- **Free CI guard is not protection** (D5): it fails loudly but a push still lands; documented.
