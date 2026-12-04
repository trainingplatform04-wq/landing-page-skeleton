---
name: new-project
description: >-
  Creates a client project from the skeleton: one question round, plan gate G1, the
  folder next to the skeleton with a `skeleton` branch and a `feat: setup` commit on
  main and develop, the client's own Sanity organization and GA4 + GTM accounts, GitHub,
  Sanity, Vercel, Google (PageSpeed, GA4, GTM), the EmailJS step, and a verified Development site.
---

# New Project

Obey `.ai/shared/workflows/operating-model.md`. The decisions this workflow implements are in `docs/tasks/new-project-bootstrap.md` (D1–D36); the human view is `docs/NEW_PROJECT.md`. Run it **from the skeleton**, on `develop`, with a clean tree. The mechanical half is `pnpm new-project <command>` (`tools/new-project/cli.ts`); every command can run again and skips what is done.

Values never appear in chat, files or commits (operating-model §6): the commands hand tokens from one service to the other and write only `.env` files.

## Step 0: Preflight and agency setup (once ever, D16)

Run `pnpm new-project preflight` (add `--google-project <id>` once the agency project exists; without it, find the project with `gcloud projects list --filter=labels.purpose=landing-agency`). For every missing item, give the owner the exact action and wait for "done", then run preflight again:

| Missing                                                    | The owner does                                                                                                                                                                     |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `accounts.github: null`                                    | `! gh auth login` with the account that owns client repositories (D2)                                                                                                              |
| `accounts.vercel: null`                                    | `! vercel login`                                                                                                                                                                   |
| `accounts.sanity: null`                                    | `! cd studio && pnpm exec sanity login`                                                                                                                                            |
| `accounts.google.gcloud: null`                             | `! gcloud auth login`                                                                                                                                                              |
| `google: null` / no project                                | Agree an id with the owner (globally unique, e.g. `landing-agency-<4 digits>`), then run `pnpm new-project agency --google-project <id>` (creates it, enables the APIs, labels it) |
| `credentials: false`                                       | See **Google sign-in** below                                                                                                                                                       |
| `apis` not empty                                           | `pnpm new-project agency --google-project <id>` again                                                                                                                              |
| Lovable MCP not authenticated                              | `/mcp` → `lovable` → authenticate (docs/design/DESIGN_WORKFLOW.md §6.1)                                                                                                            |
| `accounts.google.analytics: null` with `credentials: true` | The Google sign-in predates the email permission (D36): the owner pastes the sign-in line of **Google sign-in** step 3 once more                                                   |

**Google sign-in (once).** Google blocks the analytics scopes for gcloud's own sign-in client
("This app is blocked"), so the agency signs in with its own OAuth client:

1. The owner, in the agency project of <https://console.cloud.google.com>: **APIs & Services → OAuth consent screen** → External, app name `landing-agency`, their own email as support and developer contact, **Test users → Add** their Google account; then **Credentials → Create credentials → OAuth client ID → Desktop app**, named `landing-agency-cli` → **Download JSON**.
2. The agent moves the file to `%APPDATA%/gcloud/landing-agency-oauth-client.json` (`~/.config/gcloud/` on macOS and Linux) and writes a script `adc-login.sh` next to it: `gcloud auth application-default login --client-id-file=<that file> --scopes=<the scopes of adcLogin in the report>`, then `gcloud auth application-default set-quota-project <id>`.
3. The owner pastes one line: `! bash "$APPDATA/gcloud/adc-login.sh"` (macOS, Linux: `! bash ~/.config/gcloud/adc-login.sh`). Google shows "Google hasn't verified this app": **Advanced → Go to landing-agency (unsafe)** → allow every box. The app is the owner's own; it stays in testing, free.

This is the agency's one sign-in: every client reuses it. Each client still gets its own GA4 and GTM accounts (Step 2b).

### Which accounts (every run, D36)

Nothing is asked or created before the owner has confirmed the account of every service. Show the signed-in accounts of the report (`accounts`) and, for Lovable, the account and workspace of the `lovable` MCP (`get_me`, `list_workspaces`). Then ask with the option dialog, **one question per service** (GitHub, Vercel, Sanity, Google `gcloud`, Lovable, and Google analytics only when the project has analytics; batches of up to four), each naming the account, e.g. "Sanity is signed in as <name> (<email>). Create this client's Sanity project with this account?":

- **Use this account (Recommended)**.
- **Switch account**: give the one line, then run `preflight` again and ask again for that service.

