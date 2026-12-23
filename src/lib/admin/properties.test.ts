import { describe, expect, it } from "vitest"
import type { Client } from "./types"
import { matchedProperty, placeOf, streetsOf } from "./properties"

const one: Client = { id: "c1", firstName: "Nora", lastName: "Pell", address: "480 Briggs St", town: "Erie", jobberUrl: "", hasPass: false, properties: [{ id: "p1", mustBeHome: false, address: "480 Briggs St", town: "Erie" }] }
const two: Client = { ...one, properties: [...one.properties!, { id: "p2", mustBeHome: false, address: "675 Moffat St", town: "Lafayette" }] }

describe("the properties of a customer", () => {
  it("a search names the property its words are in, and none when the first does as well", () => {
    expect(matchedProperty(two, "Moffat")?.id).toBe("p2")
    expect(matchedProperty(two, "nora 675 moffat")?.id).toBe("p2")
    for (const q of ["Briggs", "Nora", "st", "", "970"]) expect(matchedProperty(two, q)).toBeUndefined()
    expect(matchedProperty(one, "Briggs")).toBeUndefined()
  })
  it("a place is the property asked for, else the first; a street that is not sent stays out", () => {
    expect(placeOf(two, "p2")).toEqual({ address: "675 Moffat St", town: "Lafayette" })
    expect(placeOf(two)).toEqual({ address: "480 Briggs St", town: "Erie" })
    expect(placeOf(two, "gone")).toEqual({ address: "480 Briggs St", town: "Erie" })
    expect(placeOf({ ...two, properties: [two.properties![0]!, { id: "p2", mustBeHome: false, town: "Lafayette" }] }, "p2")).toEqual({ address: undefined, town: "Lafayette" })
    expect(streetsOf(two)).toEqual(["480 Briggs St", "675 Moffat St"])
  })
})
