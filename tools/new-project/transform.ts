/**
 * The mechanical part of the `feat: setup` commit (task new-project-bootstrap §3): names, time zone,
 * currency, the locale list, and the skeleton-only files and sentences a client repository leaves
 * out (D4, D7). Translations, legal texts, removed examples and the design's theme need judgement:
 * the agent does them (`.ai/shared/workflows/new-project.md`). Pure text functions, unit-tested.
 */
import type { Locale } from './answers.ts'

/** A value inside a single-quoted TypeScript string. */
const quoted = (value: string) => value.replaceAll('\\', '\\\\').replaceAll("'", "\\'")

function replaceOnce(text: string, pattern: RegExp, replacement: string, what: string): string {
  if (!pattern.test(text)) throw new Error(`Skeleton changed: ${what} not found`)
  return text.replace(pattern, replacement)
}

export function setPackageName(packageJson: string, slug: string): string {
  return replaceOnce(packageJson, /^(\s*"name":\s*)"[^"]*"/m, `$1"${slug}"`, 'package.json name')
}

/** `pnpm new-project` goes with the tool it runs (D7). */
export function removeNewProjectScript(packageJson: string): string {
  return replaceOnce(
    packageJson,
    /^\s*"new-project": "[^"]*",\n/m,
    '',
    'package.json new-project script',
  )
}

export function setSiteName(nuxtConfig: string, siteName: string): string {
  return replaceOnce(
    nuxtConfig,
    /(site:\s*\{\s*name:\s*)'(?:[^'\\]|\\.)*'/,
    `$1'${quoted(siteName)}'`,
    'nuxt.config.ts site.name',
  )
}

export function setStudioTitle(sanityConfig: string, title: string): string {
  return replaceOnce(
    sanityConfig,
    /^(\s*title:\s*)'(?:[^'\\]|\\.)*'/m,
    `$1'${quoted(title)}'`,
    'studio/sanity.config.ts title',
  )
}

export function setTimeZone(dateConstants: string, timeZone: string): string {
  return replaceOnce(
    dateConstants,
    /(BUSINESS_TIME_ZONE = )'[^']*'/,
    `$1'${quoted(timeZone)}'`,
    'BUSINESS_TIME_ZONE',
  )
}

export function setCurrency(priceConstants: string, currency: string): string {
  return replaceOnce(
    priceConstants,
    /(BUSINESS_CURRENCY = )'[^']*'/,
    `$1'${quoted(currency)}'`,
    'BUSINESS_CURRENCY',
  )
}

/** `LOCALES` and `DEFAULT_LOCALE` (the first locale) in `constants/i18n.constants.ts`. */
export function setLocales(i18nConstants: string, locales: Locale[]): string {
  const [defaultLocale] = locales
  if (!defaultLocale) throw new Error('At least one locale is needed')
  const entries = locales
    .map(
      ({ code, language, name }) =>
        `  { code: '${code}', language: '${language}', name: '${quoted(name)}' },`,
    )
    .join('\n')
  const withList = replaceOnce(
    i18nConstants,
    /export const LOCALES = \[[\s\S]*?\] as const/,
    `export const LOCALES = [\n${entries}\n] as const`,
    'LOCALES',
  )
  return replaceOnce(
    withList,
    /(DEFAULT_LOCALE: LocaleCode = )'[^']*'/,
    `$1'${defaultLocale.code}'`,
    'DEFAULT_LOCALE',
  )
}

/**
 * Left out of a client repository: `/new-project` itself (D7) and the skeleton's own history
 * (D4). Templates (`_template`, `template.md`, `pages/README.md`) stay. All of it remains readable
 * on the client's `skeleton` branch.
 */
export const SKELETON_ONLY_PATHS = [
  'tools/new-project',
  '.ai/shared/workflows/new-project.md',
  '.claude/commands/new-project.md',
  '.agents/skills/new-project',
  'docs/NEW_PROJECT.md',
  'docs/legal/audit-2026-10.md',
]

/** History folders: everything inside goes except the listed templates. */
export const HISTORY_FOLDERS: Record<string, string[]> = {
  'docs/design/briefs': ['_template.md'],
  'docs/design/changes': ['_template'],
  'docs/design/pages': ['README.md'],
  'docs/tasks': ['template.md'],
}