| Switch           | The owner pastes                                                                      |
| ---------------- | ------------------------------------------------------------------------------------- |
| GitHub           | `! gh auth login` (then `! gh auth switch` if both accounts stay signed in)           |
| Vercel           | `! vercel logout` then `! vercel login`                                               |
| Sanity           | `! cd studio && pnpm exec sanity logout` then `! cd studio && pnpm exec sanity login` |
| gcloud           | `! gcloud auth login`, choosing the account                                           |
| Google analytics | the sign-in line of **Google sign-in** step 3, choosing the account                   |
| Lovable          | `/mcp` → `lovable` → clear authentication → authenticate with the account             |

An unanswered question means no: the run stops there. The confirmed accounts go into the answers file (`accounts`, Step 1; `google.analytics` is `null` without analytics; Lovable is checked by the agent with `get_me` before every Lovable read). `provision`, `emailjs`, `deploy` and `cleanup` compare them with the signed-in accounts first and stop, before any call, when one differs (`tools/new-project/accounts.ts`): then switch back or confirm again. The agency setup (`agency`) runs only after this confirmation.

## Step 1: Questions (one round, options to pick)

Ask with the option dialog, a recommendation first, in batches of up to four; free text goes through "Other". Every question stands on its own:

1. Client name (→ slug, shown) and site name.
2. Country (ISO code; decides the legal pages, D10), time zone, currency (two direct questions, D11).
3. Default language, other languages (any, D8).
4. Lovable project (list the workspace's projects with the `lovable` MCP, or "none", D29). Ask it **before** anything about pages: with a project, Lovable is the only source of truth (operating-model §6) and decides the pages, see **Lovable first** below. With a project: list its screens (`src/routes/*.tsx`; `__root.tsx` is the shell, not a screen) and ask which are **approved** (multi-select, D28).
5. Examples to keep (`docs/SKELETON.md`): **only without a Lovable project**. With one, this question is never asked: every skeleton example page and block is removed, except the legal pages.
6. Business details, optional (D13): legal name, address, email, phone. With a Lovable project, the details its screens show (name, email, phone, place) are the answer: take them from its code and ask only for what is missing.
7. Analytics yes/no (D21). The client's Gmail (one per client, created by the owner) and any other Sanity editor emails (D24): all invited to Sanity as Editors, never to GitHub.

### Lovable first

With a Lovable project, read the whole prototype with the free tools (`list_files`, `read_file`, never `send_message`) **before the plan**:

- **Pages.** Every route file in `src/routes/` except `__root.tsx` is a page of the site; nothing else is. The site has exactly these pages, in every language, plus what the law or the languages require and the screens lack: the legal notice and privacy page of the country (D10), the consent window, a language switcher. These additions take the Lovable design (its header, footer, fonts and colours), never the skeleton's look.
- **Sections and shell.** Each page's sections, in order, and its header, footer, 404 page, title and description (`head()`), exactly as the screen has them. The skeleton's shared header, footer and blocks (About, FAQ, Testimonials, closing band, contact form) are not kept beside them.
- **Content.** Every text, list, figure, date, link and picture of each screen. Text hard-coded in the React file is content: it becomes a Sanity field (one document per language) and its English value the seed; nothing of a page's content stays in the code. Lists (jobs, skills, offers…) become arrays or collections, ordered as the screen orders them. Contact details become the business profile. Pictures in `src/assets/` are downloaded from the preview (`<preview_url>/<asset url>`) by the seed and uploaded to Sanity.
- **Theme.** The values the page actually renders: the `:root` variables of `src/styles.css` (the `.dark` block only when the page sets `class="dark"`; shadcn's default `.dark` block is otherwise unused), the fonts of `__root.tsx`, and the custom utilities (`@utility`, keyframes).
- **Features.** A form in a screen keeps the contact form (EmailJS, Step 5); no form: no contact form and no EmailJS step. The same for embeds (videos), maps and newsletters: only what a screen has. A single colour scheme in the prototype means no colour-mode switch **and no colour-mode module**: `ui: { colorMode: false }` and the scheme's class on `<html>` (`app.head.htmlAttrs`), with `plugins/colorMode.client.ts`, the `color-mode` cookie entry and its consent texts removed. The module alone writes its cookie on every first visit, before consent. A consent E2E checks the browser's real cookies against `constants/cookies.constants.ts`. The consent window keeps the system font (`ConsentBanner`): a web font arriving after it re-wraps the centred window, a layout shift PageSpeed fails on mobile.

Write the answers as JSON (schema: `tools/new-project/answers.ts`) to a file in the OS temp folder, never in a repository. `skeletonRepository` is this repository's `owner/name`. The accounts confirmed in Step 0 go into `accounts` (schema: `AccountsSchema`). The account ids (`sanityOrganization`, `google.gtmAccountId`, `google.ga4AccountId`) are added in Step 2b, before the first command reads the file.

## Step 2: Plan → 🚦 Gate G1

Show, as the Tech Lead: the names and addresses (`projectNames`), the languages with the **drafted** translated URL paths (D9), the legal pages for the country, time zone and currency, the examples removed, how the demo copy is adapted (D14), the privacy text with or without its statistics section, the Lovable theme mapping (colours, radius, fonts; any value that can't be mapped is listed, never guessed, D30) and the pages (with Lovable: its screens, one task each, and the legal additions; without: the kept examples), the content model drafted from each screen's data, the **accounts confirmed in Step 0** (one line per service, with the account each uses), and the list of what will be created: the client accounts the owner creates (Sanity organization; GTM and GA4 accounts if analytics), then the GitHub repository (private, under `githubOwner`), Sanity project, two Vercel projects (the owner's personal account), PageSpeed key, GA4 property and GTM container if analytics. **Stop until the owner approves.** Nothing outside the machine exists before this approval (D20).

## Step 2b: The client's accounts (owner, every run, D15)

Right after the approval, the owner creates the client's own accounts by hand (no API creates them), each named after the client, and says "done":

| Account                 | The owner does                                                                                                                                                                                                                                                                                                             |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sanity organization     | <https://www.sanity.io/manage> → **Create organization**: the client's name (free). A free Sanity account can't own a second organization: then the project goes into the existing one (its id in `sanityOrganization`)                                                                                                    |
| GTM account (analytics) | <https://tagmanager.google.com> → **Create account**: the client's name, country, a first container named `<slug>` (Web), accept the terms with the data processing terms                                                                                                                                                  |
| GA4 account (analytics) | <https://analytics.google.com> → **Admin → Create account**: the client's name, untick every data sharing option, a first property named `<slug>` with the client's time zone and currency, accept the terms with the data processing terms (docs/analytics/GTM.md §3); leave the data stream step, the command creates it |

Then run `pnpm new-project preflight --google-project <id>`, pick the new organization and accounts by name, and write their ids into the answers file (`sanityOrganization`, `google.gtmAccountId`, `google.ga4AccountId`). The command reuses the container and the property named `<slug>`.

## Step 3: The local project

1. `pnpm new-project scaffold --answers <file>`: `../<slug>`, branch `skeleton` (the skeleton's history), branch `develop` without history holding the skeleton minus its own history and `/new-project` (D3, D4, D7), with the names, time zone, currency and locale list set.
2. In `../<slug>` (the agent's part, each as the persona that owns it):
   - **backend-engineer**, languages (D8, D9): `constants/routes.constants.ts` paths for every locale; `i18n/locales/<code>.json` for every locale, translated from `en.json`, and the files of dropped locales removed; `studio/seed/seed.copy.ts` keyed by the new locales; E2E fixtures (`tests/e2e/sanity/fixtures.ts`) and every spec that names a path or a language. `pnpm typecheck` lists what still names a removed locale.
   - **backend-engineer**, legal (D10): DE, AT, CH keep Impressum and Datenschutz; any other country gets a legal notice and a privacy policy (route paths and seed texts for that country's law, marked for the lawyer check of `docs/legal/go-live-checklist.md`).
   - **backend-engineer**, examples: without Lovable, each removed example; with Lovable, **every** example page, block, schema, seed entry, fixture, spec and text that no screen has (About, FAQ, Testimonials, Offers, Magazine, closing band, the contact form when no screen has one); and its row of `docs/SKELETON.md`.
   - **backend-engineer**, seed (D13, D14): the demo copy rewritten for the client's business in every language, same structure, demo images kept; the business details given go into the business profile and imprint seed. **Analytics no**: the privacy seed text loses its statistics section (GTM, GA4, the `_ga` cookies) in every locale, so it names no tool the site doesn't use.
   - **designer-engineer**, Lovable (D27–D30), with a project only: its theme as **Lovable first** describes (`:root` values, fonts, utilities) → `app.config.ts`, `assets/css/main.css`, fonts self-hosted; bind it in `docs/design/design-system.md`; write the conventions with `set_project_knowledge` (DESIGN_WORKFLOW §6.2–6.3). For every **approved** screen: the D2 outputs of DESIGN_WORKFLOW §10 (changeset, `docs/design/pages/<page>.md`, task `docs/tasks/<page>.md`), each section's content taken from the screen word for word, and the prototype's header and footer as a section of the first task. Unapproved screens: listed in the hand-back as `/design` backlog. Never spend credits.
   - **devops-engineer**: the client's `README.md` (name, addresses, commands).
3. **qa-engineer**: `pnpm typegen`, then the full local gates (`docs/conventions/CODING_STANDARDS.md` §7, D31). Fix until green.
4. `pnpm new-project commit --answers <file> --trailer "<attribution line>"` (one `--trailer` per line of the session's commit attribution): `feat: setup` on `develop`, `main` at the same commit.

## Step 4: Services

`pnpm new-project provision --answers <file>`: GitHub repository (private, Actions off, the three branches, default `develop`), Sanity (project in the organization, `development` dataset, CORS, seed token, editor invitations), Vercel (both projects, protection off, every env row, deploy token), Google (PageSpeed key; GA4 + GTM published, with analytics), GitHub secrets (with the Dependabot copy) and variables.

Blocker (operating-model §2): Vercel's GitHub connection must be the account that owns the repository (`githubOwner`); if it is another account, the owner relinks it at <https://vercel.com/account/settings/authentication> first. Vercel can't see the repository → the owner opens <https://github.com/settings/installations> → **Vercel** → **Configure** → repository access **All repositories** (or add `<slug>`) → **Save**; then run `provision` again.

Blocker: `Cannot create tokens for this app (403)`: Vercel refuses a token from the CLI login. The owner creates it at <https://vercel.com/account/settings/tokens> (name `github-actions-<slug>`, expiry 1 year) and adds it as the secret `VERCEL_TOKEN` twice in the client repository: **Settings → Secrets and variables → Actions → New repository secret**, and the same under **Dependabot**. Never in the chat. Then run `provision` again: with both copies present it keeps them.

Steps marked ✋ in its output are the owner's (the API offers no setting): with analytics, **GA4 ads personalisation off**, at the click path printed.

## Step 5: EmailJS (D23)

Only when the site has a contact form (with Lovable: a screen has one). Otherwise skip this step.

EmailJS has no command line, so its account is confirmed here (D36): ask with the option dialog "Are you signed in to EmailJS with the client's own account (the client's Gmail)?", options **Yes (Recommended)** and **No, switch first** (<https://dashboard.emailjs.com> → profile menu → **Sign out**, then sign in with the client's Gmail). Then guide the owner through `docs/contact/EMAILJS.md` on the **client's own** EmailJS account. The owner writes the three `NUXT_PUBLIC_EMAILJS_*` values into `../<slug>/.env` (never in the chat), then run `pnpm new-project emailjs --answers <file>`. If the owner defers it, the contact page shows an email link and the hand-back lists it.

## Step 6: Development (D26)

`pnpm new-project deploy --answers <file>`: Actions on, the Deploy workflow on `develop` (CI, both deploys, smoke test, seed of the `development` dataset only), watched to the end. Then fetch every page of the Development address in every language (operating-model §6, **Nothing is delivered unverified**): each answers 200 with its own title, heading and content. A red run is reported with its link and fixed like any blocker. Production is not deployed: the first production release is `.ai/shared/workflows/release.md` (G2) in the client repository.

## Step 6b: The pages (with a Lovable project)

The setup commit holds the theme and the tasks; the pages are built right after, without waiting: for each approved screen's task, in route order, run `.ai/shared/workflows/feature-orchestration.md` from Step 2 **in the client project** (the Tech Lead passes G1, operating-model §1). Each page is built identical to its screen (DESIGN_WORKFLOW §13) and ends as a review-ready PR waiting for the owner's go (gate R). The hand-back lists these PRs.

## Step 7: Hand-back

The repository, the Development addresses (web app, Studio), what was created, and what is left for the owner: every ✋ step of the run (GA4 ads personalisation), with analytics the **Art. 28 agreement** between the client and the agency naming Google as sub-processor (`docs/legal/go-live-checklist.md` §3, before G2), EmailJS if deferred, the Vercel plan before going live (D15: Hobby forbids commercial use), the lawyer check, the `/design` backlog. Delete the answers file.

## Throwaway test (D32)

`pnpm new-project cleanup --answers <file> --confirm <slug>` deletes everything a run created (Vercel projects and token, Sanity project, GA4 property, GTM container, GitHub repository). Only for a test project, with the owner's go; the local folder and the client accounts of Step 2b (Sanity organization, GTM and GA4 accounts) are left for the owner to delete by hand.
