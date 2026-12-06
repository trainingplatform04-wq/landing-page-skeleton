# Design tool and design system

The registry the design track (`/design`) reads first. Agents touch **only** the canvas and style kit, or the Lovable project, recorded below (DESIGN_WORKFLOW §5.4).

## Design tool

| Item | Value                                                                                                                      |
| ---- | -------------------------------------------------------------------------------------------------------------------------- |
| Tool | Lovable: chosen before Claude Design became the first option; the example designs 0001–0003 were made with it (2026-12-06) |

Chosen once per project, Claude Design first (DESIGN_WORKFLOW §5.1). Gemini, Codex and other models without the `claude-artifacts` MCP server use Lovable.

## Claude Design

| Item           | Value    |
| -------------- | -------- |
| Canvas         | none yet |
| Style kit      | none yet |
| Style kit from | none yet |

## Lovable

| Item                   | Value                                                                |
| ---------------------- | -------------------------------------------------------------------- |
| Workspace              | Training's Lovable · `d594d1d442339de3be60`                          |
| Project                | FitFlow Platform · `c69a43a6-c055-4de5-9929-e1aad1913e87`            |
| Editor                 | https://lovable.dev/projects/c69a43a6-c055-4de5-9929-e1aad1913e87    |
| Preview                | https://id-preview--c69a43a6-c055-4de5-9929-e1aad1913e87.lovable.app |
| Bound on               | 2026-10-08 (existing project, created before the conventions)        |
| Plan                   | Free (optimised)                                                     |
| Git sync repository    | not linked yet                                                       |
| Project knowledge from | 2026-10-10: conventions (design only, English only) + FitFlow theme  |
| Conventions applied    | not yet: each page when its first brief is built                     |

Changing the tool, the canvas, the style kit or the project is a change to this file, reviewed like any other.

## Tokens (source of truth: code)

The theme lives in `app.config.ts` (Nuxt UI colors) and `assets/css/main.css` (`@theme`). The Claude Design style kit or the Lovable project knowledge mirrors it (DESIGN_WORKFLOW §6.3) and is regenerated whenever those files change.

## Conventions every design follows

DESIGN_WORKFLOW §6.2: in Claude Design, a **Conventions** note on the canvas; in Lovable, the project knowledge, so prompts never repeat them.
