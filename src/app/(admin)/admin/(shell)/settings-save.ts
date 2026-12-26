import "server-only"
import { callApi } from "@/api/core/call"
import type { Ctx } from "@/api/core/context"
import { ApiError } from "@/api/core/errors"
import { areasCreate, areasDelete, areasList, areasUpdate } from "@/api/v1/areas/handlers"
import { settingsGet, settingsUpdate } from "@/api/v1/settings/handlers"
import { servicesList, servicesUpdate } from "@/api/v1/services/handlers"
import { LAST_ADMIN, peopleCreate, peopleDeactivate, peopleList, peopleUpdate, type PersonOut } from "@/api/v1/people/handlers"
import { emailProblem } from "@/lib/email-check"
import { TEXT_MAX, hasAnotherAdmin, hoursInOrder, hoursOf } from "@/lib/admin/people"
import type { AreaGroup, OrganizationSettings, Person, ServiceItem } from "@/lib/admin/types"
import { seasonPassProblem } from "@/lib/settings/season-windows"
import { cutoffDaysProblem } from "@/lib/portal/change-day"
import { COMPANY_WORDS, companyProblem, type CompanyField } from "@/lib/settings/company"
import { serviceAreaProblem } from "@/lib/settings/service-area"
import { messageProblems } from "../_screens/settings-messages"

// Settings Save: the screen holds the whole `OrganizationSettings` and sends it once. This turns the difference
// from what the API holds into the API's own calls: people.*, areas.* and one settings.update per changed section.
// The API's current values are read here, never taken from the client. The change log is written by the handlers
// themselves (settings.update for a section, people.* for a person), so a save logs exactly what it changed.

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const SECTIONS = ["windows", "bufferPercentEarly", "bufferPercentLate", "fallTownOrder", "springTownOrder", "messages", "billing", "seasonPass", "changeOnline", "company", "serviceArea"] as const

/** What would stop a save: said before anything is written, so a half-made area or a bad person row never half-saves. The same rules the reducers keep, run once more here. */
export function settingsProblems(after: OrganizationSettings): string[] {
  const problems: string[] = []
  if (after.people.length && !hasAnotherAdmin(after.people)) problems.push(LAST_ADMIN)
  for (const p of after.people) {
    const who = p.name.trim() || "the new person"
    if (!p.name.trim()) problems.push("Give every person a name before saving.")
    if (p.email && emailProblem(p.email)) problems.push(`${who}'s email doesn't look complete.`)
    if (p.workingDays.length === 0) problems.push(`Give ${who} at least one working day.`)
    if (!hoursInOrder(hoursOf(p).start, hoursOf(p).end)) problems.push(`${who}'s day ends after it starts.`)
    for (const [field, max] of Object.entries(TEXT_MAX) as [keyof typeof TEXT_MAX, number][])
      if ((p[field] ?? "").length > max) problems.push(`${who}'s ${field === "jobberUserId" ? "Jobber user" : field === "startAddress" ? "start point" : field === "calendarFeedUrl" ? "calendar sync" : field} is longer than ${max} characters.`)
  }
  problems.push(...messageProblems(after))
  const season = after.seasonPass ? seasonPassProblem(after.seasonPass) : null
  if (season) problems.push(season)
  const closed = after.changeOnline ? cutoffDaysProblem(after.changeOnline.closedDays) : null
  if (closed) problems.push(closed)
  if (after.company)
    for (const field of Object.keys(COMPANY_WORDS) as CompanyField[]) {
      if (after.company[field] === undefined) continue // the name in texts is there only when it is not the company name
      const problem = companyProblem(field, after.company[field])
      if (problem) problems.push(`${COMPANY_WORDS[field]}: ${problem}`)
    }
  const area = after.serviceArea ? serviceAreaProblem(after.serviceArea.zips) : null
  if (area) problems.push(area)
  for (const a of after.areas) if (a.towns.length === 0) problems.push(`Pick at least one town for ${a.name} before saving.`)
  const seen = new Map<string, string>()
  for (const a of after.areas)
    for (const t of a.towns) {
      const other = seen.get(t)
      if (other) problems.push(`${t} is in both ${other} and ${a.name}; a town belongs to one area.`)
      seen.set(t, a.name)
    }
  return problems
}

/** A person's fields as people.update takes them: null clears a text field. The initials travel with the name. */
const personFields = (p: Person) => ({
  name: p.name, initials: p.initials, email: p.email ?? null, phone: p.phone ?? null, role: p.role, truck: p.truck ?? null, jobberUserId: p.jobberUserId ?? null,
  workingDays: p.workingDays, capacityByKind: p.capacityByKind, seasonStart: p.seasonStart ?? null, seasonEnd: p.seasonEnd ?? null,
  hoursStart: p.hoursStart ?? null, hoursEnd: p.hoursEnd ?? null, startAddress: p.startAddress ?? null,
})
/** The Jobber calendar link travels only when one was typed (or taken away) on the screen: the API never hands the saved one back, so there is nothing to compare it with. */
const linkField = (p: Person) => (p.calendarFeedUrl === undefined ? {} : { calendarFeedUrl: p.calendarFeedUrl || null })
const apiFields = (p: PersonOut) => ({
  name: p.name, initials: p.initials, email: p.email, phone: p.phone, role: p.role, truck: p.truck, jobberUserId: p.jobberUserId,
  workingDays: p.workingDays, capacityByKind: p.capacityByKind, seasonStart: p.seasonStart, seasonEnd: p.seasonEnd, hoursStart: p.hoursStart, hoursEnd: p.hoursEnd,
  startAddress: p.startAddress ?? null,
})
/** One people.update, then a check that the row the API read back is the one sent: a save that did not take is an error the screen shows, never "Saved". */
async function updateOnePerson(ctx: Ctx, p: Person): Promise<void> {
  const now = await callApi(ctx, peopleUpdate, { id: p.id, ...personFields(p), ...linkField(p) })
  if (now.name !== p.name.trim()) throw new ApiError("conflict", `${p.name.trim()} was not saved. Reload the page and try again.`)
}
/** people.create takes no nulls: a field the person does not have is left out. */
const defined = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined)) as T

