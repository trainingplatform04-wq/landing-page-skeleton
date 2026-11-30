---
name: new-project
description: >-
  Creates a client project from the skeleton: one question round, plan gate G1, the
  folder next to the skeleton with a `skeleton` branch and a `feat: setup` commit on
  main and develop, the client's own Sanity organization and GA4 + GTM accounts, GitHub,
  Sanity, Vercel, Google (PageSpeed, GA4, GTM), the EmailJS step, and a verified Development site.
---

# New Project

Obey `.ai/shared/workflows/operating-model.md`. The decisions this workflow implements are in `docs/tasks/new-project-bootstrap.md` (D1–D33); the human view is `docs/NEW_PROJECT.md`. Run it **from the skeleton**, on `develop`, with a clean tree. The mechanical half is `pnpm new-project <command>` (`tools/new-project/cli.ts`); every command can run again and skips what is done.

Values never appear in chat, files or commits (operating-model §6): the commands hand tokens from one service to the other and write only `.env` files.

## Step 0: Preflight and agency setup (once ever, D16)

Run `pnpm new-project preflight` (add `--google-project <id>` once the agency project exists; without it, find the project with `gcloud projects list --filter=labels.purpose=landing-agency`). For every missing item, give the owner the exact action and wait for "done", then run preflight again:

| Missing                       | The owner does                                                                                                                                                                     |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `github` not the repo owner   | `! gh auth login` with the account that owns client repositories (D2)                                                                                                              |
| `vercel: false`               | `! vercel login`                                                                                                                                                                   |
| `sanity: false`               | `! cd studio && pnpm exec sanity login`                                                                                                                                            |
| `google: null` / no project   | Agree an id with the owner (globally unique, e.g. `landing-agency-<4 digits>`), then run `pnpm new-project agency --google-project <id>` (creates it, enables the APIs, labels it) |
| `credentials: false`          | `! <adcLogin from the report>`, then `! gcloud auth application-default set-quota-project <id>`                                                                                    |
| `apis` not empty              | `pnpm new-project agency --google-project <id>` again                                                                                                                              |
| Lovable MCP not authenticated | `/mcp` → `lovable` → authenticate (docs/design/DESIGN_WORKFLOW.md §6.1)                                                                                                            |

## Step 1: Questions (one round, options to pick)

Ask with the option dialog, a recommendation first, in batches of up to four; free text goes through "Other". Every question stands on its own:

