import { describe, expect, it } from "vitest"
import { catalogueOf, rowOfDef, type ServiceRowLike } from "@/lib/catalogue/rows"
import { linesForPassVisits } from "@/lib/jobs/lines"
import { SERVICE_LIST } from "@/lib/services"
import { initialState, toPass } from "@/app/(checkout)/season-pass/checkout/_screens/checkout-state"
import {
  SEASON_PASS_TABLE, SEASON_PASS_VISITS, addOnOf, passKindsOn, passSeasonOn, passVisits, passVisitsFrom, priceOnSale, seasonPassFrom, seasonPassPrice, seasonPassTable, visitPrice, visitsOnSale,
} from "./season-pass"

const rows = (edit: (r: ServiceRowLike) => ServiceRowLike = (r) => r) => catalogueOf(SERVICE_LIST.map(rowOfDef).map(edit))
const fromDefaults = passVisitsFrom(rows())

describe("the Season Pass is priced from the service rows", () => {
  it("gives exactly today's prices for the default rows", () => {
    expect(fromDefaults).toEqual(SEASON_PASS_VISITS)
    for (const inspection of [false, true]) {
      for (let zones = 1; zones <= 24; zones++) {
        expect(seasonPassPrice(zones, inspection, fromDefaults)).toBe(seasonPassPrice(zones, inspection))
        for (const today of ["2027-01-10", "2027-06-15", "2027-07-20", "2027-10-02", "2027-11-20"]) expect(priceOnSale(zones, inspection, today, fromDefaults)).toBe(priceOnSale(zones, inspection, today))
        expect(linesForPassVisits(passVisits(inspection, fromDefaults), zones)).toEqual(linesForPassVisits(passVisits(inspection), zones))
      }
    }
    expect(seasonPassTable(fromDefaults)).toEqual(SEASON_PASS_TABLE)
    // the published numbers, written out once: the table on /season-pass and in pricing.md
    expect(SEASON_PASS_TABLE[0]).toEqual({ zones: 6, turnOn: 145, blowout: 95, total: 240, inspection: 145, totalWithInspection: 385 })
    expect(SEASON_PASS_TABLE.at(-1)).toEqual({ zones: 16, turnOn: 225, blowout: 195, total: 420, inspection: 225, totalWithInspection: 645 })
  })
  it("follows a price, included zones or extra-zone price saved in Settings", () => {
    const edited = passVisitsFrom(
      rows((r) => (r.kind === "turn-on" ? { ...r, price: 155, extraZonePrice: 12 } : r.kind === "blowout" ? { ...r, price: 99, includedZones: 8 } : r.kind === "inspection" ? { ...r, price: 150 } : r)),
    )
    expect(visitPrice(edited.find((v) => v.key === "turn-on")!, 10)).toBe(155 + 24)
    expect(visitPrice(edited.find((v) => v.key === "blowout")!, 10)).toBe(99 + 20)
    expect(visitPrice(addOnOf(edited), 8)).toBe(150)
    expect(seasonPassPrice(10, false, edited)).toBe(179 + 119)
    expect(seasonPassFrom(edited)).toBe(155 + 99)
    // the lines a sale writes
    expect(linesForPassVisits(visitsOnSale(true, "2027-01-10", edited), 10).map((l) => [l.visitKind, l.unitPrice])).toEqual([["turn-on", 179], ["inspection", 170], ["blowout", 119]])
    // the checkout's total and the pass its last screen shows
    expect(priceOnSale(10, false, "2027-01-10", edited)).toBe(298)
    const pass = toPass(initialState({ today: "2027-01-10", zones: 10, passVisits: edited }), 2027)
    expect(pass.visits.map((v) => v.amount)).toEqual([179, 119])
  })
  it("keeps a default for a kind with no priced row", () => {
    expect(passVisitsFrom([])).toEqual(SEASON_PASS_VISITS)
    expect(passVisitsFrom(rows((r) => (r.kind === "blowout" ? { ...r, price: null } : r))).find((v) => v.key === "blowout")).toEqual(SEASON_PASS_VISITS[2])
  })
})

describe("passKindsOn: which visits a pass bought today has (the one rule the checkout and the booking form read)", () => {
  it.each([
    ["2027-01-15", false, ["turn-on", "blowout"]],
    ["2027-05-31", false, ["turn-on", "blowout"]],
    ["2027-06-01", false, ["blowout"]],
    ["2027-06-01", true, ["inspection", "blowout"]],
    ["2027-07-31", true, ["inspection", "blowout"]],
    ["2027-08-01", true, ["blowout"]],
    ["2027-10-31", false, ["blowout"]],
    ["2027-11-01", false, ["turn-on", "blowout"]],
    ["2027-11-01", true, ["turn-on", "inspection", "blowout"]],
    ["2027-12-31", false, ["turn-on", "blowout"]],
  ] as const)("%s, inspection %s", (today, inspection, kinds) => {
    expect(passKindsOn(today, inspection)).toEqual(kinds)
    expect(visitsOnSale(inspection, today).map((v) => v.key)).toEqual(kinds)
  })
  it("names the season: this year until November 1, next year from then", () => {
    expect(passSeasonOn("2027-10-31")).toBe(2027)
    expect(passSeasonOn("2027-11-01")).toBe(2028)
    expect(passSeasonOn("2028-01-01")).toBe(2028)
  })
})
