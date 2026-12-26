import { describe, expect, it } from "vitest"
import { andrea, andreaTwoProperties } from "@/app/(account)/account/_screens/account-fixtures"
import { DEFAULT_SERVICE_AREA_DETAILS as area, serviceAreaOf } from "@/lib/settings/service-area"
import { accountFields, accountOnFile, isOnFilePlace, knownFromAccount } from "./account-on-file"

describe("a signed-in customer's properties on the booking form", () => {
  it("holds each property and their own contact, and nothing the form must not show back", () => {
    const a = accountOnFile(andreaTwoProperties, area)
    expect(a.properties.map((p) => [p.place.line1, p.town])).toEqual([["480 Briggs St", "Erie"], ["12 Cottonwood Way", "Erie"]])
    expect(a).toMatchObject({ firstName: "Andrea", lastName: "Dalton", email: "andrea.dalton@example.com", phone: "(970) 555-0123" })
    expect(JSON.stringify(a)).not.toMatch(/4471|Dog in the yard|garage|Marcus|0177|4242|visa/i)
  })
  it("starts the form on the first property, and on the plain box when there is none", () => {
    expect(accountFields(accountOnFile(andrea, area))).toMatchObject({ address: "480 Briggs St, Erie, CO", town: "Erie", email: "andrea.dalton@example.com" })
    const none = accountFields(accountOnFile({ ...andrea, properties: [] }, area))
    expect(none).not.toHaveProperty("place")
    expect(none.firstName).toBe("Andrea")
  })
  it("leaves out a property with no town, one in a town no longer served, and a second row for the same address", () => {
    const p = andrea.properties[0]!
    expect(accountOnFile({ ...andrea, properties: [{ ...p, town: null as never }] }, area).properties).toEqual([])
    expect(accountOnFile(andrea, serviceAreaOf({ zips: { "80501": "Longmont" } })).properties).toEqual([])
    expect(accountOnFile({ ...andrea, properties: [p, { ...p, id: "again", address: "480 Briggs Street" }] }, area).properties).toHaveLength(1)
  })
  it("answers the yard's facts for a chosen property only, and never a card", () => {
    const a = accountOnFile(andrea, area)
    const place = a.properties[0]!.place
    expect(isOnFilePlace(place)).toBe(true)
    expect(knownFromAccount(a, place)).toMatchObject({ zones: 8, controller: "Rachio 3", mustBeHome: true, email: "andrea.dalton@example.com", card: null })
    expect(knownFromAccount(a, { ...place, id: "typed:480 Briggs St" })).toBeNull()
  })
})
