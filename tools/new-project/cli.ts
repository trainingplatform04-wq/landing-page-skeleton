/**
 * `pnpm new-project <command> [--answers <file>]`: the mechanical half of `/new-project`
 * (`.ai/shared/workflows/new-project.md` runs it between the owner's questions and the agent's
 * work). Every command is safe to run again: a finished step is found and skipped (D19).
 *
 *   preflight   tools, sign-ins, the agency project and the organizations/accounts: a JSON report, nothing created
 *   agency      once (D16): the agency's Google Cloud project and its APIs (--google-project <id>)
 *   scaffold    ../<slug>: the skeleton branch + develop with the mechanical changes (local only)
 *   commit      `feat: setup` on develop, main at the same commit (after the local gates)
 *   provision   GitHub, Sanity, Vercel, Google, secrets and variables; Actions stay off
 *   emailjs     the three EmailJS values the owner put into ../<slug>/.env → Vercel
 *   deploy      Actions on, the first Development deploy, watched to the end
 *   cleanup     deletes everything of a throwaway test project (--confirm <slug>)
 *
 * Run by pnpm: `node tools/new-project/cli.ts` (Node strips the types).
 */
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { assertConfirmedAccounts, signedInAccounts } from './accounts.ts'
import type { Answers } from './answers.ts'
import { parseAnswers, projectNames } from './answers.ts'
import { readEnvFile, writeEnvValues } from './env.ts'
import * as github from './github.ts'
import * as google from './google.ts'
import type { ContainerExport } from './gtm.ts'
import {
  corsOrigins,
  emailjsEnvRows,
  githubVariables,
  studioEnvRows,
  webappEnvRows,
} from './plan.ts'
import * as sanity from './sanity.ts'
import { commitSetup, scaffold } from './scaffold.ts'
import { plainText, run, say, step } from './shell.ts'
import * as vercel from './vercel.ts'

const SKELETON_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')

