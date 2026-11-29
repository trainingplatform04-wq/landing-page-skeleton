import { describe, expect, it } from 'vitest'

import { parseEnv, setEnvValue } from './env'

const EXAMPLE = [
  '# A comment',
  'NUXT_PUBLIC_SANITY_PROJECT_ID=',
  'NUXT_SITE_ENV=local',
  '# NUXT_PUBLIC_SITE_NAME=Landing Page',
  '',
].join('\n')

describe('parseEnv', () => {
  it('reads keys, empty values included, and skips comments', () => {
    expect(parseEnv(EXAMPLE)).toEqual({ NUXT_PUBLIC_SANITY_PROJECT_ID: '', NUXT_SITE_ENV: 'local' })
  })

  it('reads Windows line endings', () => {
    expect(parseEnv('A=1\r\nB=2\r\n')).toEqual({ A: '1', B: '2' })
  })
})

describe('setEnvValue', () => {
  it('replaces an existing line', () => {
    expect(parseEnv(setEnvValue(EXAMPLE, 'NUXT_PUBLIC_SANITY_PROJECT_ID', 'abc'))).toMatchObject({
      NUXT_PUBLIC_SANITY_PROJECT_ID: 'abc',
    })
  })

  it('uncomments a commented-out key', () => {
    const text = setEnvValue(EXAMPLE, 'NUXT_PUBLIC_SITE_NAME', 'Acme')
    expect(text).toContain('\nNUXT_PUBLIC_SITE_NAME=Acme')
    expect(text).not.toContain('# NUXT_PUBLIC_SITE_NAME')
  })

  it('writes a value with $ patterns unchanged', () => {
    expect(parseEnv(setEnvValue(EXAMPLE, 'NUXT_SITE_ENV', 'a$&b$1'))).toMatchObject({
      NUXT_SITE_ENV: 'a$&b$1',
    })
  })

  it('appends a new key with one line break', () => {
    expect(setEnvValue('A=1\n\n', 'B', '2')).toBe('A=1\nB=2\n')
  })
})
