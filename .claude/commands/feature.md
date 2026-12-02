---
description: Delivers a feature end-to-end (scope → plan gate → implement → PR → independent review → merge → Development).
---

# /feature

**Feature request:** $ARGUMENTS

1. Read `.ai/shared/workflows/operating-model.md`, then `.ai/shared/workflows/feature-orchestration.md`, and follow it step by step as the Orchestrator.
2. Read the persona in `.ai/shared/agents/<name>.md` before acting as, or delegating to, each specialist.
3. **Subagents:** implementer personas may run in your own context. **Every code-review round must run in a fresh subagent** (Agent tool, a general-purpose agent briefed with `.ai/shared/agents/code-reviewer.md`), never in your context; a PR that touches scripts, cookies, embeds, fonts, form targets or tracking also gets a fresh Privacy Officer subagent (`.ai/shared/agents/privacy-officer.md`) each round.
4. Stop only at Gate G1 (plan), the owner review of the PR (gate R: never merge without the owner's go) and Gate G2 (production). Blockers are never held: follow operating-model §2.
5. Sign every GitHub comment per operating-model §4.
