import { describe, expect, it } from "vitest"
import { SERVICE_LIST, onlineModeOf, type ServiceDef } from "@/lib/services"
import { bookableOf, bookingCatalogue, quotableOf } from "@/lib/booking/services"
import { singleRange } from "@/lib/booking/pass-entry"
import { catalogueOf, rowOfDef, serviceDefOfRow, type ServiceRowLike } from "./rows"

const defaultRows = (): ServiceRowLike[] => SERVICE_LIST.map(rowOfDef)
// `checklist` is design only (docs/DATA_MODEL.md): the service rows have no column for it yet, so the rows never carry it
const strip = (d: ServiceDef) => ({ ...d, taxable: undefined, active: undefined, bookableFrom: undefined, bookableTo: undefined, checklist: undefined })
const edited = (key: string, change: Partial<ServiceRowLike>) => defaultRows().map((r) => (r.key === key ? { ...r, ...change } : r))
const entry = (rows: readonly ServiceDef[], key: string) => bookingCatalogue(rows).find((e) => e.key === key)!

describe("the catalogue a customer reads is the service rows", () => {
  it("maps the seeded rows back to the defaults exactly", () => {
    expect(catalogueOf(defaultRows()).map(strip)).toEqual(SERVICE_LIST.map(strip))
  })
  it("falls back to the defaults when there are no rows", () => {
    expect(catalogueOf([])).toEqual([...SERVICE_LIST])
    expect(catalogueOf(null)).toEqual([...SERVICE_LIST])
  })
  it("drops a deactivated row", () => {
    expect(catalogueOf(edited("repair", { active: false })).some((d) => d.key === "repair")).toBe(false)
  })
  it("keeps the default text for a row with no description", () => {
    expect(serviceDefOfRow({ ...defaultRows()[0]!, description: null }).description).toBe(SERVICE_LIST[0]!.description)
  })
})

describe("the booking form reads the rows it is given", () => {
  it("gives the same entries for the default rows as for the defaults", () => {
    const fromRows = bookingCatalogue(catalogueOf(defaultRows())).map((e) => ({ ...e, amount: typeof e.amount === "function" ? [6, 8, 12, 16].map(e.amount) : e.amount, minutesFor: undefined }))
    const fromDefaults = bookingCatalogue().map((e) => ({ ...e, amount: typeof e.amount === "function" ? [6, 8, 12, 16].map(e.amount) : e.amount, minutesFor: undefined }))
    expect(fromRows).toEqual(fromDefaults)
  })
  it("shows a price saved in Settings", () => {
    const rows = catalogueOf(edited("repair", { price: 165 }))
    expect(entry(rows, "repair")).toMatchObject({ price: "$165 an hour", amount: 165 })
    const blowout = catalogueOf(edited("blowout", { price: 105, extraZonePrice: 12 }))
    expect((entry(blowout, "fall-blowout").amount as (z: number) => number)(8)).toBe(105 + 2 * 12)
  })
  it("drops a deactivated service from both lists, a deactivated quote service too", () => {
    const rows = catalogueOf(edited("lights", { active: false }))
    expect(quotableOf(bookingCatalogue(rows)).some((e) => e.key === "lights")).toBe(false)
    expect(bookableOf(bookingCatalogue(catalogueOf(edited("repair", { active: false })))).some((e) => e.key === "repair")).toBe(false)
  })
  it("reads a row with both flags on as We quote, as Settings does", () => {
    const rows = catalogueOf(edited("repair", { bookable: true, quoteOnly: true }))
    expect(entry(rows, "repair").online).toBe("quote")
    expect(onlineModeOf({ bookable: true, quoteOnly: true })).toBe("quote")
    expect(onlineModeOf({ bookable: false, quoteOnly: false })).toBe("off")
    expect(onlineModeOf({ bookable: true, quoteOnly: false, active: false })).toBe("off")
  })
  it("offers a service's days only inside the bookable dates saved in Settings", () => {
    const rows = catalogueOf(edited("repair", { bookableFrom: "05-01", bookableTo: "09-30" }))
    expect(singleRange(entry(rows, "repair"), "2027-04-14", "2027-04-15")).toEqual({ from: "2027-05-01", until: "2027-09-30" })
    expect(singleRange(entry(rows, "repair"), "2027-10-02", "2027-10-03")).toEqual({ from: "2028-05-01", until: "2028-09-30" })
    // with no dates the repair looks ahead from tomorrow, as before
    expect(singleRange(entry(catalogueOf(defaultRows()), "repair"), "2027-04-14", "2027-04-15")).toEqual({ from: "2027-04-15" })
    // a turn-on row's dates override the season window
    const turnOn = catalogueOf(defaultRows().map((r) => (r.kind === "turn-on" ? { ...r, bookableFrom: "05-01", bookableTo: "05-20" } : r)))
    expect(singleRange(entry(turnOn, "spring-turn-on"), "2027-04-14", "2027-04-15")).toEqual({ from: "2027-05-01", until: "2027-05-20" })
  })
})
