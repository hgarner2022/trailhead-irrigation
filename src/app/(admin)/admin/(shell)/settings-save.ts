import "server-only"
import { callApi } from "@/api/core/call"
import type { Ctx } from "@/api/core/context"
import { ApiError } from "@/api/core/errors"
import { areasCreate, areasDelete, areasList, areasUpdate } from "@/api/v1/areas/handlers"
import { settingsGet, settingsUpdate } from "@/api/v1/settings/handlers"
import { servicesCreate, servicesList, servicesUpdate } from "@/api/v1/services/handlers"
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
/**
 * What the Settings page was read with, when the screen sends it (`SettingsScreen`'s `seen`). The screen holds every section, person and service and Save sends them all, so
 * without it a page opened before somebody else's change wrote the old values back over theirs (a person's own Profile edit, a section saved on another device, a person
 * added since, who was removed). With it, only what differs from what the page was read with is written. Absent (the fixtures, an older caller), everything that differs
 * from the API is written, as before.
 */
export interface SeenSettings {
  settings: OrganizationSettings
  services?: ServiceItem[]
}

/** One people.update, then a check that the row the API read back is the one sent: a save that did not take is an error the screen shows, never "Saved". With `was` (the person as the page was read), only the fields changed on the screen travel. */
async function updateOnePerson(ctx: Ctx, p: Person, was?: Person): Promise<void> {
  const fields = personFields(p)
  const old = was ? personFields(was) : null
  const sent = old ? (Object.fromEntries(Object.entries(fields).filter(([k, v]) => !same(old[k as keyof typeof old], v))) as Partial<typeof fields>) : fields
  const now = await callApi(ctx, peopleUpdate, { id: p.id, ...sent, ...linkField(p) })
  // a name this save did not send may have been changed elsewhere since the page was read: that is not this save failing
  if ("name" in sent && now.name !== p.name.trim()) throw new ApiError("conflict", `${p.name.trim()} was not saved. Reload the page and try again.`)
}
/** people.create takes no nulls: a field the person does not have is left out. */
const defined = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined)) as T

const SERVICE_FIELDS = ["name", "description", "price", "priceUnit", "includedZones", "extraZonePrice", "slotMinutes", "taxable", "active", "bookable", "quoteOnly", "bookableFrom", "bookableTo"] as const
/** The fields a service can have cleared: the screen holds null for them and the API takes null. */
const CLEARABLE = new Set<string>(["description", "bookableFrom", "bookableTo"])

/**
 * The catalogue's edits, one services.update per changed service with only the fields that changed (the checklist, a list of item labels, goes as `checklistTemplate`
 * when it differs from the one the API reads back). The rows to
 * compare with are the API's own, found by id (a row with an id the API does not hold is ignored; a row with no id is a service added on the screen and is made through services.create). A field the screen can
 * leave empty (a description, a price) is only sent when the screen holds a value for it: the API cannot clear a
 * price, and a cleared description goes as null.
 */
