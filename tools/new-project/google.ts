/**
 * Google through `gcloud` and the REST APIs, in the agency's Google Cloud project (D15): the
 * one PageSpeed key every client shares (D22) and, with analytics (D21), the GA4 property and web stream
 * (settings of docs/analytics/GTM.md §3) and the GTM container built from
 * `docs/analytics/gtm-container.json`, published, in the client's own GA4 and GTM accounts. Accounts
 * can't be created by API: the owner creates them by hand for every client (preflight lists them).
 */
import type { ContainerExport } from './gtm.ts'
import { gtmPlan, remainingPlan, tagBody } from './gtm.ts'
import { run, runJson, step } from './shell.ts'

/** The APIs the agency project needs (`agency` enables them). */
export const AGENCY_APIS = [
  'tagmanager.googleapis.com',
  'analyticsadmin.googleapis.com',
  'pagespeedonline.googleapis.com',
  'apikeys.googleapis.com',
]

/** Finds the agency project without storing its id anywhere (D18). */
export const AGENCY_LABEL = 'purpose=landing-agency'

export function findAgencyProject(): string | undefined {
  const result = run(
    'gcloud',
    ['projects', 'list', `--filter=labels.${AGENCY_LABEL}`, '--format=value(projectId)'],
    { allowFailure: true },
  )
  return result.ok ? result.stdout.trim().split(/\s+/).find(Boolean) : undefined
}

/** The scopes of the Application Default Credentials the owner signs in with, once. */
export const ADC_SCOPES = [
  'https://www.googleapis.com/auth/cloud-platform',
  'https://www.googleapis.com/auth/analytics.edit',
  'https://www.googleapis.com/auth/tagmanager.edit.containers',
  'https://www.googleapis.com/auth/tagmanager.edit.containerversions',
  'https://www.googleapis.com/auth/tagmanager.publish',
  'https://www.googleapis.com/auth/tagmanager.readonly',
  // Only to show which account this sign-in is (preflight), for the owner to confirm.
  'https://www.googleapis.com/auth/userinfo.email',
]

/** The account `gcloud` itself runs as (the agency project, the PageSpeed key). */
export function gcloudAccount(): string | undefined {
  const result = run('gcloud', ['config', 'get-value', 'account'], { allowFailure: true })
  const account = result.ok ? result.stdout.trim() : ''
  return account.includes('@') ? account : undefined
}

/**
 * The account behind the Application Default Credentials (GA4 and GTM). Undefined when signed
 * out, or signed in before the email scope was added: the owner repeats the Google sign-in.
 */
