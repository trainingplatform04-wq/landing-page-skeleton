/**
 * The GTM API has no "import container": `docs/analytics/gtm-container.json` (the export
 * docs/analytics/GTM.md §5 imports by hand) is turned into the API's create calls. Pure: the
 * mapping is unit-tested.
 */

interface Parameter {
  type: string
  key?: string
  value?: string
  list?: Parameter[]
  map?: Parameter[]
}

interface ExportedEntity {
  name: string
  type: string
  parameter?: Parameter[]
  notes?: string
}

interface ExportedTag extends ExportedEntity {
  firingTriggerId?: string[]
  tagFiringOption?: string
  consentSettings?: unknown
}

interface ExportedTrigger extends ExportedEntity {
  triggerId: string
  customEventFilter?: unknown
}

export interface ContainerExport {
  containerVersion: {
    tag?: ExportedTag[]
    trigger?: ExportedTrigger[]
    variable?: ExportedEntity[]
    builtInVariable?: { type: string }[]
  }
}

/** GTM's own "All Pages" trigger: the same id in every container, never created. */
export const ALL_PAGES_TRIGGER = '2147479553'
const MEASUREMENT_ID_PLACEHOLDER = 'G-XXXXXXXXXX'

function clean<T extends ExportedEntity>(entity: T, keep: (keyof T)[]): Partial<T> {
  const result: Partial<T> = {}
  for (const key of ['name', 'type', 'parameter', 'notes', ...keep] as (keyof T)[]) {
    if (entity[key] !== undefined) result[key] = entity[key]
  }
  return result
}

function withMeasurementId(parameters: Parameter[] | undefined, measurementId: string) {
  return parameters?.map((parameter) =>
    parameter.value === MEASUREMENT_ID_PLACEHOLDER
      ? { ...parameter, value: measurementId }
      : parameter,
  )
}

export interface GtmPlan {
  variables: Partial<ExportedEntity>[]
  triggers: { exportId: string; body: Partial<ExportedTrigger> }[]
  /** `firingTriggerId` still holds export ids: `tagBody` maps them once the triggers exist. */
  tags: Partial<ExportedTag>[]
  builtInVariableTypes: string[]
}

export function gtmPlan(container: ContainerExport, measurementId: string): GtmPlan {
  const version = container.containerVersion
  return {
    variables: (version.variable ?? []).map((variable) => ({
      ...clean(variable, []),
      parameter: withMeasurementId(variable.parameter, measurementId),
    })),
    triggers: (version.trigger ?? []).map((trigger) => ({
      exportId: trigger.triggerId,
      body: clean(trigger, ['customEventFilter']),
    })),
    tags: (version.tag ?? []).map((tag) =>
      clean(tag, ['firingTriggerId', 'tagFiringOption', 'consentSettings']),
    ),
    builtInVariableTypes: (version.builtInVariable ?? []).map(({ type }) => type),
  }
}

/** The tag with its triggers' new ids; the built-in All Pages trigger keeps its id. */
export function tagBody(
  tag: Partial<ExportedTag>,
  triggerIds: Record<string, string>,
): Partial<ExportedTag> {
  return {
    ...tag,
    firingTriggerId: (tag.firingTriggerId ?? []).map((id) => {
      if (id === ALL_PAGES_TRIGGER) return id
      const created = triggerIds[id]
      if (!created) throw new Error(`Tag "${tag.name}" fires on unknown trigger ${id}`)
      return created
    }),
  }
}

export interface WorkspaceEntities {
  variables: { name: string }[]
  triggers: { name: string; triggerId: string }[]
  tags: { name: string }[]
}

/**
 * What a rerun still has to create after a run stopped halfway (GTM refuses a second entity of the
 * same name): entities found by name are kept, and existing triggers keep their ids for the tags.
 */
export function remainingPlan(
  plan: GtmPlan,
  existing: WorkspaceEntities,
): GtmPlan & { triggerIds: Record<string, string> } {
  const has = (list: { name: string }[], name?: string) =>
    list.some((entity) => entity.name === name)
  const triggerIds: Record<string, string> = {}
  for (const trigger of plan.triggers) {
    const found = existing.triggers.find(({ name }) => name === trigger.body.name)
    if (found) triggerIds[trigger.exportId] = found.triggerId
  }
  return {
    variables: plan.variables.filter(({ name }) => !has(existing.variables, name)),
    triggers: plan.triggers.filter(({ exportId }) => !triggerIds[exportId]),
    tags: plan.tags.filter(({ name }) => !has(existing.tags, name)),
    builtInVariableTypes: plan.builtInVariableTypes,
    triggerIds,
  }
}