function option(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`)
  return index === -1 ? undefined : process.argv[index + 1]
}

function loadAnswers(): Answers {
  const file = option('answers')
  if (!file) throw new Error('--answers <file> is required')
  return parseAnswers(readFileSync(file, 'utf8'))
}

function targetOf(answers: Answers): string {
  return resolve(SKELETON_ROOT, '..', projectNames(answers).folder)
}

/** Commit trailers: the session's attribution, passed by the agent (`--trailer "…"`, repeatable). */
function trailers(): string[] {
  return process.argv.flatMap((argument, index) =>
    argument === '--trailer' ? [process.argv[index + 1] ?? ''] : [],
  )
}

async function preflight(): Promise<void> {
  const googleProject = option('google-project') ?? google.findAgencyProject()
  const report = {
    // Who each service is signed in as: the owner confirms or switches each one (Step 0, D36).
    accounts: await signedInAccounts(),
    sanityOrganizations: sanity.signedIn() ? await sanity.organizations() : [],
    googleProject: googleProject ?? null,
    google: googleProject ? await google.agencyStatus(googleProject) : null,
    // The agency's own OAuth client (new-project.md Step 0): gcloud's default one is blocked for these scopes.
    adcLogin: `gcloud auth application-default login --client-id-file=<oauth-client.json> --scopes=${google.ADC_SCOPES.join(',')}`,
  }
  say(JSON.stringify(report, null, 2))
}

async function provision(answers: Answers): Promise<void> {
  const names = projectNames(answers)
  const target = targetOf(answers)
  const webEnvPath = join(target, '.env')
  const studioEnvPath = join(target, 'studio/.env')
  const sanityContext = { cwd: join(SKELETON_ROOT, 'studio') }

  // GitHub: the repository and its three branches, Actions off so nothing deploys yet (D26).
  github.createRepository(names.repository, plainText(`${answers.siteName}: landing page`))
  github.setActions(names.repository, false)
  const remotes = run('git', ['remote'], { cwd: target }).stdout
  if (!remotes.split(/\s+/).includes('origin')) {
    run('git', ['remote', 'add', 'origin', `https://github.com/${names.repository}.git`], {
      cwd: target,
    })
  }
  run('git', ['push', 'origin', 'skeleton', 'main', 'develop'], { cwd: target })
  github.setDefaultBranch(names.repository, 'develop')
  step('Branches pushed', 'done', 'skeleton, main, develop')

  // Sanity: the project id is the local record (D18).
  let sanityProjectId = readEnvFile(webEnvPath).NUXT_PUBLIC_SANITY_PROJECT_ID ?? ''
  if (sanityProjectId) {
    step('Sanity project', 'skipped', sanityProjectId)
  } else {
    sanityProjectId = sanity.createProject(
      sanityContext,
      plainText(answers.client),
      answers.sanityOrganization,
    )
    writeEnvValues(webEnvPath, { NUXT_PUBLIC_SANITY_PROJECT_ID: sanityProjectId })
    writeEnvValues(studioEnvPath, { SANITY_STUDIO_PROJECT_ID: sanityProjectId })
  }
  sanity.ensureDevelopmentDataset(sanityContext, sanityProjectId)

  // Vercel: both projects, then their real production addresses.
  const webapp = vercel.ensureProject({
    name: names.webapp,
    repository: names.repository,
    framework: 'nuxtjs',
    rootDirectory: null,
  })
  const studio = vercel.ensureProject({
    name: names.studio,
    repository: names.repository,
    framework: null,
    rootDirectory: 'studio',
  })
  const urls = {
    productionWebapp: vercel.productionUrl(webapp),
    productionStudio: vercel.productionUrl(studio),
    developmentWebapp: names.urls.developmentWebapp,
    developmentStudio: names.urls.developmentStudio,
  }
  sanity.ensureCors(sanityContext, sanityProjectId, corsOrigins(names.webapp, urls))

  // Google: the PageSpeed key (D22) and, with analytics, GA4 + GTM (D21).
  const actionsSecrets = github.secretNames(names.repository, 'actions')
  if (!actionsSecrets.includes('PAGESPEED_API_KEY')) {
    github.setSecret(
      names.repository,
      'PAGESPEED_API_KEY',
      google.ensurePageSpeedKey(answers.google.projectId),
    )
  }
  let gtmId = ''
  if (answers.analytics && answers.google.gtmAccountId && answers.google.ga4AccountId) {
    const client = new google.GoogleClient(answers.google.projectId)
    const measurementId = await google.ensureGa4(client, {
      accountId: answers.google.ga4AccountId,
      name: answers.slug,
      timeZone: answers.timeZone,
      currency: answers.currency,
      productionUrl: urls.productionWebapp,
    })
    const container = JSON.parse(
      readFileSync(join(target, 'docs/analytics/gtm-container.json'), 'utf8'),
    ) as ContainerExport
    gtmId = await google.ensureGtm(client, {
      accountId: answers.google.gtmAccountId,
      name: answers.slug,
      measurementId,
      container,
    })
  }

  // Vercel env rows (DEPLOYMENT.md §3.2, §4.2); EmailJS values come later (`emailjs`, D23).
  const local = readEnvFile(webEnvPath)
  vercel.ensureEnvRows(
    webapp,
    webappEnvRows({
      sanityProjectId,
      siteName: answers.siteName,
      productionUrl: urls.productionWebapp,
      developmentUrl: urls.developmentWebapp,
      gtmId,
      emailjs: {
        serviceId: local.NUXT_PUBLIC_EMAILJS_SERVICE_ID ?? '',
        templateId: local.NUXT_PUBLIC_EMAILJS_TEMPLATE_ID ?? '',
        publicKey: local.NUXT_PUBLIC_EMAILJS_PUBLIC_KEY ?? '',
      },
    }),
  )
  vercel.ensureEnvRows(studio, studioEnvRows(sanityProjectId))

  // GitHub secrets (values handed from one API to the other, never shown) and variables.
  // One token, two copies: a missing Dependabot copy alone never mints a second token.
  const dependabotSecrets = github.secretNames(names.repository, 'dependabot')
  const tokenCopies = {
    actions: actionsSecrets.includes('VERCEL_TOKEN'),
    dependabot: dependabotSecrets.includes('VERCEL_TOKEN'),
  }
  if (!tokenCopies.actions && !tokenCopies.dependabot) {
    github.setSecret(
      names.repository,
      'VERCEL_TOKEN',
      vercel.createDeployToken(`github-actions-${answers.slug}`),
      ['actions', 'dependabot'],
    )
  } else if (!tokenCopies.actions || !tokenCopies.dependabot) {
    step(
      'Secret VERCEL_TOKEN',
      'manual',
      `only the ${tokenCopies.actions ? 'Actions' : 'Dependabot'} copy exists: rotate it (docs/deployment/DEPLOYMENT.md §12.5) to set both`,
    )
  }
  if (!actionsSecrets.includes('SANITY_TOKEN')) {
    github.setSecret(
      names.repository,
      'SANITY_TOKEN',
      sanity.createSeedToken(sanityContext, sanityProjectId),
    )
  }
  github.setVariables(names.repository, {
    ...githubVariables(
      { orgId: webapp.accountId, webappProjectId: webapp.id, studioProjectId: studio.id },
      urls,
    ),
    // Read by .github/workflows/skeleton-guard.yml and pnpm skeleton-sync.
    SKELETON_REPOSITORY: answers.skeletonRepository,
  })

  // The client's own email and the other editors, never the owner's (D24).
  sanity.inviteEditors(sanityContext, sanityProjectId, [
    ...new Set([answers.clientEmail, ...answers.editors]),
  ])
  say(
    `\nProvisioned. Production (not deployed): ${urls.productionWebapp} · ${urls.productionStudio}`,
  )
}

