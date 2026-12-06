import { describe, expect, it } from 'vitest'

import { parseAnswers, projectNames, SLUG_MAX_LENGTH, toSlug } from './answers'

const VALID = {
  accounts: {
    github: 'owner',
    vercel: 'owner-1234',
    sanity: 'owner@example.com',
    google: { gcloud: 'owner@example.com', analytics: 'owner@example.com' },
    emails: ['owner@example.com', 'owner.github@example.com'],
  },
  client: 'Acme Studio',
  slug: 'acme-studio',
  siteName: 'Acme',
  country: 'FR',
  timeZone: 'Europe/Paris',
  currency: 'EUR',
  locales: [
    { code: 'fr', language: 'fr-FR', name: 'Français' },
    { code: 'en', language: 'en-US', name: 'English' },
  ],
  analytics: false,
  clientEmail: 'acme.studio@example.com',
  editors: ['editor@example.com'],
  githubOwner: 'owner',
  skeletonRepository: 'owner/landing-page-skeleton',
  sanityOrganization: 'org123',
  google: { projectId: 'landing-agency' },
}

const parse = (changes: object) => () => parseAnswers(JSON.stringify({ ...VALID, ...changes }))

describe('toSlug', () => {
  it.each([
    ['Acme Studio', 'acme-studio'],
    ['Café Zürich & Co.', 'cafe-zurich-co'],
    ['  --Yoga__Flow 2026--  ', 'yoga-flow-2026'],
  ])('%s → %s', (name, slug) => {
    expect(toSlug(name)).toBe(slug)
  })

  it(`cuts at ${SLUG_MAX_LENGTH} characters without a trailing dash`, () => {
    const slug = toSlug(`${'a'.repeat(SLUG_MAX_LENGTH - 1)} bcd`)
    expect(slug.length).toBeLessThanOrEqual(SLUG_MAX_LENGTH)
    expect(slug.endsWith('-')).toBe(false)
  })
})

describe('parseAnswers', () => {
  it('accepts valid answers', () => {
    expect(parse({})().slug).toBe('acme-studio')
  })

  it.each([
    ['an unknown time zone', { timeZone: 'Mars/Olympus' }],
    ['an unknown currency', { currency: 'XYZ1' }],
    ['a non-canonical language tag', { locales: [{ code: 'fr', language: 'fr_fr', name: 'F' }] }],
    ['no locale', { locales: [] }],
    ['a duplicate locale', { locales: [VALID.locales[0], VALID.locales[0]] }],
    ['a slug with spaces', { slug: 'acme studio' }],
    ['a lowercase country', { country: 'fr' }],
    ['an invalid editor email', { editors: ['nope'] }],
    ['no client email', { clientEmail: undefined }],
    ['the confirmed Sanity account as the client email', { clientEmail: 'Owner@Example.com' }],
    ['another signed-in account as the client email', { clientEmail: 'owner.github@example.com' }],
    ['an own account as an editor', { editors: ['owner.github@example.com'] }],
    [
      'no signed-in emails (preflight not copied)',
      { accounts: { ...VALID.accounts, emails: undefined } },
    ],
    ['analytics without accounts', { analytics: true }],
    ['no confirmed accounts (Step 0 not done)', { accounts: undefined }],
    [
      'a confirmed Sanity account that is not an email',
      { accounts: { ...VALID.accounts, sanity: 'owner' } },
    ],
    [
      'analytics without the confirmed analytics sign-in',
      {
        analytics: true,
        google: { projectId: 'p', gtmAccountId: '1', ga4AccountId: '2' },
        accounts: { ...VALID.accounts, google: { gcloud: 'owner@example.com', analytics: null } },
      },
    ],
  ])('refuses %s', (_, changes) => {
    expect(parse(changes)).toThrow(/Invalid answers/)
  })

  it('names the own account given as the client email', () => {
    expect(parse({ clientEmail: 'owner@example.com' })).toThrow(
      /clientEmail: owner@example\.com is one of your own signed-in accounts/,
    )
  })

  it('accepts no analytics sign-in for a project without analytics', () => {
    const accounts = { ...VALID.accounts, google: { gcloud: 'owner@example.com', analytics: null } }
    expect(parse({ accounts })().accounts.google.analytics).toBeNull()
  })

  it('accepts analytics with both accounts', () => {
    expect(
      parse({ analytics: true, google: { projectId: 'p', gtmAccountId: '1', ga4AccountId: '2' } })()
        .analytics,
    ).toBe(true)
  })
})

describe('projectNames', () => {
  it('derives every name from the slug', () => {
    expect(projectNames(parse({})())).toEqual({
      folder: 'acme-studio',
      repository: 'owner/acme-studio',
      webapp: 'acme-studio-webapp',
      studio: 'acme-studio-studio',
      urls: {
        productionWebapp: 'https://acme-studio-webapp.vercel.app',
        productionStudio: 'https://acme-studio-studio.vercel.app',
        developmentWebapp: 'https://acme-studio-webapp-develop.vercel.app',
        developmentStudio: 'https://acme-studio-studio-develop.vercel.app',
      },
    })
  })

  it('keeps feature addresses inside a DNS label', () => {
    const { webapp } = projectNames(parse({ slug: 'a'.repeat(SLUG_MAX_LENGTH) })())
    expect(`${webapp}-pr-99999`.length).toBeLessThanOrEqual(63)
  })
})
