import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, posix } from 'node:path'
import { fileURLToPath } from 'node:url'
import { check, resolveConfig } from 'prettier'
import { describe, expect, it } from 'vitest'

import {
  applyRewrite,
  CLIENT_REWRITES,
  HISTORY_FOLDERS,
  removeNewProjectScript,
  setCurrency,
  setLocales,
  setPackageName,
  setSiteName,
  setStudioTitle,
  setTimeZone,
  SKELETON_ONLY_PATHS,
  unboundDesignRegistry,
} from './transform'

/**
 * The transform runs on the skeleton's real files: these specs apply it to them, so a skeleton
 * change that breaks /new-project fails here, not in a client's first run.
 */
const ROOT = fileURLToPath(new URL('../..', import.meta.url))
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8')

const LOCALES = [
  { code: 'fr', language: 'fr-FR', name: 'Français' },
  { code: 'en', language: 'en-US', name: 'English' },
  { code: 'ar', language: 'ar-MA', name: 'العربية' },
]

describe('names, time zone, currency', () => {
  it('renames the package and keeps the new-project script out', () => {
    const json = JSON.parse(removeNewProjectScript(setPackageName(read('package.json'), 'acme')))
    expect(json.name).toBe('acme')
    expect(json.scripts['new-project']).toBeUndefined()
    expect(json.scripts['skeleton-sync']).toBeDefined()
  })

  it('sets the site name and the Studio title, quotes included', () => {
    expect(setSiteName(read('nuxt.config.ts'), "Chez L'Ami")).toContain(
      "site: {\n    name: 'Chez L\\'Ami',",
    )
    expect(setStudioTitle(read('studio/sanity.config.ts'), 'Acme')).toMatch(/^\s*title: 'Acme',$/m)
  })

  it('sets the time zone and the currency', () => {
    expect(setTimeZone(read('constants/date.constants.ts'), 'Africa/Casablanca')).toContain(
      "BUSINESS_TIME_ZONE = 'Africa/Casablanca'",
    )
    expect(setCurrency(read('constants/price.constants.ts'), 'MAD')).toContain(
      "BUSINESS_CURRENCY = 'MAD'",
    )
  })

  it('fails loudly when the skeleton text moved', () => {
    expect(() => setTimeZone('export const OTHER = 1', 'UTC')).toThrow(/BUSINESS_TIME_ZONE/)
  })
})

describe('locales', () => {
  it.each([
    [[LOCALES[1]!], 'en'],
    [[{ code: 'de', language: 'de-DE', name: 'Deutsch' }, LOCALES[1]!], 'de'],
    [LOCALES, 'fr'],
  ])('writes LOCALES and the default %#', (locales, defaultCode) => {
    const text = setLocales(read('constants/i18n.constants.ts'), locales)
    for (const { code, language } of locales) {
      expect(text).toContain(`{ code: '${code}', language: '${language}'`)
    }
    expect(text).toContain(`DEFAULT_LOCALE: LocaleCode = '${defaultCode}'`)
    expect(text.match(/\{ code: /g)).toHaveLength(locales.length)
  })

  it('needs at least one locale', () => {
    expect(() => setLocales(read('constants/i18n.constants.ts'), [])).toThrow()
  })
})

describe('skeleton-only content', () => {
  it.each(SKELETON_ONLY_PATHS)('%s exists in the skeleton', (path) => {
    expect(existsSync(join(ROOT, path))).toBe(true)
  })

  it.each(Object.entries(HISTORY_FOLDERS))('%s keeps its templates', (folder, templates) => {
    for (const template of templates) expect(existsSync(join(ROOT, folder, template))).toBe(true)
  })

  it.each(CLIENT_REWRITES.map((rewrite) => [rewrite.path, rewrite] as const))(
    'rewrites %s',
    (path, rewrite) => {
      expect(applyRewrite(read(path), rewrite)).not.toContain(rewrite.from)
    },
  )

  it('unbinds the design tool, the canvas and the Lovable project of the design registry', () => {
    const registry = unboundDesignRegistry(read('docs/design/design-system.md'))
    expect(registry).toContain('| Tool | not chosen yet')
    expect(registry).toContain('| Canvas         | none yet')
    expect(registry).toContain('| Project | none yet')
    expect(registry).not.toMatch(/lovable\.dev\/projects/)
    expect(registry).toContain('| Style kit from | none yet')
    expect(registry).toContain('Changing the tool')
    expect(registry).toContain('## Tokens')
  })

  it("keeps the unbound registry formatted, so the client's format check passes", async () => {
    const path = join(ROOT, 'docs/design/design-system.md')
    const registry = unboundDesignRegistry(readFileSync(path, 'utf8'))
    const options = { ...(await resolveConfig(path)), filepath: path }
    expect(await check(registry, options)).toBe(true)
  })

  /** What a client's drift guard would find: a doc kept in the client naming a removed path. */
  it('leaves no kept doc pointing at a removed path', () => {
    const removed = [
      ...SKELETON_ONLY_PATHS,
      ...Object.entries(HISTORY_FOLDERS).flatMap(([folder, templates]) =>
        readdirSync(join(ROOT, folder))
          .filter((entry) => !templates.includes(entry))
          .map((entry) => `${folder}/${entry}`),
      ),
    ]
    const isRemoved = (path: string) =>
      removed.some((gone) => path === gone || path.startsWith(`${gone}/`))
    const walk = (path: string): string[] => {
      if (statSync(join(ROOT, path)).isDirectory()) {
        return readdirSync(join(ROOT, path)).flatMap((entry) => walk(`${path}/${entry}`))
      }
      return path.endsWith('.md') ? [path] : []
    }
    const docs = ['CLAUDE.md', 'README.md', '.ai', '.agents', '.claude', 'docs']
      .flatMap(walk)
      .filter((path) => !isRemoved(path) && !/^docs\/design\/(briefs|changes)\//.test(path))

    const rewritten = (path: string) =>
      CLIENT_REWRITES.filter((rewrite) => rewrite.path === path).reduce(
        (text, rewrite) => applyRewrite(text, rewrite),
        read(path),
      )
    const resolveLink = (doc: string, link: string) =>
      posix.normalize(posix.join(posix.dirname(doc), link))
    const dangling = docs.flatMap((path) =>
      [...rewritten(path).matchAll(/`([^`\s]+)`|\]\(([^)\s]+)\)/g)]
        .map(([, code, link]) =>
          (code ?? (link ? resolveLink(path, link) : '')).replace(/[#:].*$/, ''),
        )
        .filter(isRemoved)
        .map((reference) => `${path} → ${reference}`),
    )
    expect(dangling).toEqual([])
  })
})