async function saveServices(ctx: Ctx, after: ServiceItem[], seen?: ServiceItem[]): Promise<void> {
  const rows = (await callApi(ctx, servicesList, {})).data
  const have = new Map(rows.map((r) => [r.id, r]))
  // the service as the page was read: a field the screen did not change is not written over what the API holds now
  const was = new Map((seen ?? []).flatMap((x) => (x.id ? [[x.id, x] as const] : [])))
  const untouched = (id: string, field: (typeof SERVICE_FIELDS)[number] | "checklist", now: unknown) => {
    const old = was.get(id)
    if (!old || (field === "checklist" && old.checklist === undefined)) return false
    return same(CLEARABLE.has(field) ? (old[field] ?? null) : old[field], field === "checklist" ? now : CLEARABLE.has(field) ? (now ?? null) : now)
  }
  const keys = new Set(rows.map((r) => r.key))
  for (const edited of after) {
    // A service added on the screen has no row: it is made first, then its checklist, which services.create does not take.
    if (!edited.id) {
      const made = await callApi(ctx, servicesCreate, newServiceInput(edited, keys))
      keys.add(made.key)
      if (edited.checklist?.length) await callApi(ctx, servicesUpdate, { id: made.id, checklistTemplate: [...edited.checklist] })
      continue
    }
    const row = have.get(edited.id)
    if (!row) continue
    const changes: Record<string, unknown> = {}
    for (const field of SERVICE_FIELDS) {
      const was = row[field]
      const now = CLEARABLE.has(field) ? (edited[field] ?? null) : edited[field]
      if (untouched(row.id, field, now)) continue
      if (now === undefined || now === null) {
        if (CLEARABLE.has(field) && (was ?? null) !== null) changes[field] = null
      } else if (was !== now) changes[field] = now
    }
    if (edited.checklist && !untouched(row.id, "checklist", [...edited.checklist]) && !same(row.checklist, [...edited.checklist])) changes.checklistTemplate = [...edited.checklist]
    if (Object.keys(changes).length) await callApi(ctx, servicesUpdate, { id: row.id, ...changes })
  }
}

/**
 * A key for a service added in Settings, made from its name ("Drip check" is "drip-check") and never one in use. It never ends in a number, because New job folds
 * keys that differ only by a trailing number into one service (the zone bands, "turn-on-8").
 */
export function newServiceKey(name: string, taken: ReadonlySet<string>): string {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 32)
  const base = /^[a-z0-9-]{2,}$/.test(slug) ? slug : "service"
  const safe = /\d$/.test(base) ? `${base}-x` : base
  if (!taken.has(safe)) return safe
  for (let i = 0; i < 26 * 26; i++) {
    const key = `${safe}-${String.fromCharCode(97 + Math.floor(i / 26))}${String.fromCharCode(97 + (i % 26))}`
    if (!taken.has(key)) return key
  }
  throw new ApiError("conflict", "Give the new service another name.")
}

/**
 * What services.create takes for a service added on the screen. Its kind is "other", the one kind with no season, no zone bands and no line name of its own, so the
 * service is sold under its own name and nothing keyed on a kind (the Season Pass, the website's prices, the booking form's cards) reads it. A new service has no
 * zone rule.
 */
function newServiceInput(edited: ServiceItem, taken: ReadonlySet<string>) {
  const name = edited.name.trim()
  if (!name) throw new ApiError("unprocessable", "Give the new service a name before saving.")
  return {
    key: newServiceKey(name, taken), name, kind: "other" as const, slotMinutes: edited.slotMinutes,
    bookable: edited.bookable ?? false, quoteOnly: edited.quoteOnly ?? false, taxable: edited.taxable ?? false, active: edited.active ?? true, priceUnit: edited.priceUnit ?? ("fixed" as const),
    ...(edited.description ? { description: edited.description } : {}),
    ...(edited.price !== undefined ? { price: edited.price } : {}),
    ...(edited.bookableFrom ? { bookableFrom: edited.bookableFrom } : {}),
    ...(edited.bookableTo ? { bookableTo: edited.bookableTo } : {}),
  }
}

