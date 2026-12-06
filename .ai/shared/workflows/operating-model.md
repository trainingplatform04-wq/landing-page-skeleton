---
name: operating-model
description: >-
  Rules every agent and workflow obeys: where humans decide, what agents do
  autonomously, how blockers are handled, reviewer independence, and how every
  GitHub comment is signed. Overrides any conflicting wording elsewhere.
---

# Operating Model

This file is the single source of truth for **autonomy, human gates, blockers, reviewer independence and comment signatures**. If any agent persona or workflow disagrees with it, this file wins, and the disagreement is a bug to fix.

## 1. Human gates: agents stop exactly three times

| Gate                       | When                                        | Who stops    | What the human sees                             |
| -------------------------- | ------------------------------------------- | ------------ | ----------------------------------------------- |
| **G1: Plan approval**      | After the Tech Lead's plan, before any code | Tech Lead    | Plan, directory tree, owner → task list, risks  |
| **R: Owner review**        | Before any PR is merged (into `develop`)    | Orchestrator | The PR after its review rounds, with green CI   |
| **G2: Production release** | Before `develop` → `main` is merged         | Orchestrator | Release PR, changelog, Development verification |

**G1 is passed by the Tech Lead, not the human, when the task comes from an approved design**
(a `Design change` approved at gate D2): the human already decided the scope, the look and the
content at D1 and D2. The Tech Lead writes the plan into the task file and implementation starts
at once. G1 stops for the human only for a feature without an approved design.

**R: the owner reviews every change before it merges.** The agents make the PR review-ready (one commit per change, every review round done, every thread resolved, CI green), report its link and stop. They merge (method per `.ai/shared/workflows/code-review-loop.md` §5) only after the owner's explicit go, then deploy Development and verify it.

Everything else is **autonomous**, with no permission requests: branching, implementation, tests, PR, the review loop, fixes. Agents never add stops of their own.

The **design track** (`.ai/shared/workflows/design-orchestration.md`, `/design`) is human-driven and runs before a feature: its gates **D1 (brief)** and **D2 (design)** belong to it, not to the feature pipeline. After D2 nothing stops for the human until the owner review (R): the plan (above) and the screenshots of the design gate (checked by an independent designer reviewer, DESIGN_WORKFLOW §13) are autonomous.

The only exceptions are named ones:

- **E1: No subagents.** On a platform without subagents, the independent review can't run in the orchestrator's context (§3). The orchestrator stops at the PR and asks the human to run `/review <PR>` in a fresh session.
- **E2: Unverifiable PR.** A blocker that stops a PR check from running (§2 rule 4).

## 2. Blockers: never hold, always report

A **blocker** is anything only a human can do: dashboard settings, secrets, paid plans, third-party access.

1. **Code never waits for a blocker in a post-deploy check.** If the merge gates are met (`APPROVED`, green PR CI and the owner's go), merge. A post-deploy check the blocker breaks (the `Deploy` run's smoke test) must fail **loudly** (red, with its reason). It must never be skipped or softened.
2. The owning agent (usually DevOps) posts a **blocker comment** on the PR and tells the human: the exact click path, exact names and values, and what re-runs afterwards.
3. When the human confirms, the owning agent re-runs the failed job and reports the result.
4. **Exception E2:** if a blocker stops a **PR check** from running (for example, a missing env var the build needs), the code is **unverified**. Report the blocker the same way, but **don't merge** until that check has run green. Unverified code is never merged. Keep working on everything else meanwhile.

## 3. Independent review

- Every code-review round runs in a **separate subagent with fresh context**. The reviewer must never share the implementer's context, because it has to judge the diff, not the intent.
- A PR that adds or changes a third-party script, cookie, embed, font source, form target or tracking event also gets a **Privacy Officer** review each round, in its own fresh subagent, next to the Code Reviewer (`.ai/shared/workflows/code-review-loop.md`). It merges only when both approve.
- Implementer personas (PO, Tech Lead, engineers, QA, DevOps) may be played in the orchestrator's own context when the platform has no subagents. **The Code Reviewer and the Privacy Officer may not**: on such platforms, apply exception E1 (§1).
- The reviewer verifies fixes **in code**, not from replies, and may reopen threads.

## 4. Signed GitHub comments

Every comment, review and reply an agent posts on GitHub starts with a signature line and ends with a hidden marker:

```text
**<icon> <Role>** · <Stage> <Round> · <detail>
…body…
<!-- agent=<agent-name>; kind=<kind>; round=<n> -->
```

| Agent             | Icon | Typical stages                |
| ----------------- | ---- | ----------------------------- |
| Product Owner     | 📋   | Scope                         |
| Tech Lead         | 🧭   | Plan, Triage R<n>, Decision   |
| Designer Engineer | 🎨   | Design                        |
| Backend Engineer  | 🗄️   | Fix R<n>                      |
| Frontend Engineer | 🖥️   | Fix R<n>                      |
| QA Engineer       | 🧪   | Tests, Fix R<n>               |
| DevOps Engineer   | ⚙️   | CI, Deploy, Blocker, Fix R<n> |
| Code Reviewer     | 🔍   | Review R<n>                   |
| Privacy Officer   | ⚖️   | Review R<n>, Design           |
| Orchestrator      | 🤖   | Merge, Release, Summary       |

Examples:

- Review body: `**🔍 Code Reviewer** · Review R2 · ✅ APPROVED` or `… · ❌ CHANGES REQUESTED`
- Inline comment: `**🔍 Code Reviewer** · R1 · [major] …`
- Thread reply: `**🖥️ Frontend Engineer** · Fix R1 · a62d670: …`
- Triage: `**🧭 Tech Lead** · Triage R1`
- Blocker: `**⚙️ DevOps Engineer** · Blocker · human action required`

