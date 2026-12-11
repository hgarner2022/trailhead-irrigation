/**
 * The checklist template edit (`service.checklist_template`, docs/DATA_MODEL.md; saved by `settings-save.ts` through `services.update`). The Services tab edits one service's list of
 * item labels; a service stored as zone bands shares one list, so an edit is written to every band row and logged once in the service's name. Pure
 * list moves (`addItem`, `renameItem`, `moveItem`, `removeItem`) feed `setChecklist`, which trims, drops blanks and duplicates, refuses a label over
 * 80 characters or a list over 30 items, and logs nothing when the list did not change. A visit copies the template the first time its checklist is opened (or at Mark complete), so none of this changes a visit that has its copy.
 */
import { cleanTemplate, MAX_ITEMS, MAX_LABEL, templateProblem } from "@/lib/checklist/rules"
import { record, type Actor, type SettingsState } from "./settings-model"
import type { ServiceGroup } from "./settings-services"

export { MAX_ITEMS, MAX_LABEL }

export const checklistOf = (group: ServiceGroup): readonly string[] => group.rows[0]?.checklist ?? []

export const addItem = (items: readonly string[], label: string): string[] => [...items, label]
export const renameItem = (items: readonly string[], at: number, label: string): string[] => items.map((x, i) => (i === at ? label : x))
export const removeItem = (items: readonly string[], at: number): string[] => items.filter((_, i) => i !== at)
export function moveItem(items: readonly string[], at: number, by: -1 | 1): string[] {
  const to = at + by
  if (to < 0 || to >= items.length) return [...items]
  const next = [...items]
  next[at] = items[to]!
  next[to] = items[at]!
  return next
}

const count = (n: number) => (n === 0 ? "None" : n === 1 ? "1 item" : `${n} items`)
/** The log line's values: the counts when an item was added or removed, else the words (a rename or a reorder). */
const words = (items: readonly string[]) => (items.length ? items.join(" · ") : "None")

/** Set the checklist of a service (every band row of the group). Returns the state it was given when the list is refused or unchanged. */
export function setChecklist(state: SettingsState, group: ServiceGroup, raw: readonly string[], actor: Actor): SettingsState {
  const items = cleanTemplate(raw)
  if (templateProblem(items)) return state
  const keys = new Set(group.rows.map((r) => r.key))
  const was = state.services.find((s) => keys.has(s.key))?.checklist ?? []
  if (words(was) === words(items)) return state
  const services = state.services.map((s) => (keys.has(s.key) ? { ...s, checklist: items } : s))
  const sizes = was.length !== items.length
  return record({ ...state, services }, actor, `${group.name} checklist`, sizes ? count(was.length) : words(was), sizes ? count(items.length) : words(items), state.settings)
}
