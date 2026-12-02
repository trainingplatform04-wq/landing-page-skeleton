/**
 * What the services must contain, computed without touching them: the Vercel env rows
 * (docs/deployment/DEPLOYMENT.md §3.2, §4.2), the GitHub variables (§6.3) and the Sanity CORS
 * origins (§2.3). Pure, so the contract is unit-tested.
 */
export type VercelTarget = 'production' | 'preview' | 'development'

export interface VercelEnvRow {
  key: string
  value: string
  /** `encrypted` is Vercel's normal, non-sensitive type: `vercel pull` can read it. */
  type: 'encrypted'
  target: VercelTarget[]
  gitBranch?: string
}

/** The four environments of DEPLOYMENT.md §0.1, as Vercel targets. */
const ENVIRONMENTS = {
  production: { target: ['production'] },
  development: { target: ['preview'], gitBranch: 'develop' },
  feature: { target: ['preview'] },
  local: { target: ['development'] },
} as const satisfies Record<string, { target: VercelTarget[]; gitBranch?: string }>

type Environment = keyof typeof ENVIRONMENTS
type PerEnvironment = Record<Environment, string>

const same = (value: string): PerEnvironment => ({
  production: value,
  development: value,
  feature: value,
  local: value,
})

const DATASETS: PerEnvironment = {
  production: 'production',
  development: 'development',
  feature: 'development',
  local: 'development',
}

const SITE_ENVS: PerEnvironment = {
  production: 'production',
  development: 'development',
  feature: 'feature',
  local: 'local',
}

function rows(table: Record<string, PerEnvironment>): VercelEnvRow[] {
  return Object.entries(table).flatMap(([key, values]) =>
    (Object.keys(ENVIRONMENTS) as Environment[])
      // Vercel refuses an empty value; an absent optional key reads as empty all the same.
      .filter((environment) => values[environment] !== '')
      .map((environment) => ({
        key,
        value: values[environment],
        type: 'encrypted' as const,
        ...ENVIRONMENTS[environment],
        target: [...ENVIRONMENTS[environment].target],
      })),
  )
}

export interface WebappEnvInput {
  sanityProjectId: string
  siteName: string
  productionUrl: string
  developmentUrl: string
  gtmId: string
  emailjs: { serviceId: string; templateId: string; publicKey: string }
}

export type EmailjsValues = WebappEnvInput['emailjs']

/** The contact form's three public EmailJS values, the same everywhere (D23). */
export function emailjsEnvRows(values: EmailjsValues): VercelEnvRow[] {
  return rows({
    NUXT_PUBLIC_EMAILJS_SERVICE_ID: same(values.serviceId),
    NUXT_PUBLIC_EMAILJS_TEMPLATE_ID: same(values.templateId),
    NUXT_PUBLIC_EMAILJS_PUBLIC_KEY: same(values.publicKey),
  })
}

export function webappEnvRows(input: WebappEnvInput): VercelEnvRow[] {
  const core = rows({
    NUXT_PUBLIC_SANITY_PROJECT_ID: same(input.sanityProjectId),
    NUXT_PUBLIC_SANITY_DATASET: DATASETS,
    // Feature: any address; ci.yml writes each pull request's own one.
    NUXT_PUBLIC_SITE_URL: {
      production: input.productionUrl,
      development: input.developmentUrl,
      feature: input.developmentUrl,
      local: 'http://localhost:3000',
    },
    NUXT_SITE_ENV: SITE_ENVS,
    NUXT_PUBLIC_SITE_NAME: same(input.siteName),
  })
  return [
    ...core,
    ...emailjsEnvRows(input.emailjs),
    ...rows({ NUXT_PUBLIC_GTM_ID: same(input.gtmId) }),
  ]
}

export function studioEnvRows(sanityProjectId: string): VercelEnvRow[] {
  return rows({
    SANITY_STUDIO_PROJECT_ID: same(sanityProjectId),
    SANITY_STUDIO_DATASET: DATASETS,
    NUXT_SITE_ENV: SITE_ENVS,
  })
}

/** The rows a project lacks: compared by key, target and branch (a rerun adds only those). */
export function missingRows(
  wanted: VercelEnvRow[],
  existing: { key: string; target?: string[] | string; gitBranch?: string | null }[],
): VercelEnvRow[] {
  const id = (key: string, target: string[], gitBranch?: string | null) =>
    `${key}|${[...target].sort().join(',')}|${gitBranch ?? ''}`
  const present = new Set(
    existing.map(({ key, target, gitBranch }) =>
      id(key, Array.isArray(target) ? target : target ? [target] : [], gitBranch),
    ),
  )
  return wanted.filter((row) => !present.has(id(row.key, row.target, row.gitBranch)))
}

export interface ProjectUrls {
  productionWebapp: string
  productionStudio: string
  developmentWebapp: string
  developmentStudio: string
}

export function githubVariables(
  ids: { orgId: string; webappProjectId: string; studioProjectId: string },
  urls: ProjectUrls,
): Record<string, string> {
  return {
    VERCEL_ORG_ID: ids.orgId,
    VERCEL_WEBAPP_PROJECT_ID: ids.webappProjectId,
    VERCEL_STUDIO_PROJECT_ID: ids.studioProjectId,
    PRODUCTION_WEBAPP_URL: urls.productionWebapp,
    PRODUCTION_STUDIO_URL: urls.productionStudio,
    DEVELOPMENT_WEBAPP_URL: urls.developmentWebapp,
    DEVELOPMENT_STUDIO_URL: urls.developmentStudio,
  }
}

export interface CorsOrigin {
  origin: string
  credentials: boolean
}

/** DEPLOYMENT.md §2.3: Studio origins with credentials, one wildcard (Feature) without. */
export function corsOrigins(webappProject: string, urls: ProjectUrls): CorsOrigin[] {
  return [
    { origin: 'http://localhost:3000', credentials: false },
    { origin: 'http://localhost:3333', credentials: true },
    { origin: urls.productionWebapp, credentials: false },
    { origin: urls.developmentWebapp, credentials: false },
    { origin: `https://${webappProject}-*.vercel.app`, credentials: false },
    { origin: urls.productionStudio, credentials: true },
    { origin: urls.developmentStudio, credentials: true },
  ]
}
