/**
 * Which account every service is signed in with (D36). The preflight shows them, the owner
 * confirms or switches each one in Step 0, and the commands that create, deploy or delete
 * (`provision`, `emailjs`, `deploy`, `cleanup`) stop before any call when one differs from the
 * confirmed account. Lovable is an MCP connection, confirmed by the agent, not here.
 */
import type { Answers, ConfirmedAccounts } from './answers.ts'
import * as github from './github.ts'
import * as google from './google.ts'
import * as sanity from './sanity.ts'
import * as vercel from './vercel.ts'

export interface SignedInAccounts {
  github: string | null
  vercel: string | null
  sanity: { name: string; email: string } | null
  google: { gcloud: string | null; analytics: string | null }
}

export async function signedInAccounts(): Promise<SignedInAccounts> {
  return {
    github: github.authenticatedLogin() ?? null,
    vercel: vercel.signedInUser() ?? null,
    sanity: (await sanity.signedInUser()) ?? null,
    google: {
      gcloud: google.gcloudAccount() ?? null,
      analytics: (await google.analyticsAccount()) ?? null,
    },
  }
}

function same(confirmed: string, current: string | null | undefined): boolean {
  return current?.toLowerCase() === confirmed.toLowerCase()
}

/**
 * One line per service whose signed-in account is missing or differs from the confirmed one.
 * The analytics sign-in only counts for a project with analytics: nothing else uses it.
 */
export function accountMismatches(
  confirmed: ConfirmedAccounts,
  current: SignedInAccounts,
  analytics: boolean,
): string[] {
  const checks: [string, string, string | null | undefined][] = [
    ['GitHub', confirmed.github, current.github],
    ['Vercel', confirmed.vercel, current.vercel],
    ['Sanity', confirmed.sanity, current.sanity?.email],
    ['Google (gcloud)', confirmed.google.gcloud, current.google.gcloud],
  ]
  if (analytics) {
    checks.push(['Google (analytics)', confirmed.google.analytics ?? '', current.google.analytics])
  }
  return checks
    .filter(([, expected, actual]) => !same(expected, actual))
    .map(
      ([service, expected, actual]) =>
        `${service}: confirmed ${expected || 'none'}, signed in ${actual ? `as ${actual}` : 'with none'}`,
    )
}

/** Throws, before anything is created, when a service is not on the confirmed account. */
export async function assertConfirmedAccounts(answers: Answers): Promise<void> {
  const mismatches = accountMismatches(
    answers.accounts,
    await signedInAccounts(),
    answers.analytics,
  )
  if (mismatches.length) {
    throw new Error(
      `Not the accounts confirmed in Step 0, nothing was done:\n- ${mismatches.join('\n- ')}\nSwitch back, or confirm the accounts again (new-project.md Step 0).`,
    )
  }
}
