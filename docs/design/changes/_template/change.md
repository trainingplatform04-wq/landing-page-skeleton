---
id: NNNN-page-what
page: home
brief: NNNN # docs/design/briefs/NNNN-page.md
parent: null # previous changeset of this page, or null for its first version
sections: [hero] # only the sections that are new or changed
source:
  tool: claude-design # claude-design or lovable (docs/design/design-system.md, Tool)
  project: '' # the canvas's slug, or the Lovable project id (docs/design/design-system.md)
  from: '' # previous approved version: canvas version id or commit (empty for a first version)
  to: '' # approved version: canvas version id or commit
status: approved # approved → implemented (set by the merge) → superseded (by a later change)
---

# <Page>: <what>

## Approval

- Approved by, role:
- Date and channel:
- Preview at approval:

## Scope

The sections listed above, 375 / 768 / 1440, compared in English (the prototype's only language); the other locales are checked by E2E. Unchanged sections are not part of this change.

## Tokens

None, or the list of changes for `app.config.ts` / `assets/css/main.css`.

## Acceptance

- `pnpm design:verify <change>` passes for every listed section and width (DESIGN_WORKFLOW §13).
- Every state in the section specs is covered.
- axe: no serious or critical issue.
- The demo content on Development equals the design content (seed).

## Deviations

Every accepted difference from the design, with its reason.

## Files

- `sections/<name>.md`: behaviour spec per section
- `source/`: Claude Design only, the approved files unchanged (`canvas.json`, the page artboard, the new or changed section artboards): the record the next approval is compared with (DESIGN_WORKFLOW §10.1); the frontend never reads it
- `sections/<name>.diff`: the diff of that section between `from` and `to` (evidence for the designer and the reviewer; the frontend never reads it)
- `verify.json`: what the design gate compares
- `content/<name>.json`: the section's content, English from the prototype plus every other locale (seed)
- `baseline/`: our screenshots for the design gate, local only (gitignored)
