---
status: 'To Do' # An example of a task file, not planned work. To Do | In Progress | Review | Done
assignee: 'Product Owner'
lastUpdated: '2026-10-06'
---

# FAQ on the offer page

## 🔗 Resources

- **Design change**: none (reuse `FaqList`)
- **Related Issues**: none

## 👤 User Story

**As an** editor,
**I want** to pick a few FAQ items for each offer,
**So that** visitors find the answers next to the offer they read.

## ✅ Acceptance Criteria

- **Given** an offer with FAQ items picked in the Studio,
- **When** a visitor opens the offer page,
- **Then** the questions are listed under the description, in the offer's language only.
- **Given** an offer without FAQ items,
- **When** a visitor opens it,
- **Then** no FAQ section is shown.

## 🤖 AI Execution Workflow (Claude / Antigravity)

_AI agents run `.ai/shared/workflows/feature-orchestration.md` from Step 2, under `.ai/shared/workflows/operating-model.md`. They stop only at Gate G1 (plan), the owner review of the PR (R) and Gate G2 (production):_

1. **Plan → 🚦 Gate G1**: the Tech Lead plan, approved by a human before any code.
2. **Branch**: `feat/[feature-name]` from `develop`.
3. **Implement**: follow `docs/conventions/ARCHITECTURE.md` and `CODING_STANDARDS.md`. After schema/query changes run `pnpm typegen` and update the demo content (`studio/seed/`).
4. **Local gates**: `docs/conventions/CODING_STANDARDS.md` §7 (`pnpm verify` + E2E). Fix everything.
5. **Commit & PR**: Conventional Commits, push, `gh pr create --base develop`, set `status: 'Review'` above.
6. **Code Review Loop**: `.ai/shared/workflows/code-review-loop.md`. Fresh reviewer subagent, signed inline GitHub review → Tech Lead triage → fixes → re-review until `APPROVED` (all comments resolved, max 5 rounds; in round 5 the Tech Lead decides and plans the fixes).
7. **Owner review, merge & deploy**: green CI → the owner's go (gate R) → squash-merge → verify the Development deploy → set `status: 'Done'`.

## 📋 Definition of Done

- [ ] Acceptance criteria met on Development.
- [ ] Code review `APPROVED`, every thread resolved.
- [ ] No `any`, no `console.*`, no `fetch`/`$fetch`, no `server/api/` routes.
- [ ] Data access only in composables. CMS types regenerated (`types/sanity.types.ts`).
- [ ] All UI text translated in every locale.
- [ ] Co-located unit/component tests (`*.spec.ts`) and E2E updated in `tests/e2e/`.