export async function analyticsAccount(): Promise<string | undefined> {
  const printed = run('gcloud', ['auth', 'application-default', 'print-access-token'], {
    allowFailure: true,
  })
  if (!printed.ok) return undefined
  try {
    const response = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${printed.stdout.trim()}` },
    })
    if (!response.ok) return undefined
    const { email } = (await response.json()) as { email?: string }
    return email
  } catch {
    // Offline: the report shows null and the guard stops, rather than losing the whole report.
    return undefined
  }
}

const ANALYTICS_ADMIN = 'https://analyticsadmin.googleapis.com'
const TAG_MANAGER = 'https://tagmanager.googleapis.com/tagmanager/v2'

export class GoogleClient {
  // Plain fields: Node's type stripping has no constructor parameter properties.
  private readonly token: string
  private readonly projectId: string

  constructor(projectId: string) {
    this.projectId = projectId
    this.token = run('gcloud', ['auth', 'application-default', 'print-access-token']).stdout.trim()
  }

  async request<T>(method: string, url: string, body?: unknown, attempt = 0): Promise<T> {
    const response = await fetch(url, {
      method,
      headers: {
        Authorization: `Bearer ${this.token}`,
        'Content-Type': 'application/json',
        // The agency project carries the quota of these calls.
        'x-goog-user-project': this.projectId,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const text = await response.text()
    // GTM allows few queries per minute per user: a full container exceeds it, so wait and retry.
    if (response.status === 429 && attempt < 6) {
      await new Promise((resolve) => setTimeout(resolve, 15_000 * (attempt + 1)))
      return this.request<T>(method, url, body, attempt + 1)
    }
    if (!response.ok)
      throw new Error(`${method} ${url}: HTTP ${response.status} ${text.slice(0, 500)}`)
    return (text ? JSON.parse(text) : {}) as T
  }

  /** Every item of a list call, page after page (`key`: the list's field, e.g. `properties`). */
  async list<T>(url: string, key: string): Promise<T[]> {
    const items: T[] = []
    let pageToken: string | undefined
    do {
      const separator = url.includes('?') ? '&' : '?'
      const page = await this.request<Record<string, unknown>>(
        'GET',
        pageToken ? `${url}${separator}pageToken=${encodeURIComponent(pageToken)}` : url,
      )
      items.push(...((page[key] as T[] | undefined) ?? []))
      pageToken = typeof page.nextPageToken === 'string' ? page.nextPageToken : undefined
    } while (pageToken)
    return items
  }
}

export interface AnalyticsInput {
  accountId: string
  /** Display name of the property and the container: the slug, so a rerun finds them. */
  name: string
  timeZone: string
  currency: string
  productionUrl: string
}

/** GA4 property + web stream; returns the measurement id (`G-…`). */
export async function ensureGa4(client: GoogleClient, input: AnalyticsInput): Promise<string> {
  const properties = await client.list<{ name: string; displayName: string }>(
    `${ANALYTICS_ADMIN}/v1beta/properties?filter=parent:accounts/${input.accountId}&pageSize=200`,
    'properties',
  )
  const property =
    properties.find(({ displayName }) => displayName === input.name) ??
    (await client.request<{ name: string }>('POST', `${ANALYTICS_ADMIN}/v1beta/properties`, {
      parent: `accounts/${input.accountId}`,
      displayName: input.name,
      timeZone: input.timeZone,
      currencyCode: input.currency,
    }))

  // GTM.md §3, GA4 settings: 14 months of event data, no reset on activity, no Google signals.
  await client.request(
    'PATCH',
    `${ANALYTICS_ADMIN}/v1beta/${property.name}/dataRetentionSettings?updateMask=eventDataRetention,resetUserDataOnNewActivity`,
    { eventDataRetention: 'FOURTEEN_MONTHS', resetUserDataOnNewActivity: false },
  )
  await client.request(
    'PATCH',
    `${ANALYTICS_ADMIN}/v1alpha/${property.name}/googleSignalsSettings?updateMask=state`,
    { state: 'GOOGLE_SIGNALS_DISABLED' },
  )

  const dataStreams = await client.list<{
    name: string
    type: string
    webStreamData?: { measurementId: string }
  }>(`${ANALYTICS_ADMIN}/v1beta/${property.name}/dataStreams?pageSize=200`, 'dataStreams')
  const stream =
    dataStreams.find(({ type }) => type === 'WEB_DATA_STREAM') ??
    (await client.request<{ name: string; webStreamData?: { measurementId: string } }>(
      'POST',
      `${ANALYTICS_ADMIN}/v1beta/${property.name}/dataStreams`,
      {
        type: 'WEB_DATA_STREAM',
        displayName: 'Web',
        webStreamData: { defaultUri: input.productionUrl },
      },
    ))
  // Page views on client-side navigation (GTM.md §3, step 5).
  await client.request(
    'PATCH',
    `${ANALYTICS_ADMIN}/v1alpha/${stream.name}/enhancedMeasurementSettings?updateMask=streamEnabled,pageChangesEnabled`,
    { streamEnabled: true, pageChangesEnabled: true },
  )
  const measurementId = stream.webStreamData?.measurementId
  if (!measurementId) throw new Error('GA4 web stream has no measurement id')
  step('GA4 property', 'done', `${input.name}, web stream, 14 months, no Google signals`)
  // The Admin API has no setting for it (docs/analytics/GTM.md §3, GA4 settings).
  step(
    'GA4 ads personalisation',
    'manual',
    `analytics.google.com → property ${input.name} → Admin → Data collection and modification → Data collection → Advanced settings to allow for ads personalisation → off for every region`,
  )
  return measurementId
}

interface Container {
  path: string
  name: string
  publicId: string
}

/** GTM container from the repository's export, published; returns its id (`GTM-…`). */
export async function ensureGtm(
  client: GoogleClient,
  input: { accountId: string; name: string; measurementId: string; container: ContainerExport },
): Promise<string> {
  const containers = await client.list<Container>(
    `${TAG_MANAGER}/accounts/${input.accountId}/containers`,
    'container',
  )
  const existing = containers.find(({ name }) => name === input.name)
  const container =
    existing ??
    (await client.request<Container>(
      'POST',
      `${TAG_MANAGER}/accounts/${input.accountId}/containers`,
      {
        name: input.name,
        usageContext: ['web'],
      },
    ))

  // A container made in the GTM interface goes live at once as an empty version: only a live
  // version with tags is a finished setup.
  const live = await client
    .request<{ containerVersionId?: string; tag?: unknown[] }>(
      'GET',
      `${TAG_MANAGER}/${container.path}/versions:live`,
    )
    .catch(() => ({ containerVersionId: undefined, tag: undefined }))
  if (live.containerVersionId && live.tag?.length) {
    step('GTM container', 'skipped', `${container.publicId} already published`)
    return container.publicId
  }

  const { workspace = [] } = await client.request<{ workspace?: { path: string }[] }>(
    'GET',
    `${TAG_MANAGER}/${container.path}/workspaces`,
  )
  const workspacePath = workspace[0]?.path
  if (!workspacePath) throw new Error(`GTM container ${container.publicId} has no workspace`)

  // A rerun after a stop halfway reuses what the workspace already holds.
  const plan = remainingPlan(gtmPlan(input.container, input.measurementId), {
    variables: await client.list(`${TAG_MANAGER}/${workspacePath}/variables`, 'variable'),
    triggers: await client.list(`${TAG_MANAGER}/${workspacePath}/triggers`, 'trigger'),
    tags: await client.list(`${TAG_MANAGER}/${workspacePath}/tags`, 'tag'),
  })
  for (const variable of plan.variables) {
    await client.request('POST', `${TAG_MANAGER}/${workspacePath}/variables`, variable)
  }
  const triggerIds = { ...plan.triggerIds }
  for (const trigger of plan.triggers) {
    const created = await client.request<{ triggerId: string }>(
      'POST',
      `${TAG_MANAGER}/${workspacePath}/triggers`,
      trigger.body,
    )
    triggerIds[trigger.exportId] = created.triggerId
  }
  for (const tag of plan.tags) {
    await client.request('POST', `${TAG_MANAGER}/${workspacePath}/tags`, tagBody(tag, triggerIds))
  }
  if (plan.builtInVariableTypes.length) {
    const query = plan.builtInVariableTypes.map((type) => `type=${type}`).join('&')
    // New web containers already enable these; the call only completes a missing one.
    await client
      .request('POST', `${TAG_MANAGER}/${workspacePath}/built_in_variables?${query}`)
      .catch(() => undefined)
  }

  // GTM may add a "Google Analytics G-…" destination tag (`dest_ga`) next to the Google tag; the
  // workspace then fails to compile, so it goes before the version is made.
  const { tag: tags = [] } = await client.request<{ tag?: { path: string; type: string }[] }>(
    'GET',
    `${TAG_MANAGER}/${workspacePath}/tags`,
  )
  for (const tag of tags.filter(({ type }) => type === 'dest_ga'))
    await client.request('DELETE', `${TAG_MANAGER}/${tag.path}`)

  const { containerVersion, compilerError } = await client.request<{
    containerVersion?: { path?: string }
    compilerError?: boolean
  }>('POST', `${TAG_MANAGER}/${workspacePath}:create_version`, {
    name: 'Initial setup',
    notes: 'Created by /new-project from docs/analytics/gtm-container.json',
  })
  if (compilerError || !containerVersion?.path)
    throw new Error(`GTM could not compile workspace ${workspacePath}: open it in Tag Manager`)
  await client.request('POST', `${TAG_MANAGER}/${containerVersion.path}:publish`)
  step('GTM container', 'done', `${container.publicId}, published (Initial setup)`)
  return container.publicId
}

/** The display name of the one PageSpeed key every client shares (D22). */
export const PAGESPEED_KEY_NAME = 'pagespeed'

/**
 * The shared PageSpeed Insights key (D22), restricted to that API: created by the first run, read
 * back by every later one. Cleanup never deletes it: other clients use it.
 */
export function ensurePageSpeedKey(projectId: string): string {
  const keys = runJson<{ name: string; displayName: string }[]>('gcloud', [
    'services',
    'api-keys',
    'list',
    `--project=${projectId}`,
    '--format=json',
  ])
  const existing = keys.find(({ displayName }) => displayName === PAGESPEED_KEY_NAME)
  if (existing) {
    const { keyString } = runJson<{ keyString?: string }>('gcloud', [
      'services',
      'api-keys',
      'get-key-string',
      existing.name,
      '--format=json',
    ])
    if (!keyString) throw new Error('gcloud did not return the PageSpeed key')
    step('PageSpeed key', 'skipped', `${PAGESPEED_KEY_NAME} (shared)`)
    return keyString
  }
  const created = runJson<{ response?: { keyString?: string }; keyString?: string }>('gcloud', [
    'services',
    'api-keys',
    'create',
    `--project=${projectId}`,
    `--display-name=${PAGESPEED_KEY_NAME}`,
    '--api-target=service=pagespeedonline.googleapis.com',
    '--format=json',
  ])
  const key = created.response?.keyString ?? created.keyString
  if (!key) throw new Error('gcloud did not return the PageSpeed key')
  step('PageSpeed key', 'done', `${PAGESPEED_KEY_NAME} (shared)`)
  return key
}

export async function deleteAnalytics(
  client: GoogleClient,
  input: { gtmAccountId: string; ga4AccountId: string; name: string },
): Promise<void> {
  const containers = await client.list<Container>(
    `${TAG_MANAGER}/accounts/${input.gtmAccountId}/containers`,
    'container',
  )
  for (const container of containers.filter(({ name }) => name === input.name)) {
    await client.request('DELETE', `${TAG_MANAGER}/${container.path}`)
    step('GTM container', 'done', `${container.publicId} deleted`)
  }
  const properties = await client.list<{ name: string; displayName: string }>(
    `${ANALYTICS_ADMIN}/v1beta/properties?filter=parent:accounts/${input.ga4AccountId}&pageSize=200`,
    'properties',
  )
  for (const property of properties.filter(({ displayName }) => displayName === input.name)) {
    await client.request('DELETE', `${ANALYTICS_ADMIN}/v1beta/${property.name}`)
    step('GA4 property', 'done', `${input.name} moved to the trash`)
  }
}

/** The agency setup's checks (preflight): what exists, never creating anything. */
export async function agencyStatus(projectId: string) {
  const project = run('gcloud', ['projects', 'describe', projectId, '--format=value(projectId)'], {
    allowFailure: true,
  })
  if (!project.ok)
    return { project: false, apis: [], gtmAccounts: [], ga4Accounts: [], credentials: false }
  const enabled = run('gcloud', [
    'services',
    'list',
    '--enabled',
    `--project=${projectId}`,
    '--format=value(config.name)',
  ]).stdout
  const missingApis = AGENCY_APIS.filter((api) => !enabled.includes(api))
  try {
    const client = new GoogleClient(projectId)
    const { account: gtm = [] } = await client.request<{
      account?: { accountId: string; name: string }[]
    }>('GET', `${TAG_MANAGER}/accounts`)
    const { accounts: ga4 = [] } = await client.request<{
      accounts?: { name: string; displayName: string }[]
    }>('GET', `${ANALYTICS_ADMIN}/v1beta/accounts`)
    return {
      project: true,
      apis: missingApis,
      credentials: true,
      gtmAccounts: gtm.map(({ accountId, name }) => ({ id: accountId, name })),
      ga4Accounts: ga4.map(({ name, displayName }) => ({
        id: name.replace('accounts/', ''),
        name: displayName,
      })),
    }
  } catch {
    return {
      project: true,
      apis: missingApis,
      credentials: false,
      gtmAccounts: [],
      ga4Accounts: [],
    }
  }
}

/** Once, in the agency setup (D16): the dedicated project and its APIs. */
export function createAgencyProject(projectId: string): void {
  const exists = run('gcloud', ['projects', 'describe', projectId], { allowFailure: true }).ok
  if (!exists) {
    run('gcloud', [
      'projects',
      'create',
      projectId,
      '--name=Landing agency',
      `--labels=${AGENCY_LABEL}`,
    ])
  }
  run('gcloud', ['services', 'enable', ...AGENCY_APIS, `--project=${projectId}`])
  step('Agency Google Cloud project', exists ? 'skipped' : 'done', `${projectId}, APIs enabled`)
}
