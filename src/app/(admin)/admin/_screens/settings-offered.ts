/**
 * Settings, Services: the pure rules of the redesigned entry (docs/plans/2026-12-26-settings-services-research.md; the owner, Dec 26 2026: "I don't understand what
 * active and online and all these things are"). It changes no data shape: "Where it is offered" is ONE reading of the three flags a service row has (`active`,
 * `bookable`, `quoteOnly`) and writes them through the same reducers as before (`setGroupField`), so a Save sends `services.update` exactly what the old Online
 * select and Active box sent. A service added here has no row until Save (`saveServices` makes it through `services.create`, kind "other").
 */
import type { ServiceItem } from "@/lib/admin/types"
import { PRICE_AT_VISIT, bookingCatalogue, lengthWords, shortLength, type ServiceEntry } from "@/lib/booking/services"
import { priceRuleWords, type ServiceDef } from "@/lib/services"
import { windowWords } from "@/lib/services-window"
import { LEADING, serviceGroupId } from "./new-job-model"
import { priceIsFixed, record, type Actor, type SettingsState } from "./settings-model"
import { setGroupField, type ServiceGroup } from "./settings-services"

/** Where a service is offered: the one choice that replaces the live screen's "Online" select and "Active" box. */
export type Offered = "book" | "quote" | "office" | "none"
export const OFFERED: readonly Offered[] = ["book", "quote", "office", "none"]

/** The choice's words in the select. */
export const OFFERED_WORDS: Record<Offered, string> = {
  book: "Customers book it online",
  quote: "Customers ask for a quote online",
  office: "Office only",
  none: "Not offered",
}
/** What the choice means, under the select. */
export const OFFERED_HINTS: Record<Offered, string> = {
  book: "It is on the booking form with its price. A customer picks a day and time.",
  quote: "A customer can ask for it online. Nothing is booked until you send a quote.",
  office: "Customers do not see it online. You can still add it to a job or a quote.",
  none: "Nobody can book it or add it to a new job. Past jobs and invoices keep it.",
}
/** The closed row's one status. */
export const OFFERED_STATUS: Record<Offered, string> = { book: "Book online", quote: "Quote online", office: "Office only", none: "Not offered" }

/**
 * The reading of the three flags, the same order `onlineModeOf` uses (src/lib/services.ts): a deactivated row is Not offered whatever else it holds, then
 * We quote wins over Book a day, and a row that is neither is Office only.
 *   active  bookable  quoteOnly   reads
 *   true    true      false       book
 *   true    false     true        quote
 *   true    false     false       office
 *   false   any       any         none
 *   true    true      true        quote   (an old row with both on; the API refuses to make one, and this reading is the live one)
 */
export function offeredOf(s: Pick<ServiceItem, "active" | "bookable" | "quoteOnly">): Offered {
  if (s.active === false) return "none"
  if (s.quoteOnly) return "quote"
  return s.bookable === false ? "office" : "book"
}

/**
 * The choice written through the live reducers, so the log lines and the Save are the live screen's own ("<name> active", "<name> online"). Not offered only
 * turns `active` off, as the live Active box does (services.update then clears `bookable` itself and leaves `quoteOnly`); any other choice turns `active` on
 * and sets the live Online value (Book a day, We quote, Off).
 */
export function setOffered(state: SettingsState, group: ServiceGroup, to: Offered, actor: Actor): SettingsState {
  if (to === "none") return setGroupField(state, group, "active", false, actor)
  const online = to === "book" ? "book" : to === "quote" ? "quote" : "off"
  const live = (s: SettingsState): ServiceGroup => ({ ...group, rows: group.rows.map((r) => s.services.find((x) => x.key === r.key) ?? r) })
  const activated = setGroupField(state, group, "active", true, actor)
  return setGroupField(activated, live(activated), "online", online, actor)
}

/** "$145 up to 8 zones, then $10 a zone", "$145 an hour", "$145", "Quoted", or "No price yet". "Quoted" and the rule are the live screen's words. */
export function priceLine(group: ServiceGroup): string {
  const s = group.rows[0]!
  if (!priceIsFixed(s)) return "Quoted"
  return priceRuleWords(s) ?? NO_PRICE
}
export const NO_PRICE = "No price yet"

