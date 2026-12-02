import { describe, expect, it } from 'vitest'

import {
  corsOrigins,
  emailjsEnvRows,
  githubVariables,
  missingRows,
  studioEnvRows,
  webappEnvRows,
} from './plan'

const URLS = {
  productionWebapp: 'https://acme-webapp.vercel.app',
  productionStudio: 'https://acme-studio.vercel.app',
  developmentWebapp: 'https://acme-webapp-develop.vercel.app',
  developmentStudio: 'https://acme-studio-develop.vercel.app',
}

const INPUT = {
  sanityProjectId: 'abc123',
  siteName: 'Acme',
  productionUrl: URLS.productionWebapp,
  developmentUrl: URLS.developmentWebapp,
  gtmId: 'GTM-TEST',
  emailjs: { serviceId: 's', templateId: 't', publicKey: 'k' },
}

const valueOf = (
  rows: ReturnType<typeof webappEnvRows>,
  key: string,
  gitBranch?: string,
  target = 'preview',
) =>
  rows.find(
    (row) => row.key === key && row.target.includes(target as never) && row.gitBranch === gitBranch,
  )?.value

describe('webappEnvRows (DEPLOYMENT.md §3.2)', () => {
  const rows = webappEnvRows(INPUT)

  it('has every key in the four environments', () => {
    expect(rows).toHaveLength(9 * 4)
    expect(rows.every((row) => row.type === 'encrypted')).toBe(true)
  })

  it('uses production values only in production', () => {
    expect(valueOf(rows, 'NUXT_PUBLIC_SANITY_DATASET', undefined, 'production')).toBe('production')
    expect(valueOf(rows, 'NUXT_SITE_ENV', undefined, 'production')).toBe('production')
    expect(valueOf(rows, 'NUXT_PUBLIC_SITE_URL', undefined, 'production')).toBe(
      URLS.productionWebapp,
    )
  })

  it('separates Development (develop) from Feature (all branches) and Local', () => {
    expect(valueOf(rows, 'NUXT_SITE_ENV', 'develop')).toBe('development')
    expect(valueOf(rows, 'NUXT_SITE_ENV')).toBe('feature')
    expect(valueOf(rows, 'NUXT_SITE_ENV', undefined, 'development')).toBe('local')
    expect(valueOf(rows, 'NUXT_PUBLIC_SITE_URL', undefined, 'development')).toBe(
      'http://localhost:3000',
    )
    expect(valueOf(rows, 'NUXT_PUBLIC_SANITY_DATASET', 'develop')).toBe('development')
  })

  it('leaves empty optional values out (Vercel refuses them, absent reads as empty)', () => {
    const withoutOptional = webappEnvRows({
      ...INPUT,
      gtmId: '',
      emailjs: { serviceId: '', templateId: '', publicKey: '' },
    })
    expect(withoutOptional).toHaveLength(5 * 4)
    expect(
      withoutOptional.some((row) => row.key.includes('EMAILJS') || row.key.includes('GTM')),
    ).toBe(false)
  })
})

describe('studioEnvRows (DEPLOYMENT.md §4.2)', () => {
  it('has the three keys in the four environments', () => {
    const rows = studioEnvRows('abc123')
    expect(rows).toHaveLength(3 * 4)
    expect(valueOf(rows, 'SANITY_STUDIO_DATASET', undefined, 'production')).toBe('production')
  })
})

describe('emailjsEnvRows', () => {
  it('writes the same three values everywhere', () => {
    expect(
      emailjsEnvRows(INPUT.emailjs)
        .map(({ value }) => value)
        .sort(),
    ).toEqual([...Array(4).fill('k'), ...Array(4).fill('s'), ...Array(4).fill('t')])
  })
})

describe('missingRows', () => {
  it('adds only rows the project lacks, by key, target and branch', () => {
    const wanted = studioEnvRows('abc123')
    const existing = [
      { key: 'SANITY_STUDIO_PROJECT_ID', target: ['production'] },
      { key: 'NUXT_SITE_ENV', target: ['preview'], gitBranch: 'develop' },
      { key: 'NUXT_SITE_ENV', target: 'development' },
    ]
    const missing = missingRows(wanted, existing)
    expect(missing).toHaveLength(12 - 3)
    expect(missing.some((row) => row.key === 'NUXT_SITE_ENV' && row.gitBranch === 'develop')).toBe(
      false,
    )
    expect(
      missing.some(
        (row) => row.key === 'NUXT_SITE_ENV' && row.target[0] === 'preview' && !row.gitBranch,
      ),
    ).toBe(true)
  })
})

describe('githubVariables (DEPLOYMENT.md §6.3)', () => {
  it('names the seven variables', () => {
    expect(
      Object.keys(
        githubVariables({ orgId: 'o', webappProjectId: 'w', studioProjectId: 's' }, URLS),
      ),
    ).toEqual([
      'VERCEL_ORG_ID',
      'VERCEL_WEBAPP_PROJECT_ID',
      'VERCEL_STUDIO_PROJECT_ID',
      'PRODUCTION_WEBAPP_URL',
      'PRODUCTION_STUDIO_URL',
      'DEVELOPMENT_WEBAPP_URL',
      'DEVELOPMENT_STUDIO_URL',
    ])
  })
})

describe('corsOrigins (DEPLOYMENT.md §2.3)', () => {
  const origins = corsOrigins('acme-webapp', URLS)

  it('has one wildcard, anchored to the project and without credentials', () => {
    const wildcards = origins.filter(({ origin }) => origin.includes('*'))
    expect(wildcards).toEqual([{ origin: 'https://acme-webapp-*.vercel.app', credentials: false }])
  })

  it('gives credentials to the Studio origins only', () => {
    expect(origins.filter(({ credentials }) => credentials).map(({ origin }) => origin)).toEqual([
      'http://localhost:3333',
      URLS.productionStudio,
      URLS.developmentStudio,
    ])
  })
})
