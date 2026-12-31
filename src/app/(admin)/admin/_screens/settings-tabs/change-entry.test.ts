import { describe, expect, it } from "vitest"
import { changesOfEntry, entryOfChange, type ChangeNames } from "./change-entry"

const names: ChangeNames = { people: ["Ryan Garner", "Hannah Garner"], services: ["Spring turn-on, up to 8 zones", "Spring turn-on", "Fall blowout", "Core aeration"] }
const line = (field: string, from = "a", to = "b") => ({ field, from, to })

describe("entryOfChange", () => {
  it("gives a person's line to People, never to Services (the owner's screenshot, Dec 26 2026)", () => {
    expect(entryOfChange(line("Hannah Garner takes visits", "Yes", "No"), names)).toBe("people")
    expect(entryOfChange(line("Ryan Garner most repairs per day", "4", "5"), names)).toBe("people")
    expect(entryOfChange(line("Ryan Garner time off", "None", "Mon, Apr 26"), names)).toBe("people")
    expect(entryOfChange(line("Tech Two", "Not on the team", "Added"), names)).toBe("people")
    expect(entryOfChange(line("People", "2", "3"), names)).toBe("people")
  })

  it("gives a service's line and the Season Pass timing to Services", () => {
    expect(entryOfChange(line("Fall blowout price", "$95", "$99"), names)).toBe("services")
    expect(entryOfChange(line("Spring turn-on checklist", "5 items", "6 items"), names)).toBe("services")
    expect(entryOfChange(line("Season Pass picks a day when a visit is within", "14 days", "21 days"), names)).toBe("services")
    expect(entryOfChange(line("seasonPass.recommendedFrom", "May 1", "May 3"), names)).toBe("services")
    expect(entryOfChange(line("windows.blowout.opensOn", "2027-10-05", "2027-10-01"), names)).toBe("services")
    expect(entryOfChange(line("Drip check", "Not a service", "Added"), names)).toBe("services")
    expect(entryOfChange(line("Drip check", "A service", "Deleted"), names)).toBe("services")
    expect(entryOfChange(line("Services", "12", "13"), names)).toBe("services")
  })

  it("tells a renamed service from a renamed person by the name", () => {
    expect(entryOfChange(line("Core aeration name", "Core aeration", "Lawn aeration"), names)).toBe("services")
    expect(entryOfChange(line("Sprinkler repair visit name", "Sprinkler repair visit", "Fall blowout"), names)).toBe("services")
    expect(entryOfChange(line("Hannahn.garner name", "Hannahn.garner", "Hannah Garner"), names)).toBe("people")
  })

  it("places Billing, Messages, Company settings, Service area and API keys, by the API's key or the screen's words", () => {
    expect(entryOfChange(line("billing.dueDays"), names)).toBe("billing")
    expect(entryOfChange(line("Invoices are due in"), names)).toBe("billing")
    expect(entryOfChange(line("messages.day-before.sms.body"), names)).toBe("messages")
    expect(entryOfChange(line("Day set, text"), names)).toBe("messages")
    expect(entryOfChange(line("company.phone"), names)).toBe("company")
    expect(entryOfChange(line("Zip code"), names)).toBe("company")
    expect(entryOfChange(line("serviceArea.Erie"), names)).toBe("serviceArea")
    expect(entryOfChange(line("Erie zip code"), names)).toBe("serviceArea")
    expect(entryOfChange(line("API keys"), names)).toBe("keys")
  })

  it("answers null for a setting no entry on the screen edits", () => {
    expect(entryOfChange(line("bookingLimits.perHour"), names)).toBe(null)
    expect(entryOfChange(line("Buffer, first two weeks"), names)).toBe(null)
  })
})

describe("changesOfEntry", () => {
  it("keeps one entry's lines in order and drops every other entry's", () => {
    const all = [line("Hannah Garner takes visits"), line("Fall blowout price"), line("billing.dueDays"), line("Fall blowout minutes")]
    expect(changesOfEntry(all, "services", names).map((c) => c.field)).toEqual(["Fall blowout price", "Fall blowout minutes"])
    expect(changesOfEntry(all, "people", names).map((c) => c.field)).toEqual(["Hannah Garner takes visits"])
    expect(changesOfEntry(all, "company", names)).toEqual([])
  })
})

describe("lines that have no name to read by", () => {
  const names = { people: ["Maya Rivera"], services: ["Repair"] }
  it("lists the closed days setting under Services", () => {
    expect(entryOfChange({ field: "changeOnline.closedDays", from: "1 day", to: "2 days" }, names)).toBe("services")
  })
  it("never files a deleted record under People or Services because of its name", () => {
    expect(entryOfChange({ field: "Maya Rivera", from: "Customer", to: "Deleted" }, names)).toBeNull()
    expect(entryOfChange({ field: "Repair Jones request", from: "Request", to: "Deleted" }, names)).toBeNull()
  })
})
