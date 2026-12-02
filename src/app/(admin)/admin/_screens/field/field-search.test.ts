import { describe, expect, it } from "vitest"
import { canSeeCustomer, fieldHits, ownRows, type FieldViewer } from "./field-search"

const world = {
  customers: [
    { id: "andrea", name: "Andrea Dalton", street: "480 Briggs St, Erie", phone: "(970) 555-0142" },
    { id: "marcus", name: "Marcus Bell", street: "91 Main St, Longmont", phone: "(970) 555-0177" },
    { id: "dale", name: "Dale Whitaker", street: "212 Main St, Lafayette" },
  ],
  jobs: [
    { id: "andrea-repair", name: "Andrea Dalton", customerId: "andrea", title: "Sprinkler repair", property: "480 Briggs St, Erie" },
    { id: "marcus-repair", name: "Marcus Bell", customerId: "marcus", title: "Sprinkler repair", property: "91 Main St, Longmont" },
  ],
}
const tech: FieldViewer = { role: "tech", me: "tech", customerIds: ["andrea"] }
const admin: FieldViewer = { role: "admin", me: "me", customerIds: [] }

describe("what a person may find in the field", () => {
  it("a tech finds only the customers and jobs tied to their own visits", () => {
    expect(fieldHits(world, tech, "main")).toEqual([])
    expect(fieldHits(world, tech, "sprinkler").map((h) => h.id)).toEqual(["andrea-repair"])
    expect(fieldHits(world, tech, "andrea").map((h) => `${h.kind}:${h.id}`)).toEqual(["customer:andrea", "job:andrea-repair"])
  })

  it("an admin searches everyone, by name, street or phone", () => {
    expect(fieldHits(world, admin, "main").map((h) => h.id)).toEqual(["marcus", "dale", "marcus-repair"])
    expect(fieldHits(world, admin, "555-0177").map((h) => h.id)).toEqual(["marcus"])
    expect(fieldHits(world, admin, "sprinkler").map((h) => h.id)).toEqual(["andrea-repair", "marcus-repair"])
  })

  it("finds nothing under two letters, and a tech is never shown a phone match of someone else's customer", () => {
    expect(fieldHits(world, admin, "a")).toEqual([])
    expect(fieldHits(world, tech, "0177")).toEqual([])
  })

  it("a list is every row for an admin and the tech's own customers' rows for a tech", () => {
    expect(ownRows(world.jobs, (j) => j.customerId, admin)).toHaveLength(2)
    expect(ownRows(world.jobs, (j) => j.customerId, tech).map((j) => j.id)).toEqual(["andrea-repair"])
    expect(canSeeCustomer("marcus", tech)).toBe(false)
    expect(canSeeCustomer("marcus", admin)).toBe(true)
  })
})