/** "1 hr", or "1 hr to 2 hr" for a service whose sizes differ in length. */
export function lengthLine(group: ServiceGroup): string {
  const minutes = group.rows.map((r) => r.slotMinutes)
  const [low, high] = [Math.min(...minutes), Math.max(...minutes)]
  return low === high ? shortLength(low) : `${shortLength(low)} to ${shortLength(high)}`
}

/**
 * The list's order, the New job picker's own: Repair, Spring turn-on, Fall blowout, Mid-season inspection, then the rest by name. A
 * service being added stays last, so its row does not move while its name is typed.
 */
export function listOrder(groups: readonly ServiceGroup[]): ServiceGroup[] {
  const rank = (g: ServiceGroup) => {
    if (g.rows.every(isNew)) return LEADING.length + 1
    const at = LEADING.indexOf(serviceGroupId(g.rows[0]!.key))
    return at === -1 ? LEADING.length : at
  }
  return [...groups].sort((a, b) => rank(a) - rank(b) || (rank(a) > LEADING.length ? 0 : a.name.localeCompare(b.name)))
}

/** The closed row's quiet line: the price in words, the length, and the dates when it has any. */
export function summaryLine(group: ServiceGroup): string {
  const s = group.rows[0]!
  const dates = s.bookableFrom || s.bookableTo ? windowWords(s) : null
  return [priceLine(group), lengthLine(group), dates].filter(Boolean).join(" · ")
}

/** What the booking form says about the service, from the form's own catalogue over the rows as edited (`bookingCatalogue`); null when the form has no card for it. */
export function customerView(group: ServiceGroup, services: readonly ServiceItem[]): ServiceEntry | null {
  const rows = services.map((s) => ({ ...s, description: s.description ?? "", bookable: s.bookable ?? true, quoteOnly: s.quoteOnly ?? false })) as unknown as ServiceDef[]
  const keys = new Set(group.rows.map((r) => r.key))
  return bookingCatalogue(rows).find((e) => e.serviceKeys.some((k) => keys.has(k))) ?? null
}

/** The length a customer reads on the booking card for a visit of these minutes: "About 2 hours". */
export const customerLength = lengthWords
export { PRICE_AT_VISIT }

const NEW_KEY = "new-service-"
/** True for a service that has no row yet: added on the screen and not saved. */
export const isNew = (s: Pick<ServiceItem, "id" | "key">) => !s.id && s.key.startsWith(NEW_KEY)

/**
 * A new service, on the screen until Save: the least a service needs, Office only (the booking form has no card for a new service), kind "other" (the one kind
 * with no season, no zone bands and no line name of its own). The log line is the count, as People's is, so adding one and removing it again leaves nothing to save.
 */
export function addService(state: SettingsState, actor: Actor): SettingsState {
  const service: ServiceItem = { key: nextNewKey(state.services), name: "New service", description: null, kind: "other", bookable: false, quoteOnly: false, active: true, taxable: false, slotMinutes: 60 }
  return record({ ...state, services: [...state.services, service] }, actor, "Services", String(state.services.length), String(state.services.length + 1), state.settings)
}
/** The key the next added service takes on the screen (its row's own key is made at Save, from its name). */
export function nextNewKey(services: readonly ServiceItem[]): string {
  let n = services.length + 1
  while (services.some((s) => s.key === `${NEW_KEY}${n}`)) n += 1
  return `${NEW_KEY}${n}`
}

/** A service that was added and not saved leaves the screen; one with a row is removed through the API (`services.delete`), never here. */
export function dropNewService(state: SettingsState, group: ServiceGroup, actor: Actor): SettingsState {
  if (!group.rows.every(isNew)) return state
  const keys = new Set(group.rows.map((r) => r.key))
  const services = state.services.filter((s) => !keys.has(s.key))
  return record({ ...state, services }, actor, "Services", String(state.services.length), String(services.length), state.settings)
}

/** The choices a service may take: one the booking form has no card for (every service added here, until the form can show it) is offered by the office or not at all; a choice it already holds stays listed. */
export function offeredChoices(group: ServiceGroup, services: readonly ServiceItem[]): Offered[] {
  if (customerView(group, services)) return [...OFFERED]
  const now = offeredOf(group.rows[0]!)
  return OFFERED.filter((o) => o === "office" || o === "none" || o === now)
}
