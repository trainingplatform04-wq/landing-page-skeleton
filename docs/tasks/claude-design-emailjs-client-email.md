---
status: 'Review' # To Do | In Progress | Review | Done
assignee: 'Product Owner'
lastUpdated: '2026-12-06'
---

# Claude Design first, no EmailJS domain list, the client's email never the owner's

## 🔗 Resources

- **Design change**: none
- **Related**: ADR 0007 (new), ADR 0005, `docs/design/DESIGN_WORKFLOW.md`,
  `docs/contact/EMAILJS.md`, `.ai/shared/workflows/new-project.md`, `docs/tasks/new-project-bootstrap.md` (D24)
- **Why**: Claude Design now lives in Claude and lets the agents draw the design at no cost; the
  EmailJS domain list is a step the owner no longer wants; a `/new-project` run offered the
  owner's own signed-in email as the recommended client email.

## 👤 User Story

**As** the agency owner,
**I want** the design track to use Claude Design first and Lovable second, the EmailJS setup
without its domain list, and the client's email always another address than mine,
**So that** designs cost nothing to iterate, the EmailJS setup is shorter, and no client is ever
set up with my own account.

## ✅ Acceptance Criteria

- **Given** `/design` on a project without a recorded tool, **when** Step 0 runs, **then** it
  asks once, Claude Design first (recommended) and Lovable second, and records the answer in
  `docs/design/design-system.md`; Gemini and Codex use Lovable.
- **Given** a brief approved at D1 on a Claude Design project, **then** the agents draw it in the
  project's canvas with its style kit, at no credit cost, and notify the owner with the link.
- **Given** D2 on a Claude Design project, **then** the canvas version is recorded and the
  approved files are copied into the changeset's `source/`; the next approval of the page is
  compared with that copy.
- **Given** `/new-project`, **then** question 4 offers the client's design as a Claude Design
  canvas first, a Lovable project second, or none, and "Design first" applies to both.
- **Given** `docs/contact/EMAILJS.md`, **then** it has no domain allowlist step (§7, §10); the
  non-browser API and the private key stay off; the risk text says any website can use the ids.
- **Given** `/new-project` question 8, **then** it offers only "I'll type it" and "Not created
  yet: stop", never an email of the owner's accounts.
- **Given** an answers file whose `clientEmail` or an editor is one of the owner's emails
  (confirmed Sanity, gcloud, analytics accounts, or the preflight's `accounts.emails`), **then**
  it is refused; `provision` checks it again against the signed-in accounts before any call.
- **Given** `provision`, **then** Sanity invites `clientEmail` and the other editors as Editors.

## 🧭 Plan (Gate G1, approved by the owner on 2026-12-06)

Owner decisions: the agents draw the canvas; Lovable picked per project; approved canvas files
copied into the repo; Gemini and Codex use Lovable; one style kit per project; the EmailJS
"allowed websites" list removed; client email typed or the run stops; the client's email used for
Sanity and EmailJS only; one PR; the examples 0001–0003 stay Lovable history.

| Owner             | Tasks                                                                                                        |
| ----------------- | ------------------------------------------------------------------------------------------------------------ |
| tech-lead         | this task, ADR 0007, ADR 0005 status, operating model, `CLAUDE.md`, personas and pointers                    |
| designer-engineer | `DESIGN_WORKFLOW.md`, `design-orchestration.md`, the registry, the brief and changeset templates, page index |
| backend-engineer  | `answers.ts` (`clientEmail`, `accounts.emails`, own-email refusal), `accounts.ts`, `cli.ts`, `transform.ts`  |
| devops-engineer   | `EMAILJS.md`, `contact-auto-reply.md` risk, `new-project.md` Steps 0, 1, 5, Design first, `NEW_PROJECT.md`   |
| qa-engineer       | specs (`answers`, `accounts`, `transform`), local gates, drift guard                                         |

## Risks

- A canvas keeps no readable history: covered by the copy in `source/` at each approval.
- Without the domain list, any website can send through the client's EmailJS; the monthly quota
  caps it (owner's decision).
- The own-email check knows only the signed-in accounts' emails; GitHub lists every verified
  email only when its token may read them, else the public one.
- No page of the site changes: no PageSpeed, SEO or hydration impact.

## 📋 Definition of Done

- [ ] Acceptance criteria met.
- [ ] Code review `APPROVED`, every thread resolved.
- [ ] Local gates green (`pnpm verify`, E2E), drift guard green.
- [ ] The owner's go after reviewing the PR (gate R).
