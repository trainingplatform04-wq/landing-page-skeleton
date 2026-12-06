/**
 * Which account every service is signed in with (D36). The preflight shows them, the owner
 * confirms or switches each one in Step 0, and the commands that create, deploy or delete
 * (`provision`, `emailjs`, `deploy`, `cleanup`) stop before any call when one differs from the
 * confirmed account, or when the client's email or an editor's is one of the owner's own (D24).
 * Lovable is an MCP connection, confirmed by the agent, not here; a Claude Design canvas is in the
 * session's own Claude account.
 */
import type { Answers, ConfirmedAccounts } from './answers.ts'
import { ownAccountEmails } from './answers.ts'
import * as github from './github.ts'
import * as google from './google.ts'
import * as sanity from './sanity.ts'
import * as vercel from './vercel.ts'

export interface SignedInAccounts {
  github: string | null
  vercel: string | null
  sanity: { name: string; email: string } | null
  google: { gcloud: string | null; analytics: string | null }
  /** Every email of these accounts, lower case: never the client's (D24). */
  emails: string[]
}

export async function signedInAccounts(): Promise<SignedInAccounts> {
  const sanityUser = (await sanity.signedInUser()) ?? null
  const gcloud = google.gcloudAccount() ?? null
  const analytics = (await google.analyticsAccount()) ?? null
  const emails = [
    ...github.accountEmails(),
    vercel.signedInEmail(),
    sanityUser?.email,
    gcloud,
    analytics,
  ]
  return {
    github: github.authenticatedLogin() ?? null,
    vercel: vercel.signedInUser() ?? null,
    sanity: sanityUser,
    google: { gcloud, analytics },
    emails: [
      ...new Set(
        emails.filter((email): email is string => Boolean(email)).map((e) => e.toLowerCase()),
      ),
    ],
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

/** The client's email and the editors' that are one of the owner's own accounts (D24). */
export function ownEmailsInvited(answers: Answers, current: SignedInAccounts): string[] {
  const own = ownAccountEmails(answers.accounts)
  for (const email of current.emails) own.add(email.toLowerCase())
  return [answers.clientEmail, ...answers.editors].filter((email) => own.has(email.toLowerCase()))
}

/**
 * Throws, before anything is created, when a service is not on the confirmed account or when the
 * client's email is one of the owner's own.
 */
export async function assertConfirmedAccounts(answers: Answers): Promise<void> {
  const current = await signedInAccounts()
  const mismatches = accountMismatches(answers.accounts, current, answers.analytics)
  if (mismatches.length) {
    throw new Error(
      `Not the accounts confirmed in Step 0, nothing was done:\n- ${mismatches.join('\n- ')}\nSwitch back, or confirm the accounts again (new-project.md Step 0).`,
    )
  }
  const own = ownEmailsInvited(answers, current)
  if (own.length) {
    throw new Error(
      `Your own account, not the client's, nothing was done: ${own.join(', ')}\nThe client's email is always another one (new-project.md Step 1).`,
    )
  }
}
