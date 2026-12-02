import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

import type { ContainerExport } from './gtm'
import { ALL_PAGES_TRIGGER, gtmPlan, remainingPlan, tagBody } from './gtm'

const ROOT = fileURLToPath(new URL('../..', import.meta.url))
const container = JSON.parse(
  readFileSync(join(ROOT, 'docs/analytics/gtm-container.json'), 'utf8'),
) as ContainerExport
const plan = gtmPlan(container, 'G-TEST123')

describe('gtmPlan (docs/analytics/gtm-container.json)', () => {
  it('creates every variable, trigger and tag of the export', () => {
    const version = container.containerVersion
    expect(plan.variables).toHaveLength(version.variable?.length ?? 0)
    expect(plan.triggers).toHaveLength(version.trigger?.length ?? 0)
    expect(plan.tags).toHaveLength(version.tag?.length ?? 0)
  })

  it('fills the measurement id', () => {
    const measurement = plan.variables.find(({ name }) => name === 'GA4 measurement ID')
    expect(measurement?.parameter?.[0]?.value).toBe('G-TEST123')
    expect(JSON.stringify(plan)).not.toContain('G-XXXXXXXXXX')
  })

  it('sends no export ids, paths or fingerprints', () => {
    const json = JSON.stringify([
      ...plan.variables,
      ...plan.triggers.map(({ body }) => body),
      ...plan.tags,
    ])
    expect(json).not.toMatch(
      /"(accountId|containerId|tagId|variableId|triggerId|fingerprint|path)":/,
    )
  })

  it('keeps every tag behind the analytics_storage consent', () => {
    for (const tag of plan.tags)
      expect(JSON.stringify(tag.consentSettings)).toContain('analytics_storage')
  })
})

describe('tagBody', () => {
  const triggerIds = Object.fromEntries(
    plan.triggers.map(({ exportId }, index) => [exportId, `n${index}`]),
  )

  it('maps export trigger ids to the created ones, All Pages unchanged', () => {
    const bodies = plan.tags.map((tag) => tagBody(tag, triggerIds))
    const fired = bodies.flatMap(({ firingTriggerId }) => firingTriggerId ?? [])
    expect(fired).toContain(ALL_PAGES_TRIGGER)
    expect(fired.filter((id) => id !== ALL_PAGES_TRIGGER).every((id) => id.startsWith('n'))).toBe(
      true,
    )
  })

  it('refuses a tag firing on an unknown trigger', () => {
    expect(() => tagBody({ name: 'x', firingTriggerId: ['404'] }, {})).toThrow(/unknown trigger/)
  })
})

describe('remainingPlan (a rerun after a stop halfway)', () => {
  it('creates everything in an empty workspace', () => {
    const rest = remainingPlan(plan, { variables: [], triggers: [], tags: [] })
    expect(rest.variables).toHaveLength(plan.variables.length)
    expect(rest.triggers).toHaveLength(plan.triggers.length)
    expect(rest.tags).toHaveLength(plan.tags.length)
    expect(rest.triggerIds).toEqual({})
  })

  it('skips what exists by name and reuses the existing trigger ids', () => {
    const [firstTrigger] = plan.triggers
    const rest = remainingPlan(plan, {
      variables: [{ name: 'GA4 measurement ID' }],
      triggers: [{ name: firstTrigger!.body.name!, triggerId: '77' }],
      tags: [{ name: 'Google tag - GA4' }],
    })
    expect(rest.variables.map(({ name }) => name)).not.toContain('GA4 measurement ID')
    expect(rest.triggers.map(({ exportId }) => exportId)).not.toContain(firstTrigger!.exportId)
    expect(rest.triggerIds).toEqual({ [firstTrigger!.exportId]: '77' })
    expect(rest.tags.map(({ name }) => name)).not.toContain('Google tag - GA4')
    expect(() =>
      rest.tags.map((tag) =>
        tagBody(tag, {
          ...Object.fromEntries(rest.triggers.map(({ exportId }) => [exportId, `new-${exportId}`])),
          ...rest.triggerIds,
        }),
      ),
    ).not.toThrow()
  })
})