export interface TextRewrite {
  path: string
  from: string
  to: string
}

/** Sentences of the skeleton that would point a client repository at what it left out. */
export const CLIENT_REWRITES: TextRewrite[] = [
  {
    path: 'CLAUDE.md',
    from: 'A **Nuxt 4 + Sanity skeleton** for multi-language landing pages, delivered by **autonomous AI orchestration**. Start a client project from it with `/new-project` ([`docs/NEW_PROJECT.md`](docs/NEW_PROJECT.md)); what is core and what is an example: [`docs/SKELETON.md`](docs/SKELETON.md).',
    to: 'A client project built from the **Nuxt 4 + Sanity skeleton** for multi-language landing pages, delivered by **autonomous AI orchestration**. The skeleton itself is the `skeleton` branch (refreshed by `/skeleton-sync`); what is core and what is an example: [`docs/SKELETON.md`](docs/SKELETON.md).',
  },
  {
    path: 'CLAUDE.md',
    from: '`/new-project <client>` (skeleton only), ',
    to: '',
  },
  {
    path: 'README.md',
    from: '- **Start a project**: [`docs/NEW_PROJECT.md`](docs/NEW_PROJECT.md) (or `/new-project` with Claude Code).\n',
    to: '',
  },
  {
    path: '.claude/commands/agents.md',
    from: '`/new-project <client>` (a client project from the skeleton, skeleton only), ',
    to: '',
  },
  {
    path: 'docs/SKELETON.md',
    from: ' Starting a project: [`NEW_PROJECT.md`](NEW_PROJECT.md).',
    to: ' This project started from the skeleton: its code is the `skeleton` branch.',
  },
  {
    path: 'docs/legal/go-live-checklist.md',
    from: 'since the audit (`docs/legal/`)',
    to: "since the skeleton's audit (`docs/legal/` on the `skeleton` branch)",
  },
  {
    path: '.ai/shared/agents/privacy-officer.md',
    from: 'and the latest audit in `docs/legal/`.',
    to: "and the skeleton's audit (`docs/legal/` on the `skeleton` branch).",
  },
  {
    path: 'docs/contact/EMAILJS.md',
    from: 'The project accepts this risk (`docs/tasks/contact-auto-reply.md`, Risks)',
    to: 'The skeleton accepts this risk (its task `contact-auto-reply`, Risks, on the `skeleton` branch)',
  },
  {
    path: '.ai/shared/workflows/operating-model.md',
    from: '(briefs\n  `0001`, `0002`, their changesets in `docs/design/changes/`, the code in',
    to: '(briefs\n  `0001`, `0002` and their changesets on the `skeleton` branch, the code in',
  },
]

export function applyRewrite(text: string, rewrite: TextRewrite): string {
  if (!text.includes(rewrite.from)) {
    throw new Error(`Skeleton changed: "${rewrite.from.slice(0, 60)}…" not in ${rewrite.path}`)
  }
  return text.replace(rewrite.from, rewrite.to)
}

/**
 * The registry of `docs/design/design-system.md` before the client's design is bound (D29): no
 * tool chosen, no canvas, no Lovable project (DESIGN_WORKFLOW §5.1).
 */
export function unboundDesignRegistry(registry: string): string {
  return replaceOnce(
    registry,
    /## Design tool\n[\s\S]*?(?=\nChanging the tool)/,
    [
      '## Design tool',
      '',
      '| Item | Value                                                                            |',
      '| ---- | -------------------------------------------------------------------------------- |',
      '| Tool | not chosen yet: `/new-project` or the first `/design` asks (Claude Design first) |',
      '',
      '## Claude Design',
      '',
      '| Item           | Value                                                                 |',
      '| -------------- | --------------------------------------------------------------------- |',
      '| Canvas         | none yet: `/new-project` binds one, or the first `/design` creates it |',
      '| Style kit      | none yet                                                              |',
      '| Style kit from | none yet                                                              |',
      '',
      '## Lovable',
      '',
      '| Item    | Value                                                                   |',
      '| ------- | ----------------------------------------------------------------------- |',
      '| Project | none yet: `/new-project` imports one, or the first `/design` creates it |',
      '',
    ].join('\n'),
    'design-system.md Design tool, Claude Design and Lovable tables',
  )
}
