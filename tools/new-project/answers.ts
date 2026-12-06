/**
 * The answers of the `/new-project` question round, as the agent writes them to a JSON file
 * (`--answers <file>`), and the names every service derives from them (decision D12: the slug
 * everywhere).
 */
import { z } from 'zod'

/** Feature addresses are `<slug>-webapp-pr-<number>.vercel.app`: a DNS label holds 63 characters. */
export const SLUG_MAX_LENGTH = 40
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/

/** `Café Zürich & Co` → `cafe-zurich-co`. */
export function toSlug(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, SLUG_MAX_LENGTH)
    .replace(/-+$/, '')
}

function isTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone: value })
    return true
  } catch {
    return false
  }
}

function isCurrency(value: string): boolean {
  return Intl.supportedValuesOf('currency').includes(value)
}

function isLanguageTag(value: string): boolean {
  try {
    return Intl.getCanonicalLocales(value)[0] === value
  } catch {
    return false
  }
}

const LocaleSchema = z.object({
  /** URL prefix and Sanity `language`: `fr`. */
  code: z.string().regex(/^[a-z]{2,3}$/),
  /** BCP 47 tag for `lang`, hreflang and formatting: `fr-FR`. */
  language: z.string().refine(isLanguageTag, 'not a canonical BCP 47 language tag'),
  /** The language's own name, shown by the language switcher: `Français`. */
  name: z.string().min(1),
})

/**
 * The accounts the owner confirmed in Step 0 (D36): the commands that create, deploy or delete
 * stop when a service is signed in with another one (`accounts.ts`).
 */
export const AccountsSchema = z.object({
  /** `gh` login. */
  github: z.string().min(1),
  /** `vercel whoami` user name. */
  vercel: z.string().min(1),
  /** The email of the Sanity CLI's login. */
  sanity: z.string().email(),
  google: z.object({
    /** `gcloud`'s own account: the agency project and the PageSpeed key. */
    gcloud: z.string().email(),
    /** The analytics sign-in (Application Default Credentials): GA4 and GTM; null without analytics. */
    analytics: z.string().email().nullable(),
  }),
  /**
   * Every email of the owner's signed-in accounts (`preflight`'s `accounts.emails`: GitHub,
   * Vercel, Sanity, Google). Never the client's email nor an editor's.
   */
  emails: z.array(z.string().email()),
})

export type ConfirmedAccounts = z.infer<typeof AccountsSchema>

/** The owner's own emails, lower case: the confirmed accounts and every signed-in email. */
export function ownAccountEmails(accounts: ConfirmedAccounts): Set<string> {
  return new Set(
    [accounts.sanity, accounts.google.gcloud, accounts.google.analytics, ...accounts.emails]
      .filter((email): email is string => Boolean(email))
      .map((email) => email.toLowerCase()),
  )
}

export const AnswersSchema = z
  .object({
    accounts: AccountsSchema,
    client: z.string().min(1),
    slug: z.string().max(SLUG_MAX_LENGTH).regex(SLUG),
    siteName: z.string().min(1),
    /** ISO 3166-1 alpha-2: decides the legal pages (D10). */
    country: z.string().regex(/^[A-Z]{2}$/),
    timeZone: z.string().refine(isTimeZone, 'unknown IANA time zone'),
    currency: z.string().refine(isCurrency, 'unknown ISO 4217 currency'),
    /** The first one is the default language, served without a URL prefix (D8). */
    locales: z.array(LocaleSchema).min(1),
    analytics: z.boolean(),
    /**
     * The client's own email (one per client, created by the owner, D24), invited to Sanity as
     * Editor and used for the client's EmailJS account. Always another address than the owner's.
     */
    clientEmail: z.string().email(),
    /** Other editors invited to Sanity as Editors (D24), next to the client. */
    editors: z.array(z.string().email()),
    githubOwner: z.string().min(1),
    /** The skeleton on GitHub (`owner/name`): the source of the `skeleton` branch (D3). */
    skeletonRepository: z.string().regex(/^[\w.-]+\/[\w.-]+$/),
    /** The client's own Sanity organization, created by the owner after G1 (D15). */
    sanityOrganization: z.string().min(1),
    google: z.object({
      /** The agency's Google Cloud project (D15). */
      projectId: z.string().min(1),
      /** The client's GTM account (`accounts/<id>` without the prefix), with analytics only (D15). */
      gtmAccountId: z.string().optional(),
      /** The client's GA4 account id, with analytics only (D15). */
      ga4AccountId: z.string().optional(),
    }),
  })
  .superRefine((answers, context) => {
    const codes = answers.locales.map(({ code }) => code)
    if (new Set(codes).size !== codes.length) {
      context.addIssue({ code: 'custom', path: ['locales'], message: 'duplicate locale code' })
    }
    if (answers.analytics && (!answers.google.gtmAccountId || !answers.google.ga4AccountId)) {
      context.addIssue({
        code: 'custom',
        path: ['google'],
        message: 'analytics needs gtmAccountId and ga4AccountId',
      })
    }
    // The client and the editors are never the owner (D24): a suggested own account slips in easily.
    const ownEmails = ownAccountEmails(answers.accounts)
    const invited: [(string | number)[], string][] = [
      [['clientEmail'], answers.clientEmail],
      ...answers.editors.map((editor, index): [(string | number)[], string] => [
        ['editors', index],
        editor,
      ]),
    ]
    for (const [path, email] of invited) {
      if (ownEmails.has(email.toLowerCase())) {
        context.addIssue({
          code: 'custom',
          path,
          message: `${email} is one of your own signed-in accounts: the client's email is always another one`,
        })
      }
    }
    if (answers.analytics && !answers.accounts.google.analytics) {
      context.addIssue({
        code: 'custom',
        path: ['accounts', 'google', 'analytics'],
        message: 'analytics needs the confirmed analytics sign-in',
      })
    }
  })

export type Answers = z.infer<typeof AnswersSchema>
export type Locale = Answers['locales'][number]

/** Parses the answers file's text; throws a readable message listing every invalid field. */
export function parseAnswers(text: string): Answers {
  const result = AnswersSchema.safeParse(JSON.parse(text))
  if (result.success) return result.data
  const issues = result.error.issues.map(({ path, message }) => `${path.join('.')}: ${message}`)
  throw new Error(`Invalid answers:\n- ${issues.join('\n- ')}`)
}

export interface ProjectNames {
  folder: string
  repository: string
  webapp: string
  studio: string
  /** The `*.vercel.app` addresses Vercel and the pipeline give these names. */
  urls: {
    productionWebapp: string
    productionStudio: string
    developmentWebapp: string
    developmentStudio: string
  }
}

export function projectNames(answers: Answers): ProjectNames {
  const webapp = `${answers.slug}-webapp`
  const studio = `${answers.slug}-studio`
  return {
    folder: answers.slug,
    repository: `${answers.githubOwner}/${answers.slug}`,
    webapp,
    studio,
    urls: {
      productionWebapp: `https://${webapp}.vercel.app`,
      productionStudio: `https://${studio}.vercel.app`,
      developmentWebapp: `https://${webapp}-develop.vercel.app`,
      developmentStudio: `https://${studio}-develop.vercel.app`,
    },
  }
}
