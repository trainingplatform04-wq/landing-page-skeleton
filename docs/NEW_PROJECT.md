# Start a new project from the skeleton

`/new-project <client>` creates a whole client project from this repository: a new folder **next to the skeleton**, a new private GitHub repository, its services, and a running Development site. The agent runs `.ai/shared/workflows/new-project.md`; the mechanical part is `pnpm new-project <command>` (`tools/new-project/`). The decisions behind it: `docs/tasks/new-project-bootstrap.md`.

## 1. What you get

```
Projects/
├── landing-page-skeleton/        ← this repository (where you run /new-project)
└── <slug>/                       ← the client project
    branches  skeleton  the skeleton's develop, with its history: the reference, refreshed by /skeleton-sync
              develop   one commit "feat: setup": the configured project (no skeleton history)
              main      the same commit; nothing deployed to production yet
```

| Service | Created                                                                                                                                                                                                                                                                |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GitHub  | private repository, default branch `develop`, secrets `VERCEL_TOKEN` (+ Dependabot copy), `SANITY_TOKEN`, `PAGESPEED_API_KEY`, eight variables (the seven of DEPLOYMENT §6.3 + `SKELETON_REPOSITORY`)                                                                  |
| Sanity  | project in the client's own organization, `production` and `development` (public), CORS, seed token, the client's Gmail and other editors invited as Editors                                                                                                           |
| Vercel  | `<slug>-webapp` and `<slug>-studio`, Node 24, Deployment Protection off, every env row of `docs/deployment/DEPLOYMENT.md` §3.2 and §4.2, the deploy token                                                                                                              |
| Google  | the agency's one PageSpeed key (shared by every client, created by the first run, kept by cleanup); with analytics, in the client's own GA4 and GTM accounts: a GA4 property and web stream, a GTM container built from `docs/analytics/gtm-container.json`, published |
| Local   | the web app's and the Studio's `.env` files filled: the only local record of the project                                                                                                                                                                               |

The run ends with the first Development deploy (CI, both apps, smoke test, demo content) watched to green.

## 2. What you do

| When                      | You                                                                                                                                                     |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| First run only            | Sign in once to GitHub, Vercel, Sanity and Google; the agent creates the agency's Google Cloud project                                                  |
| Every run: questions      | Pick the answers: client, languages, country, time zone, currency, examples, business details, Lovable project and approved screens, analytics, editors |
| Every run: plan (gate G1) | Approve the plan: nothing exists outside your machine before                                                                                            |
| Every run: accounts       | Create the client's Sanity organization and, with analytics, its GTM and GA4 accounts (the agent guides you; no API creates them)                       |
| Every run: EmailJS        | Set up the client's EmailJS (`docs/contact/EMAILJS.md`) and put the three values into the project's `.env`, or defer it                                 |
| Before going live         | Upgrade Vercel (Hobby forbids commercial use), the lawyer check (`docs/legal/go-live-checklist.md`), the first release (gate G2)                        |

## 3. The brand comes from Lovable

With a Lovable project, its theme (colours, radius, fonts) becomes our tokens once, at creation; from then on the code holds them and the design track works as usual (`docs/design/DESIGN_WORKFLOW.md`). The screens you mark approved arrive as changesets and tasks, ready for `/feature`; the others stay a `/design` backlog. Without a project, the skeleton's theme stays until the first `/design`.

## 4. After creation

| What                | Where                                                                                 |
| ------------------- | ------------------------------------------------------------------------------------- |
| Skeleton updates    | `/skeleton-sync` in the client project: refreshes `skeleton`, porting is a `/feature` |
| Menu                | `constants/navigation.constants.ts`                                                   |
| Custom domain       | `docs/deployment/DEPLOYMENT.md` §12.4                                                 |
| Custom page designs | `/design <page>` (`docs/design/DESIGN_WORKFLOW.md`)                                   |
| Editors             | write the production content in the Studio                                            |

## 5. A test project

`pnpm new-project cleanup --answers <file> --confirm <slug>` deletes everything a run created, for a throwaway test only (the shared PageSpeed key stays). The local folder and the client's Sanity organization, GTM and GA4 accounts stay for you to remove.
