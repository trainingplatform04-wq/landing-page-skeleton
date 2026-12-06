/**
 * Vercel through `vercel api` (the REST API with the CLI's own login: no token in this script):
 * the two projects of DEPLOYMENT.md Parts 3–4, their settings and env rows, and the deploy token
 * GitHub Actions use (Part 5).
 */
import type { VercelEnvRow } from './plan.ts'
import { missingRows } from './plan.ts'
import { run, step } from './shell.ts'

export interface VercelProject {
  id: string
  name: string
  accountId: string
}

function api<T>(endpoint: string, method = 'GET', body?: unknown): T {
  const args = ['api', endpoint, '-X', method, '--raw']
  if (body !== undefined) args.push('--input', '-')
  const result = run('vercel', args, {
    input: body === undefined ? undefined : JSON.stringify(body),
  })
  return (result.stdout.trim() ? JSON.parse(result.stdout) : {}) as T
}

export function findProject(name: string): VercelProject | undefined {
  const result = run('vercel', ['api', `/v9/projects/${name}`, '--raw'], { allowFailure: true })
  return result.ok ? (JSON.parse(result.stdout) as VercelProject) : undefined
}

export interface ProjectSettings {
  name: string
  repository: string
  framework: string | null
  rootDirectory: string | null
}

/**
 * Creates the project linked to the repository (Git auto-deploys stay off through `vercel.json`),
 * then: Node 24, Deployment Protection off (DEPLOYMENT.md §3.4), the Studio's root directory with
 * the files outside it (§4.3).
 */
export function ensureProject(settings: ProjectSettings): VercelProject {
  const existing = findProject(settings.name)
  const project =
    existing ??
    api<VercelProject>('/v11/projects', 'POST', {
      name: settings.name,
      framework: settings.framework,
      gitRepository: { type: 'github', repo: settings.repository },
    })
  api(`/v9/projects/${project.id}`, 'PATCH', {
    nodeVersion: '24.x',
    ssoProtection: null,
    rootDirectory: settings.rootDirectory,
    ...(settings.rootDirectory && { sourceFilesOutsideRootDirectory: true }),
  })
  step(`Vercel project ${settings.name}`, existing ? 'skipped' : 'done', 'protection off, Node 24')
  return project
}

/** The production address Vercel gave the project (a suffix when the name was taken). */
export function productionUrl(project: VercelProject): string {
  const { domains } = api<{ domains: { name: string }[] }>(`/v9/projects/${project.id}/domains`)
  const domain = domains.find(({ name }) => name.endsWith('.vercel.app')) ?? domains[0]
  if (!domain) throw new Error(`Vercel project ${project.name} has no domain yet`)
  return `https://${domain.name}`
}

export function ensureEnvRows(project: VercelProject, rows: VercelEnvRow[]): void {
  const { envs } = api<{ envs: { key: string; target?: string[]; gitBranch?: string }[] }>(
    `/v9/projects/${project.id}/env`,
  )
  const missing = missingRows(rows, envs)
  // One row per call: `vercel api --input` refuses an array body ("Invalid JSON").
  for (const row of missing) api(`/v10/projects/${project.id}/env`, 'POST', row)
  step(`Vercel env ${project.name}`, missing.length ? 'done' : 'skipped', `${missing.length} rows`)
}

/** A token for GitHub Actions, valid one year (DEPLOYMENT.md §5.1, rotation §12.5). */
export function createDeployToken(name: string): string {
  const expiresAt = Date.now() + 365 * 24 * 60 * 60 * 1000
  const { bearerToken } = api<{ bearerToken: string }>('/v3/user/tokens', 'POST', {
    name,
    expiresAt,
  })
  step('Vercel deploy token', 'done', `${name}, expires in a year`)
  return bearerToken
}

export function deleteDeployToken(name: string): void {
  const { tokens } = api<{ tokens: { id: string; name: string }[] }>('/v6/user/tokens')
  for (const token of tokens.filter((candidate) => candidate.name === name)) {
    run('vercel', [
      'api',
      `/v3/user/tokens/${token.id}`,
      '-X',
      'DELETE',
      '--dangerously-skip-permissions',
    ])
    step('Vercel deploy token', 'done', `${name} deleted`)
  }
}

/** The signed-in user's email (`/v2/user`), never the client's (D24). */
export function signedInEmail(): string | undefined {
  const result = run('vercel', ['api', '/v2/user', '--raw'], { allowFailure: true })
  if (!result.ok) return undefined
  try {
    return (JSON.parse(result.stdout) as { user?: { email?: string } }).user?.email || undefined
  } catch {
    return undefined
  }
}

/** `vercel whoami` answers the user name when signed in (and "Logged out." otherwise). */
export function signedInUser(): string | undefined {
  const result = run('vercel', ['whoami'], { allowFailure: true })
  if (!result.ok || /logged out/i.test(`${result.stdout}${result.stderr}`)) return undefined
  return result.stdout.trim().split(/\r?\n/).pop()?.trim() || undefined
}

export function deleteProject(name: string): void {
  const project = findProject(name)
  if (!project) return
  run('vercel', [
    'api',
    `/v9/projects/${project.id}`,
    '-X',
    'DELETE',
    '--dangerously-skip-permissions',
  ])
  step(`Vercel project ${name}`, 'done', 'deleted')
}
