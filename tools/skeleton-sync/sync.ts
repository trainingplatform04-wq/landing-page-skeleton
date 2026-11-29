/**
 * `pnpm skeleton-sync`: in a client repository, moves the `skeleton` branch to the skeleton's
 * latest `develop` (a fast-forward, never a rewrite) and prints what changed, for the agent to
 * offer as `/feature` work (`.ai/shared/workflows/skeleton-sync.md`). The client's `develop` and
 * `main` are never touched: they started from one `feat: setup` commit without the skeleton's
 * history, so there is nothing to merge.
 *
 * Run by pnpm: `node tools/skeleton-sync/sync.ts` (Node strips the types).
 */
import { spawnSync } from 'node:child_process'

function git(args: string[], allowFailure = false): { ok: boolean; stdout: string } {
  const result = spawnSync('git', args, { encoding: 'utf8' })
  const ok = result.status === 0
  if (!ok && !allowFailure) {
    process.stderr.write(`✖ git ${args.join(' ')}: ${result.stderr}`)
    process.exit(1)
  }
  return { ok, stdout: result.stdout ?? '' }
}

if (!git(['remote'], true).stdout.split(/\s+/).includes('skeleton')) {
  // A fresh clone has only `origin`: the repository variable names the skeleton (/new-project sets it).
  const variable = spawnSync('gh', ['variable', 'get', 'SKELETON_REPOSITORY'], { encoding: 'utf8' })
  const repository = variable.status === 0 ? variable.stdout.trim() : '<owner>/<skeleton>'
  process.stderr.write(
    `✖ No \`skeleton\` remote. Add it once, then run again:\n  git remote add skeleton https://github.com/${repository}.git\n`,
  )
  process.exit(1)
}

git(['fetch', '--quiet', 'skeleton', 'develop'])
git(['fetch', '--quiet', 'origin', 'skeleton'])
const current = git(['rev-parse', 'origin/skeleton']).stdout.trim()
const latest = git(['rev-parse', 'skeleton/develop']).stdout.trim()

if (current === latest) {
  process.stdout.write('✔ The skeleton branch is up to date.\n')
  process.exit(0)
}
if (!git(['merge-base', '--is-ancestor', current, latest], true).ok) {
  process.stderr.write(
    '✖ origin/skeleton is not an ancestor of the skeleton develop: someone changed the branch. Ask the owner before resetting it.\n',
  )
  process.exit(1)
}

git(['push', 'origin', `${latest}:refs/heads/skeleton`])
const log = git(['log', '--format=%h %s', `${current}..${latest}`]).stdout
const files = git(['diff', '--stat', `${current}..${latest}`]).stdout
process.stdout.write(
  `✔ skeleton moved ${current.slice(0, 7)} → ${latest.slice(0, 7)}\n\n${log}\n${files}`,
)
