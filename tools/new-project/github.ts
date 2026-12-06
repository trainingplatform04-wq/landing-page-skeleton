/**
 * GitHub through `gh`: the private repository (D2), Actions off while the branches are pushed
 * (no production deploy, D26), the default branch, secrets (with the Dependabot copy) and the
 * variables of docs/deployment/DEPLOYMENT.md Part 6.
 */
import { run, step } from './shell.ts'

export function repositoryExists(repository: string): boolean {
  return run('gh', ['repo', 'view', repository, '--json', 'name'], { allowFailure: true }).ok
}

export function createRepository(repository: string, description: string): void {
  if (repositoryExists(repository)) return step('GitHub repository', 'skipped', repository)
  run('gh', ['repo', 'create', repository, '--private', '--description', description])
  step('GitHub repository', 'done', `${repository} (private)`)
}

export function setActions(repository: string, enabled: boolean): void {
  run('gh', [
    'api',
    '-X',
    'PUT',
    `repos/${repository}/actions/permissions`,
    '-F',
    `enabled=${enabled}`,
  ])
  if (enabled) {
    // Each workflow declares its own minimal `permissions:` (DEPLOYMENT.md §6.1).
    run('gh', [
      'api',
      '-X',
      'PUT',
      `repos/${repository}/actions/permissions/workflow`,
      '-f',
      'default_workflow_permissions=read',
    ])
  }
  step('GitHub Actions', 'done', enabled ? 'on' : 'off')
}

export function setDefaultBranch(repository: string, branch: string): void {
  run('gh', ['api', '-X', 'PATCH', `repos/${repository}`, '-f', `default_branch=${branch}`])
  step('Default branch', 'done', branch)
}

export function secretNames(repository: string, app: 'actions' | 'dependabot'): string[] {
  const result = run('gh', ['secret', 'list', '--repo', repository, '--app', app, '--json', 'name'])
  return (JSON.parse(result.stdout) as { name: string }[]).map(({ name }) => name)
}

/** The value goes through stdin only. */
export function setSecret(
  repository: string,
  name: string,
  value: string,
  apps: ('actions' | 'dependabot')[] = ['actions'],
): void {
  for (const app of apps) {
    run('gh', ['secret', 'set', name, '--repo', repository, '--app', app], { input: value })
  }
  step(`Secret ${name}`, 'done', apps.join(' + '))
}

export function setVariables(repository: string, variables: Record<string, string>): void {
  for (const [name, value] of Object.entries(variables)) {
    run('gh', ['variable', 'set', name, '--repo', repository, '--body', value])
  }
  step('GitHub variables', 'done', Object.keys(variables).join(', '))
}

/**
 * The signed-in account's emails: every verified one when the token may read them
 * (`user:email`), else the public one; none when neither is readable.
 */
export function accountEmails(): string[] {
  const all = run('gh', ['api', 'user/emails', '--jq', '.[].email'], { allowFailure: true })
  const listed = all.ok
    ? all.stdout
    : run('gh', ['api', 'user', '--jq', '.email // empty'], { allowFailure: true }).stdout
  return listed
    .split(/\s+/)
    .map((email) => email.trim())
    .filter(Boolean)
}

export function authenticatedLogin(): string | undefined {
  const result = run('gh', ['api', 'user', '--jq', '.login'], { allowFailure: true })
  return result.ok ? result.stdout.trim() : undefined
}