const SERVICE_FIELDS = ["name", "description", "price", "priceUnit", "includedZones", "extraZonePrice", "slotMinutes", "taxable", "active", "bookable", "quoteOnly", "bookableFrom", "bookableTo"] as const
/** The fields a service can have cleared: the screen holds null for them and the API takes null. */
const CLEARABLE = new Set<string>(["description", "bookableFrom", "bookableTo"])

/**
 * The catalogue's edits, one services.update per changed service with only the fields that changed (the checklist, a list of item labels, goes as `checklistTemplate`
 * when it differs from the one the API reads back). The rows to
 * compare with are the API's own, found by id (a row the API does not hold is ignored). A field the screen can
 * leave empty (a description, a price) is only sent when the screen holds a value for it: the API cannot clear a
 * price, and a cleared description goes as null.
 */
async function saveServices(ctx: Ctx, after: ServiceItem[]): Promise<void> {
  const have = new Map((await callApi(ctx, servicesList, {})).data.map((r) => [r.id, r]))
  for (const edited of after) {
    const row = edited.id ? have.get(edited.id) : undefined
    if (!row) continue
    const changes: Record<string, unknown> = {}
    for (const field of SERVICE_FIELDS) {
      const was = row[field]
      const now = CLEARABLE.has(field) ? (edited[field] ?? null) : edited[field]
      if (now === undefined || now === null) {
        if (CLEARABLE.has(field) && (was ?? null) !== null) changes[field] = null
      } else if (was !== now) changes[field] = now
    }
    if (edited.checklist && !same(row.checklist, [...edited.checklist])) changes.checklistTemplate = [...edited.checklist]
    if (Object.keys(changes).length) await callApi(ctx, servicesUpdate, { id: row.id, ...changes })
  }
}

/** Writes the difference between the API's settings and `after`, then the catalogue's edits; throws the API's own error on the first refusal. */
export async function saveSettings(ctx: Ctx, after: OrganizationSettings, services?: ServiceItem[]): Promise<void> {
  const problems = settingsProblems(after)
  if (problems.length) throw new ApiError("unprocessable", problems[0]!)
  const [people, areas, current] = await Promise.all([callApi(ctx, peopleList, { active: "true" }), callApi(ctx, areasList, {}), callApi(ctx, settingsGet, {})])

  // The API keeps one owner at every step, so whoever becomes an owner is written first (a brand-new owner is created
  // before anything else, then a promotion), then every other change, and whoever leaves goes last: a new owner plus
  // the old owner's demotion in one save succeeds in that order and in no other.
  const havePeople = new Map(people.data.map((p) => [p.id, p]))
  const created = after.people.filter((x) => !havePeople.has(x.id))
  const edited = after.people.filter((p) => havePeople.has(p.id) && (p.calendarFeedUrl !== undefined || !same(apiFields(havePeople.get(p.id)!), personFields(p))))
  const isAdmin = (p: Person) => p.role === "admin"
  const promoted = (p: Person) => isAdmin(p) && havePeople.get(p.id)!.role !== "admin"
  for (const p of created.filter(isAdmin)) await callApi(ctx, peopleCreate, defined({ ...personFields(p), ...linkField(p) }))
  for (const p of edited.filter(promoted)) await updateOnePerson(ctx, p)
  for (const p of edited.filter((x) => !promoted(x))) await updateOnePerson(ctx, p)
  for (const p of created.filter((x) => !isAdmin(x))) await callApi(ctx, peopleCreate, defined({ ...personFields(p), ...linkField(p) }))
  for (const id of havePeople.keys()) if (!after.people.some((p) => p.id === id)) await callApi(ctx, peopleDeactivate, { id })

  // A town can belong to one area at a time, so areas that give towns up are written before the ones that take them.
  const haveAreas = new Map(areas.data.map((a) => [a.id, a]))
  const gone = [...haveAreas.keys()].filter((id) => !after.areas.some((a) => a.id === id))
  const changed = after.areas.filter((a) => haveAreas.has(a.id) && !same({ name: haveAreas.get(a.id)!.name, towns: haveAreas.get(a.id)!.towns }, { name: a.name, towns: a.towns }))
  const shrinks = (a: AreaGroup) => a.towns.every((t) => haveAreas.get(a.id)!.towns.includes(t))
  for (const a of changed.filter(shrinks)) await callApi(ctx, areasUpdate, { id: a.id, name: a.name, towns: a.towns })
  for (const id of gone) await callApi(ctx, areasDelete, { id })
  for (const a of changed.filter((x) => !shrinks(x))) await callApi(ctx, areasUpdate, { id: a.id, name: a.name, towns: a.towns })
  for (const a of after.areas.filter((x) => !haveAreas.has(x.id))) await callApi(ctx, areasCreate, { name: a.name, towns: a.towns, springOrder: 0, fallOrder: 0 })

  // A save from data that carries no billing settings (the fixtures) leaves them as they are.
  for (const section of SECTIONS) if (after[section] !== undefined && !same(current[section], after[section])) await callApi(ctx, settingsUpdate, { section, value: after[section] })
  if (services) await saveServices(ctx, services)
}
