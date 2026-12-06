# Gemini

This repository's AI instructions are shared by every model. Read and follow [`CLAUDE.md`](CLAUDE.md)
(the project guide, despite its name) and
[`.ai/shared/workflows/operating-model.md`](.ai/shared/workflows/operating-model.md), which
overrides anything conflicting, its §6 (working with the owner) included.

The commands (`/new-project`, `/design`, `/feature`, `/review`, `/release`, `/skeleton-sync`) are
the workflows in `.ai/shared/workflows/`; the personas are in `.ai/shared/agents/`. In Antigravity
they are also skills and agents under `.agents/`.

The design track uses Lovable here: Claude Design, the first option, needs Claude's own
`claude-artifacts` MCP server (`.ai/shared/workflows/design-orchestration.md`, The tool). A design
approved in Claude Design is still built from its changeset.

Where Claude uses its option dialog, ask each question as numbered options with the recommended
one first, and wait for the answer.
