/**
 * The client folder next to the skeleton (D1): a clone of the skeleton's `develop` kept as the
 * `skeleton` branch with its history, and a new `develop` without history (D3) holding the
 * transformed files. Nothing leaves the machine here; `commit` records `feat: setup` once the
 * agent's part and the local gates are done.
 */
import { copyFileSync, existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import type { Answers } from './answers.ts'
import { run, step } from './shell.ts'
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
} from './transform.ts'

function edit(root: string, path: string, change: (text: string) => string): void {
  const file = join(root, path)
  writeFileSync(file, change(readFileSync(file, 'utf8')))
}

/** `skeletonBranch` is `develop` (D3); the throwaway test of an unmerged change passes its branch. */
export function scaffold(answers: Answers, target: string, skeletonBranch = 'develop'): void {
  if (existsSync(target)) throw new Error(`${target} already exists: nothing was changed`)

  run('git', [
    'clone',
    '--branch',
    skeletonBranch,
    `https://github.com/${answers.skeletonRepository}.git`,
    target,
  ])
  run('git', ['remote', 'rename', 'origin', 'skeleton'], { cwd: target })
  run('git', ['branch', '-m', skeletonBranch, 'skeleton'], { cwd: target })
  run('git', ['checkout', '--orphan', 'develop'], { cwd: target })
  step('Local repository', 'done', `${target}: branch skeleton (history) + develop (no history)`)

  for (const path of SKELETON_ONLY_PATHS)
    rmSync(join(target, path), { recursive: true, force: true })
  for (const [folder, templates] of Object.entries(HISTORY_FOLDERS)) {
    for (const entry of readdirSync(join(target, folder))) {
      if (!templates.includes(entry)) rmSync(join(target, folder, entry), { recursive: true })
    }
  }
  for (const rewrite of CLIENT_REWRITES)
    edit(target, rewrite.path, (text) => applyRewrite(text, rewrite))
  edit(target, 'docs/design/design-system.md', unboundDesignRegistry)
  step('Skeleton-only files', 'done', 'left out (still on the skeleton branch)')

  edit(target, 'package.json', (text) => removeNewProjectScript(setPackageName(text, answers.slug)))
  edit(target, 'nuxt.config.ts', (text) => setSiteName(text, answers.siteName))
  edit(target, 'studio/sanity.config.ts', (text) => setStudioTitle(text, answers.siteName))
  edit(target, 'constants/date.constants.ts', (text) => setTimeZone(text, answers.timeZone))
  edit(target, 'constants/price.constants.ts', (text) => setCurrency(text, answers.currency))
  edit(target, 'constants/i18n.constants.ts', (text) => setLocales(text, answers.locales))
  // Nuxt needs a UI-text file per locale before it starts: a new locale starts as the English
  // text, which the agent translates next (new-project workflow, Step 3); dropped ones go.
  const localesFolder = join(target, 'i18n/locales')
  const codes = answers.locales.map(({ code }) => code)
  for (const code of codes) {
    const file = join(localesFolder, `${code}.json`)
    if (!existsSync(file)) copyFileSync(join(localesFolder, 'en.json'), file)
  }
  for (const file of readdirSync(localesFolder)) {
    if (!codes.includes(file.replace(/\.json$/, ''))) rmSync(join(localesFolder, file))
  }
  step(
    'Names, time zone, currency, languages',
    'done',
    `${answers.siteName}, ${answers.timeZone}, ${answers.currency}, ${answers.locales.map(({ code }) => code).join('+')}`,
  )

  copyFileSync(join(target, '.env.example'), join(target, '.env'))
  copyFileSync(join(target, 'studio/.env.example'), join(target, 'studio/.env'))
  run('pnpm', ['install'], { cwd: target })
  step('Dependencies', 'done', 'pnpm install')
}

/** `feat: setup` on `develop`, and `main` at the same commit (D3). */
export function commitSetup(target: string, trailers: string[]): void {
  const branch = run('git', ['branch', '--show-current'], { cwd: target }).stdout.trim()
  if (branch !== 'develop') throw new Error(`${target} is on ${branch}, not develop`)
  const head = run('git', ['rev-parse', '--verify', 'HEAD'], { cwd: target, allowFailure: true })
  if (head.ok) return step('Commit feat: setup', 'skipped', 'develop already has it')
  run('git', ['add', '-A'], { cwd: target })
  run('git', ['commit', '-F', '-'], {
    cwd: target,
    input: ['feat: setup', '', ...trailers].join('\n'),
  })
  run('git', ['branch', 'main'], { cwd: target })
  step('Commit feat: setup', 'done', 'develop and main')
}
