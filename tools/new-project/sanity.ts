/**
 * Sanity through its CLI (run from the skeleton's `studio/`, where it is installed): the project in
 * the client's own organization (D15), the two public datasets, CORS (DEPLOYMENT.md §2.3), the
 * development seed token (§6.2) and the editors' invitations (D24). Organizations are read from the
 * Management API with the CLI's own login.
 */
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

import type { CorsOrigin } from './plan.ts'
import { run, step } from './shell.ts'

const MANAGEMENT_API = 'https://api.sanity.io/v2021-06-07'

export interface SanityContext {
  /** The skeleton's `studio/` folder: the CLI lives there. */
  cwd: string
}

function sanity(context: SanityContext, args: string[], allowFailure = false) {
  return run('pnpm', ['exec', 'sanity', ...args], { cwd: context.cwd, allowFailure })
}

/** The CLI keeps its login in `~/.config/sanity/config.json` (`sanity debug` names the file). */
function cliToken(): string | undefined {
  try {
    const config: unknown = JSON.parse(
      readFileSync(join(homedir(), '.config/sanity/config.json'), 'utf8'),
    )
    if (typeof config !== 'object' || config === null || !('authToken' in config)) return undefined
    return typeof config.authToken === 'string' ? config.authToken : undefined
  } catch {
    return undefined
  }
}

export function signedIn(): boolean {
  return cliToken() !== undefined
}

/** The account the CLI is signed in with (the owner confirms it in Step 0), or undefined. */
export async function signedInUser(): Promise<{ name: string; email: string } | undefined> {
  const token = cliToken()
  if (!token) return undefined
  try {
    const response = await fetch(`${MANAGEMENT_API}/users/me`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    if (!response.ok) return undefined
    const { name, email } = (await response.json()) as { name?: string; email?: string }
    return email ? { name: name ?? '', email } : undefined
  } catch {
    // Offline: the report shows null and the guard stops, rather than losing the whole report.
    return undefined
  }
}

export async function organizations(): Promise<
  { id: string; name: string; slug: string | null }[]
> {
  const token = cliToken()
  if (!token) return []
  const response = await fetch(`${MANAGEMENT_API}/organizations`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!response.ok) throw new Error(`Sanity organizations: HTTP ${response.status}`)
  const list = (await response.json()) as { id: string; name: string; slug: string | null }[]
  return list.map(({ id, name, slug }) => ({ id, name, slug }))
}

export function createProject(context: SanityContext, name: string, organization: string): string {
  const result = sanity(context, [
    'projects',
    'create',
    name,
    '--organization',
    organization,
    '--dataset',
    'production',
    '--dataset-visibility',
    'public',
    '--json',
  ])
  const created = JSON.parse(result.stdout) as { projectId?: string; id?: string }
  const projectId = created.projectId ?? created.id
  if (!projectId) throw new Error('Sanity did not return the new project id')
  step('Sanity project', 'done', `${name} (datasets: production, public)`)
  return projectId
}

function lines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
}

export function ensureDevelopmentDataset(context: SanityContext, projectId: string): void {
  const existing = lines(sanity(context, ['datasets', 'list', '-p', projectId]).stdout)
  if (existing.includes('development')) return step('Sanity dataset development', 'skipped')
  sanity(context, ['datasets', 'create', 'development', '--visibility', 'public', '-p', projectId])
  step('Sanity dataset development', 'done', 'public')
}

export function ensureCors(context: SanityContext, projectId: string, origins: CorsOrigin[]): void {
  const listed = sanity(context, ['cors', 'list', '-p', projectId]).stdout
  const missing = origins.filter(({ origin }) => !listed.includes(origin))
  for (const { origin, credentials } of missing) {
    sanity(context, [
      'cors',
      'add',
      origin,
      credentials ? '--credentials' : '--no-credentials',
      '--yes',
      '-p',
      projectId,
    ])
  }
  step('Sanity CORS', missing.length ? 'done' : 'skipped', `${missing.length} origins added`)
}

/** The Editor token of the development seed (DEPLOYMENT.md §6.2): returned, never printed. */
export function createSeedToken(context: SanityContext, projectId: string): string {
  const result = sanity(context, [
    'tokens',
    'create',
    'github-seed-development',
    '--role',
    'editor',
    '--yes',
    '--json',
    '-p',
    projectId,
  ])
  const created = JSON.parse(result.stdout) as { key?: string; token?: string }
  const token = created.key ?? created.token
  if (!token) throw new Error('Sanity did not return the seed token')
  step('Sanity seed token', 'done', 'github-seed-development (Editor)')
  return token
}

/** Only the throwaway test project is ever deleted (`cleanup`, D32). */
export async function deleteProject(projectId: string): Promise<void> {
  const token = cliToken()
  if (!token) throw new Error('Sanity CLI is not signed in')
  const response = await fetch(`${MANAGEMENT_API}/projects/${projectId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!response.ok && response.status !== 404) {
    throw new Error(`Sanity project delete: HTTP ${response.status}`)
  }
  step('Sanity project', 'done', `${projectId} deleted`)
}

/** An address already invited or a member makes the CLI fail: reported, not fatal. */
export function inviteEditors(context: SanityContext, projectId: string, emails: string[]): void {
  for (const email of emails) {
    const result = sanity(
      context,
      ['users', 'invite', email, '--role', 'editor', '-p', projectId],
      true,
    )
    step('Sanity editor invitation', result.ok ? 'done' : 'skipped', result.ok ? '' : 'see Sanity')
  }
}
