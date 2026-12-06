---
description: Lists and describes the AI agent team and how to drive it.
---

# /agents

1. Read every persona in `.ai/shared/agents/` and `.ai/shared/workflows/operating-model.md`.
2. Present a table of the agents: icon, name, what they own, and when they run (the ⚖️ Privacy Officer reviews every PR that touches scripts, cookies, embeds, fonts, form targets or tracking, next to the 🔍 Code Reviewer).
3. Explain the commands: `/new-project <client>` (a client project from the skeleton, skeleton only), `/skeleton-sync` (a client project: refresh its `skeleton` branch), `/design [idea]` (design track with Claude Design first, Lovable second, gates D1 brief and D2 design), `/feature <request>` (full pipeline), `/review <PR>` (review loop on any PR) and `/release [hotfix <name>]` (production, Gate G2). A task file in `docs/tasks/` can also be handed over directly.
4. Explain the human gates (G1 plan, R the owner's review of every PR before it merges, G2 production) and that every GitHub comment is signed by its agent.