/** Writes the difference between the API's settings and `after`, then the catalogue's edits; throws the API's own error on the first refusal. With `seen`, only what the screen itself changed (`SeenSettings`). */
export async function saveSettings(ctx: Ctx, after: OrganizationSettings, services?: ServiceItem[], seen?: SeenSettings): Promise<void> {
  const problems = settingsProblems(after)
  if (problems.length) throw new ApiError("unprocessable", problems[0]!)
  const [people, areas, current] = await Promise.all([callApi(ctx, peopleList, { active: "true" }), callApi(ctx, areasList, {}), callApi(ctx, settingsGet, {})])

  // The API keeps one owner at every step, so whoever becomes an owner is written first (a brand-new owner is created
  // before anything else, then a promotion), then every other change, and whoever leaves goes last: a new owner plus
  // the old owner's demotion in one save succeeds in that order and in no other.
  const havePeople = new Map(people.data.map((p) => [p.id, p]))
  const seenPeople = seen ? new Map(seen.settings.people.map((p) => [p.id, p])) : null
  // the person as the page was read, and whether the screen changed them
  const wasPerson = (p: Person) => seenPeople?.get(p.id)
  const touched = (p: Person) => !wasPerson(p) || !same(personFields(wasPerson(p)!), personFields(p))
  // a person the page was read with who has since been removed elsewhere is not made again
  const created = after.people.filter((x) => !havePeople.has(x.id) && !seenPeople?.has(x.id))
  const edited = after.people.filter((p) => havePeople.has(p.id) && (p.calendarFeedUrl !== undefined || (touched(p) && !same(apiFields(havePeople.get(p.id)!), personFields(p)))))
  const isAdmin = (p: Person) => p.role === "admin"
  const promoted = (p: Person) => isAdmin(p) && havePeople.get(p.id)!.role !== "admin"
  for (const p of created.filter(isAdmin)) await callApi(ctx, peopleCreate, defined({ ...personFields(p), ...linkField(p) }))
  for (const p of edited.filter(promoted)) await updateOnePerson(ctx, p, wasPerson(p))
  for (const p of edited.filter((x) => !promoted(x))) await updateOnePerson(ctx, p, wasPerson(p))
  for (const p of created.filter((x) => !isAdmin(x))) await callApi(ctx, peopleCreate, defined({ ...personFields(p), ...linkField(p) }))
  // a person added elsewhere since the page was read is not on the screen, and is not removed for it
  for (const id of havePeople.keys()) if (!after.people.some((p) => p.id === id) && (!seenPeople || seenPeople.has(id))) await callApi(ctx, peopleDeactivate, { id })

  // A town can belong to one area at a time, so areas that give towns up are written before the ones that take them.
  const haveAreas = new Map(areas.data.map((a) => [a.id, a]))
  const seenAreas = seen ? new Map(seen.settings.areas.map((a) => [a.id, a])) : null
  const areaTouched = (a: AreaGroup) => !seenAreas?.has(a.id) || !same({ name: seenAreas.get(a.id)!.name, towns: seenAreas.get(a.id)!.towns }, { name: a.name, towns: a.towns })
  const gone = [...haveAreas.keys()].filter((id) => !after.areas.some((a) => a.id === id) && (!seenAreas || seenAreas.has(id)))
  const changed = after.areas.filter((a) => haveAreas.has(a.id) && areaTouched(a) && !same({ name: haveAreas.get(a.id)!.name, towns: haveAreas.get(a.id)!.towns }, { name: a.name, towns: a.towns }))
  const shrinks = (a: AreaGroup) => a.towns.every((t) => haveAreas.get(a.id)!.towns.includes(t))
  for (const a of changed.filter(shrinks)) await callApi(ctx, areasUpdate, { id: a.id, name: a.name, towns: a.towns })
  for (const id of gone) await callApi(ctx, areasDelete, { id })
  for (const a of changed.filter((x) => !shrinks(x))) await callApi(ctx, areasUpdate, { id: a.id, name: a.name, towns: a.towns })
  for (const a of after.areas.filter((x) => !haveAreas.has(x.id) && !seenAreas?.has(x.id))) await callApi(ctx, areasCreate, { name: a.name, towns: a.towns, springOrder: 0, fallOrder: 0 })

  // A save from data that carries no billing settings (the fixtures) leaves them as they are.
  // A section the screen did not change keeps what the API holds now. One the page was read without (billing before its first save) is compared with the API alone, as before.
  const sectionTouched = (section: (typeof SECTIONS)[number]) => !seen || seen.settings[section] === undefined || !same(seen.settings[section], after[section])
  for (const section of SECTIONS) if (after[section] !== undefined && sectionTouched(section) && !same(current[section], after[section])) await callApi(ctx, settingsUpdate, { section, value: after[section] })
  if (services) await saveServices(ctx, services, seen?.services)
}
