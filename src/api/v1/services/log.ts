import "server-only"
import type * as s from "@/db/schema"
import { templateWords } from "@/lib/checklist/rules"
import { templateOf } from "@/lib/checklist/template"
import type { Leaf } from "../settings/log"

// A service's edits as change log words, one leaf per changed field, named the way the Settings screen names them
// ("Spring turn-on price", "Fall blowout bookable to"), so the log reads the same whichever side wrote the line.

type Row = typeof s.service.$inferSelect
const text = (v: string | null) => v || "None"
const money = (v: number | null) => (v === null ? "None" : `$${v}`)
const yes = (v: boolean) => (v ? "Yes" : "No")
const online = (r: Row) => (r.quoteOnly ? "We quote" : r.bookable ? "Book a day" : "Off")
const date = (v: string | null) => v || "All year"
// "$145", or "$145 an hour" for an hourly price, the Settings screen's own words (`loggedPrice`): a change of unit is a change of how the price reads
const price = (r: Row) => (r.price === null ? "None" : `$${r.price}${r.priceUnit === "hour" ? " an hour" : ""}`)

export function serviceLeaves(before: Row, after: Row): Leaf[] {
  const leaves: Leaf[] = []
  const add = (field: string, from: string, to: string) => {
    if (from !== to) leaves.push({ field: `${before.name} ${field}`, from, to })
  }
  add("name", before.name, after.name)
  add("what's included", text(before.description), text(after.description))
  add("price", price(before), price(after))
  add("included zones", String(before.includedZones ?? "None"), String(after.includedZones ?? "None"))
  add("per extra zone", money(before.extraZonePrice), money(after.extraZonePrice))
  add("minutes", String(before.slotMinutes), String(after.slotMinutes))
  add("online", online(before), online(after))
  add("taxable", yes(before.taxable), yes(after.taxable))
  add("active", yes(before.active), yes(after.active))
  add("bookable from", date(before.bookableFrom), date(after.bookableFrom))
  add("bookable to", date(before.bookableTo), date(after.bookableTo))
  // the effective list (saved, else the default), so saving the default as it stands logs nothing; the counts when items were added or removed, else the words
  const was = templateOf(before)
  const now = templateOf(after)
  const count = (n: number) => (n === 0 ? "None" : n === 1 ? "1 item" : `${n} items`)
  const sizes = was.length !== now.length
  add("checklist", sizes ? count(was.length) : templateWords(was), sizes ? count(now.length) : templateWords(now))
  return leaves
}