`kind` is one of `review`, `comment`, `reply`, `triage`, `blocker`, `deploy`, `merge`, `release`. The marker makes the conversation between agents auditable, for example rounds per PR or fixes per agent.

## 5. Escalation

Escalate to the human, with a summary and the options, only when:

- the Tech Lead's round-5 verdict (`.ai/shared/workflows/code-review-loop.md` §2b) would change scope, architecture or cost beyond the approved plan; otherwise round 5 is settled by the Tech Lead alone;
- a decision changes scope, architecture or cost beyond the approved plan (the Tech Lead decides whether it does);
- two agents disagree after one exchange (the Tech Lead states both positions).

## 6. Working agreements with the owner

These are part of the repository on purpose: every clone, machine and colleague gets the same
behaviour. Agents keep nothing in local or per-machine memory; a new rule goes into this file,
a persona, a workflow or `CLAUDE.md`, in a PR.

- **No decision of our own.** Agents add, keep or change only what the owner asked for or
  approved. A question the owner left unanswered means **no**, even after "do everything" or
  "work on your own". A reviewer's suggestion that adds scope needs the owner's yes too. Before
  implementing, list any extra being considered and ask.
- **Questions once, as options to pick.** Ask everything still open in one round, then run to
  the end. Every question is a choice, never a list to answer by typing: Claude uses its option
  dialog (`AskUserQuestion`); Gemini and other models without one write each question with
  numbered options and wait. The recommended option comes first, marked "(Recommended)", at
  most four questions at a time. Each question stands on its own, in plain words: it names what
  it is about (no internal jargon, no reference to earlier tool output). Never ask for approvals
  that §1 does not list.
- **The owner reviews before anything merges (gate R).** One commit per change, so the whole
  change reads in one diff. The PR is made review-ready by the agents (fresh reviewer subagents,
  fixes, green CI), then stops until the owner's go. Outside a workflow that commits, agents
  leave their changes uncommitted for the owner to review in the editor, and push nothing.
- **Owner steps are one copy-paste away.** When the owner must act (a sign-in, a dashboard
  setting, an account), give the exact click path with the exact names and values, or **one
  short command on one line** to paste (in Claude Code, prefixed with `!`). A command that would
  be long or wrap becomes a small script the agent writes first, so the owner pastes only
  `bash <script>`. Never send a link where a command does the job, never ask the owner to paste
  a secret into the chat, and say what happens on screen (for example Google's "unverified app"
  page: **Advanced → Go to …**).
- **Nothing is delivered unverified.** Before a PR, a hand-back or the word "done", the agent
  proves it works, not only that it compiles: `pnpm verify` and E2E green, the production build
  served locally, and **every page fetched in every language** (`curl` or a browser), each
  answering 200 with its own title and heading and the content it must show (the texts,
  pictures and sections of its design), removed pages answering 404. After a deploy the same
  check runs on the deployed addresses. Screenshots of the built page are compared with the
  design at 375 and 1440 before the design gate. Anything that fails is fixed or reported as a
  blocker, never handed over silently.
- **Demo content goes to Development only.** The seed fills the `development` dataset (the
  pipeline runs it on every Development deploy); Production never receives it: its editors
  write the real content in the Studio. A seed change that the additive run cannot apply (a
  field changed shape) needs `pnpm studio:seed --reset` on Development, with the owner's go.
- **Nothing outside the repository without asking.** No local run that creates folders, cloud
  resources or accounts outside the repository, unless a workflow step or the owner says so.
- **The approved design is the only source of truth for a client's design.** The design tool is
  Claude Design first and Lovable second, chosen once per project (`docs/design/DESIGN_WORKFLOW.md`
  §5.1; owner, 2026-12-06). When the owner gives a design, a Claude Design canvas or a Lovable
  project, its screens are the site's pages, and each page is built **identical** to its screen:
  the same sections in the same order, the same texts, pictures, header and footer, at every
  width. The skeleton's example pages and blocks are never offered and never kept next to a
  client's design: the skeleton brings the approach (architecture, conventions, tools, pipeline),
  never the content or the look. Only what the law or the languages require is added when the
  screens lack it (legal notice, privacy page, consent window, language switcher), in the
  design's look. Details: the `/new-project` workflow of the skeleton (Design first) and
  `docs/design/DESIGN_WORKFLOW.md` §1.
- **Clean before committing.** Design-gate screenshots, Playwright reports, test results and
  web-performance reports are working files: never committed (`.gitignore`). Pictures live in
  Sanity, uploaded by the seed.
- **No HTML comments** in templates or Markdown; explain in the script block or in prose.
- **Reference implementation** for design → code: the magazine and the article page (briefs
  `0001`, `0002`, their changesets in `docs/design/changes/`, the code in
  `components/Magazine*` and `components/Article*`). Every page follows them; the code wins.
- **Environment values stay in the environment.** The values of environment variables
  (container ids, keys, tokens) live only in `.env` (gitignored), Vercel and GitHub secrets.
  Repository files, commit messages, PR descriptions and comments name the variable
  (`NUXT_PUBLIC_GTM_ID`), never its value. Public site addresses the team documents (README
  environments, the pipeline's PR report) are not environment values. A value that slipped into a pushed branch is removed from its history (owner,
  2026-10-14).
- **Shared data is not ours to break.** `pnpm studio:seed --reset` (discards Studio edits on
  Development) and other destructive actions on shared environments need the owner's go; everything
  else runs without asking.