function emailjs(answers: Answers): void {
  const names = projectNames(answers)
  const local = readEnvFile(join(targetOf(answers), '.env'))
  const values = {
    serviceId: local.NUXT_PUBLIC_EMAILJS_SERVICE_ID ?? '',
    templateId: local.NUXT_PUBLIC_EMAILJS_TEMPLATE_ID ?? '',
    publicKey: local.NUXT_PUBLIC_EMAILJS_PUBLIC_KEY ?? '',
  }
  if (Object.values(values).some((value) => !value)) {
    throw new Error(`Fill the three NUXT_PUBLIC_EMAILJS_* values in ${names.folder}/.env first`)
  }
  const webapp = vercel.findProject(names.webapp)
  if (!webapp) throw new Error(`Vercel project ${names.webapp} not found: run provision first`)
  vercel.ensureEnvRows(webapp, emailjsEnvRows(values))
}

async function deploy(answers: Answers): Promise<void> {
  const { repository, urls } = projectNames(answers)
  github.setActions(repository, true)
  const before = run('gh', [
    'run',
    'list',
    '--repo',
    repository,
    '--workflow',
    'deploy.yml',
    '--json',
    'databaseId',
  ])
  const known = new Set(
    (JSON.parse(before.stdout) as { databaseId: number }[]).map(({ databaseId }) => databaseId),
  )
  run('gh', ['workflow', 'run', 'deploy.yml', '--repo', repository, '--ref', 'develop'])

  let runId: number | undefined
  for (let attempt = 0; attempt < 30 && !runId; attempt++) {
    await new Promise((done) => setTimeout(done, 5000))
    const listed = JSON.parse(
      run('gh', [
        'run',
        'list',
        '--repo',
        repository,
        '--workflow',
        'deploy.yml',
        '--json',
        'databaseId',
      ]).stdout,
    ) as { databaseId: number }[]
    runId = listed.find(({ databaseId }) => !known.has(databaseId))?.databaseId
  }
  if (!runId) throw new Error('The Deploy run did not start')
  step('Deploy run', 'done', `https://github.com/${repository}/actions/runs/${runId}`)
  const watched = run(
    'gh',
    ['run', 'watch', String(runId), '--repo', repository, '--exit-status', '--interval', '30'],
    {
      allowFailure: true,
    },
  )
  if (!watched.ok)
    throw new Error(`The Deploy run failed: https://github.com/${repository}/actions/runs/${runId}`)
  say(`\nDevelopment is live: ${urls.developmentWebapp} · ${urls.developmentStudio}`)
}

async function cleanup(answers: Answers): Promise<void> {
  const names = projectNames(answers)
  if (option('confirm') !== answers.slug)
    throw new Error(`Pass --confirm ${answers.slug} to delete it all`)
  const sanityProjectId = readEnvFile(join(targetOf(answers), '.env')).NUXT_PUBLIC_SANITY_PROJECT_ID
  vercel.deleteProject(names.webapp)
  vercel.deleteProject(names.studio)
  vercel.deleteDeployToken(`github-actions-${answers.slug}`)
  if (sanityProjectId) await sanity.deleteProject(sanityProjectId)
  if (answers.analytics && answers.google.gtmAccountId && answers.google.ga4AccountId) {
    await google.deleteAnalytics(new google.GoogleClient(answers.google.projectId), {
      gtmAccountId: answers.google.gtmAccountId,
      ga4AccountId: answers.google.ga4AccountId,
      name: answers.slug,
    })
  }
  if (github.repositoryExists(names.repository)) {
    run('gh', ['repo', 'delete', names.repository, '--yes'])
    step('GitHub repository', 'done', `${names.repository} deleted`)
  }
  say(
    `\nRemote resources deleted. The local folder ${targetOf(answers)} is left for you to remove.`,
  )
}

/** The commands that touch the services run only on the accounts confirmed in Step 0 (D36). */
async function guarded(command: (answers: Answers) => Promise<void> | void): Promise<void> {
  const answers = loadAnswers()
  await assertConfirmedAccounts(answers)
  await command(answers)
}

const commands: Record<string, () => Promise<void> | void> = {
  preflight,
  agency: () => {
    const projectId = option('google-project')
    if (!projectId) throw new Error('--google-project <id> is required')
    google.createAgencyProject(projectId)
    say(
      `Then sign in once (new-project.md Step 0, Google sign-in): gcloud auth application-default login --client-id-file=<oauth-client.json> --scopes=${google.ADC_SCOPES.join(',')}`,
    )
    say(`and: gcloud auth application-default set-quota-project ${projectId}`)
  },
  scaffold: () => {
    const answers = loadAnswers()
    scaffold(answers, targetOf(answers), option('skeleton-branch'))
  },
  commit: () => commitSetup(targetOf(loadAnswers()), trailers()),
  provision: () => guarded(provision),
  emailjs: () => guarded(emailjs),
  deploy: () => guarded(deploy),
  cleanup: () => guarded(cleanup),
}

const command = commands[process.argv[2] ?? '']
if (!command) {
  process.stderr.write(
    `Usage: pnpm new-project <${Object.keys(commands).join('|')}> [--answers <file>]\n`,
  )
  process.exit(2)
}
try {
  await command()
} catch (error) {
  process.stderr.write(`✖ ${error instanceof Error ? error.message : String(error)}\n`)
  process.exit(1)
}
