import { describe, expect, it } from 'vitest'

import type { SignedInAccounts } from './accounts'
import { accountMismatches } from './accounts'
import type { ConfirmedAccounts } from './answers'

const CONFIRMED: ConfirmedAccounts = {
  github: 'owner',
  vercel: 'owner-1234',
  sanity: 'owner@example.com',
  google: { gcloud: 'owner@example.com', analytics: 'owner@example.com' },
}

const SIGNED_IN: SignedInAccounts = {
  github: 'owner',
  vercel: 'owner-1234',
  sanity: { name: 'Owner', email: 'Owner@Example.com' },
  google: { gcloud: 'owner@example.com', analytics: 'owner@example.com' },
}

describe('accountMismatches', () => {
  it('passes when every service is on the confirmed account (emails ignore case)', () => {
    expect(accountMismatches(CONFIRMED, SIGNED_IN, true)).toEqual([])
  })

  it('names a service signed in with another account', () => {
    const current = { ...SIGNED_IN, sanity: { name: 'Other', email: 'other@example.com' } }
    expect(accountMismatches(CONFIRMED, current, false)).toEqual([
      'Sanity: confirmed owner@example.com, signed in as other@example.com',
    ])
  })

  it('names a service signed out', () => {
    expect(accountMismatches(CONFIRMED, { ...SIGNED_IN, vercel: null }, false)).toEqual([
      'Vercel: confirmed owner-1234, signed in with none',
    ])
  })

  it('checks the analytics sign-in only for a project with analytics', () => {
    const current = { ...SIGNED_IN, google: { gcloud: 'owner@example.com', analytics: null } }
    expect(accountMismatches(CONFIRMED, current, false)).toEqual([])
    expect(accountMismatches(CONFIRMED, current, true)).toEqual([
      'Google (analytics): confirmed owner@example.com, signed in with none',
    ])
  })

  it('ignores a null analytics confirmation for a project without analytics', () => {
    const confirmed = { ...CONFIRMED, google: { gcloud: 'owner@example.com', analytics: null } }
    expect(accountMismatches(confirmed, SIGNED_IN, false)).toEqual([])
  })
})