1. Client name (→ slug, shown) and site name.
2. Country (ISO code; decides the legal pages, D10), time zone, currency (two direct questions, D11).
3. Default language, other languages (any, D8).
4. Examples to keep (`docs/SKELETON.md`): About, FAQ, Testimonials, Offers, Magazine, Home sections.
5. Business details, optional (D13): legal name, address, email, phone.
6. Lovable project (list the workspace's projects with the `lovable` MCP, or "none", D29). With a project: list its screens (`src/routes/*.tsx`) and ask which are **approved** (multi-select, D28).
7. Analytics yes/no (D21). The client's Gmail (one per client, created by the owner) and any other Sanity editor emails (D24): all invited to Sanity as Editors, never to GitHub.

Write the answers as JSON (schema: `tools/new-project/answers.ts`) to a file in the OS temp folder, never in a repository. `skeletonRepository` is this repository's `owner/name`. The account ids (`sanityOrganization`, `google.gtmAccountId`, `google.ga4AccountId`) are added in Step 2b, before the first command reads the file.

## Step 2: Plan → 🚦 Gate G1

Show, as the Tech Lead: the names and addresses (`projectNames`), the languages with the **drafted** translated URL paths (D9), the legal pages for the country, time zone and currency, the examples removed, how the demo copy is adapted (D14), the privacy text with or without its statistics section, the Lovable theme mapping (colours, radius, fonts; any value that can't be mapped is listed, never guessed, D30) and the screens that become changesets, and the list of what will be created: the client accounts the owner creates (Sanity organization; GTM and GA4 accounts if analytics), then the GitHub repository (private, under `githubOwner`), Sanity project, two Vercel projects (the owner's personal account), PageSpeed key, GA4 property and GTM container if analytics. **Stop until the owner approves.** Nothing outside the machine exists before this approval (D20).

## Step 2b: The client's accounts (owner, every run, D15)

Right after the approval, the owner creates the client's own accounts by hand (no API creates them), each named after the client, and says "done":

| Account                 | The owner does                                                                                                                                                                                                                                                                                                             |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sanity organization     | <https://www.sanity.io/manage> → **Create organization**: the client's name (free)                                                                                                                                                                                                                                         |
| GTM account (analytics) | <https://tagmanager.google.com> → **Create account**: the client's name, country, a first container named `<slug>` (Web), accept the terms with the data processing terms                                                                                                                                                  |
| GA4 account (analytics) | <https://analytics.google.com> → **Admin → Create account**: the client's name, untick every data sharing option, a first property named `<slug>` with the client's time zone and currency, accept the terms with the data processing terms (docs/analytics/GTM.md §3); leave the data stream step, the command creates it |

Then run `pnpm new-project preflight --google-project <id>`, pick the new organization and accounts by name, and write their ids into the answers file (`sanityOrganization`, `google.gtmAccountId`, `google.ga4AccountId`). The command reuses the container and the property named `<slug>`.

## Step 3: The local project

1. `pnpm new-project scaffold --answers <file>`: `../<slug>`, branch `skeleton` (the skeleton's history), branch `develop` without history holding the skeleton minus its own history and `/new-project` (D3, D4, D7), with the names, time zone, currency and locale list set.
2. In `../<slug>` (the agent's part, each as the persona that owns it):
   - **backend-engineer**, languages (D8, D9): `constants/routes.constants.ts` paths for every locale; `i18n/locales/<code>.json` for every locale, translated from `en.json`, and the files of dropped locales removed; `studio/seed/seed.copy.ts` keyed by the new locales; E2E fixtures (`tests/e2e/sanity/fixtures.ts`) and every spec that names a path or a language. `pnpm typecheck` lists what still names a removed locale.
   - **backend-engineer**, legal (D10): DE, AT, CH keep Impressum and Datenschutz; any other country gets a legal notice and a privacy policy (route paths and seed texts for that country's law, marked for the lawyer check of `docs/legal/go-live-checklist.md`).
   - **backend-engineer**, examples: each removed example's row of `docs/SKELETON.md`.
   - **backend-engineer**, seed (D13, D14): the demo copy rewritten for the client's business in every language, same structure, demo images kept; the business details given go into the business profile and imprint seed. **Analytics no**: the privacy seed text loses its statistics section (GTM, GA4, the `_ga` cookies) in every locale, so it names no tool the site doesn't use.
   - **designer-engineer**, Lovable (D27–D30), with a project only: read its theme with the free tools (`read_file` on its CSS/Tailwind theme) → `app.config.ts`, `assets/css/main.css`, fonts self-hosted; bind it in `docs/design/design-system.md`; write the conventions with `set_project_knowledge` (DESIGN_WORKFLOW §6.2–6.3). For every **approved** screen: the D2 outputs of DESIGN_WORKFLOW §10 (changeset, `docs/design/pages/<page>.md`, task `docs/tasks/<page>.md`). Unapproved screens: listed in the hand-back as `/design` backlog. Never spend credits.
   - **devops-engineer**: the client's `README.md` (name, addresses, commands).
3. **qa-engineer**: `pnpm typegen`, then the full local gates (`docs/conventions/CODING_STANDARDS.md` §7, D31). Fix until green.
4. `pnpm new-project commit --answers <file> --trailer "<attribution line>"` (one `--trailer` per line of the session's commit attribution): `feat: setup` on `develop`, `main` at the same commit.

## Step 4: Services

`pnpm new-project provision --answers <file>`: GitHub repository (private, Actions off, the three branches, default `develop`), Sanity (project in the organization, `development` dataset, CORS, seed token, editor invitations), Vercel (both projects, protection off, every env row, deploy token), Google (PageSpeed key; GA4 + GTM published, with analytics), GitHub secrets (with the Dependabot copy) and variables.

Blocker (operating-model §2): Vercel can't see the repository → the owner opens <https://github.com/settings/installations> → **Vercel** → **Configure** → repository access **All repositories** (or add `<slug>`) → **Save**; then run `provision` again.

Steps marked ✋ in its output are the owner's (the API offers no setting): with analytics, **GA4 ads personalisation off**, at the click path printed.

## Step 5: EmailJS (D23)

Guide the owner through `docs/contact/EMAILJS.md` on the **client's own** EmailJS account. The owner writes the three `NUXT_PUBLIC_EMAILJS_*` values into `../<slug>/.env` (never in the chat), then run `pnpm new-project emailjs --answers <file>`. If the owner defers it, the contact page shows an email link and the hand-back lists it.

## Step 6: Development (D26)

`pnpm new-project deploy --answers <file>`: Actions on, the Deploy workflow on `develop` (CI, both deploys, smoke test, seed), watched to the end. A red run is reported with its link and fixed like any blocker. Production is not deployed: the first production release is `.ai/shared/workflows/release.md` (G2) in the client repository.

## Step 7: Hand-back

The repository, the Development addresses (web app, Studio), what was created, and what is left for the owner: every ✋ step of the run (GA4 ads personalisation), with analytics the **Art. 28 agreement** between the client and the agency naming Google as sub-processor (`docs/legal/go-live-checklist.md` §3, before G2), EmailJS if deferred, the Vercel plan before going live (D15: Hobby forbids commercial use), the lawyer check, the `/design` backlog. Delete the answers file.

## Throwaway test (D32)

`pnpm new-project cleanup --answers <file> --confirm <slug>` deletes everything a run created (Vercel projects and token, Sanity project, PageSpeed key, GA4 property, GTM container, GitHub repository). Only for a test project, with the owner's go; the local folder and the client accounts of Step 2b (Sanity organization, GTM and GA4 accounts) are left for the owner to delete by hand.
