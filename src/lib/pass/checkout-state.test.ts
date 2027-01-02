import { describe, it, expect } from "vitest"
import { FIXTURE_HOME, FIXTURE_PLACES } from "@/lib/places/fixture"
import { fixtureOffers, withChoice } from "@/lib/pass/checkout-days"
import { PICK_ADDRESS, STEPS, addressProblem, canContinue, contactProblem, initialState, reducer, toConsent, toPass, type CheckoutState } from "@/lib/pass/checkout-state"

const boulder = FIXTURE_PLACES.find((p) => p.town === "Boulder")!

const filled: CheckoutState = {
  step: 1,
  address: FIXTURE_HOME.label,
  place: FIXTURE_HOME,
  town: "Erie",
  access: "yes",
  accessNote: "Gate code 4471, controller in the garage.",
  today: "2027-04-14",
  zones: 8,
  inspection: false,
  turnOnPreference: "earlier",
  blowoutPreference: "recommended",
  firstName: "Andrea",
  lastName: "Dalton",
  email: "andrea.dalton@example.com",
  phone: "(970) 555-0123",
  cardSaved: false,
  days: [],
  offers: null,
}

describe("step order", () => {
  it("has seven steps: address, zones, the July add-on, your days, contact, card and done", () => {
    expect(STEPS).toHaveLength(7)
    expect(STEPS.map((s) => s.key)).toEqual(["address", "zones", "inspection", "days", "contact", "card", "done"])
    expect(STEPS[2]).toEqual({ key: "inspection", question: "Add a mid-season inspection?", action: "Continue" })
    expect(STEPS[3]).toEqual({ key: "days", question: "Day and time", action: "Continue" })
  })

  it("starts on the address step with the minimum zones, both recommendations and no consent", () => {
    const s = initialState()
    expect(s.step).toBe(1)
    expect(s.zones).toBe(6)
    expect(s.town).toBeNull()
    expect(s.turnOnPreference).toBe("recommended")
    expect(s.blowoutPreference).toBe("recommended")
    expect(["termsAccepted", "marketingEmail"].filter((k) => k in s)).toEqual([])
  })

  it("takes the initial zones and prefilled fields", () => {
    const s = initialState({ zones: 10, step: 3, firstName: "Reese", blowoutPreference: "later" })
    expect(s.zones).toBe(10)
    expect(s.step).toBe(3)
    expect(s.firstName).toBe("Reese")
    expect(s.blowoutPreference).toBe("later")
  })

  it("moves forward one step at a time when the step is valid", () => {
    let s = reducer({ ...filled, step: 1 }, { type: "next" })
    expect(s.step).toBe(2)
    s = reducer(s, { type: "next" })
    expect(s.step).toBe(3)
    s = reducer(s, { type: "next" })
    expect(s.step).toBe(4)
    const offers = fixtureOffers(2027, ["turn-on", "blowout"])
    s = reducer(s, { type: "offered", offers })
    // the turn-on is booked on a day AND a time: the soonest day is selected, the time is the customer's tap
    expect(reducer(s, { type: "next" }).step).toBe(4)
    s = { ...s, days: withChoice(s.days, offers["turn-on"]![0]!, "turn-on", "10:00") }
    s = reducer(s, { type: "next" })
    expect(s.step).toBe(5)
    s = reducer(s, { type: "next" })
    expect(s.step).toBe(6)
    s = reducer(s, { type: "next" })
    expect(s.step).toBe(7)
    expect(s.cardSaved).toBe(true)
    expect(reducer(s, { type: "next" }).step).toBe(7)
  })

  it("stays put when the step is not valid", () => {
    const s = reducer(initialState(), { type: "next" })
    expect(s.step).toBe(1)
    expect(reducer({ ...filled, step: 5, email: "" }, { type: "next" }).step).toBe(5)
  })
  it("goes back, never below the first step", () => {
    expect(reducer({ ...filled, step: 3 }, { type: "back" }).step).toBe(2)
    expect(reducer({ ...filled, step: 1 }, { type: "back" }).step).toBe(1)
  })

  it("never leaves Done: the season is reserved and the card step is not repeated", () => {
    const done = { ...filled, step: 7, cardSaved: true }
    expect(reducer(done, { type: "back" }).step).toBe(7)
    expect(reducer(done, { type: "goTo", step: 6 }).step).toBe(7)
  })

  it("jumps to a step inside the range", () => {
    expect(reducer(filled, { type: "goTo", step: 4 }).step).toBe(4)
    expect(reducer(filled, { type: "goTo", step: 9 }).step).toBe(7)
    expect(reducer(filled, { type: "goTo", step: 0 }).step).toBe(1)
  })

  it("sets one field", () => {
    const s = reducer(initialState(), { type: "set", field: "address", value: "9 Elm St" })
    expect(s.address).toBe("9 Elm St")
    expect(reducer(s, { type: "set", field: "town", value: "Longmont" }).town).toBe("Longmont")
    expect(reducer(s, { type: "set", field: "turnOnPreference", value: "later" }).turnOnPreference).toBe("later")
  })

  it("picks a place, reading the city from it, and drops the pick when typing resumes", () => {
    const picked = reducer(initialState(), { type: "pickPlace", place: FIXTURE_HOME })
    expect(picked.address).toBe("123 Trailhead Way, Erie, CO 80516")
    expect(picked.place).toBe(FIXTURE_HOME)
    expect(picked.town).toBe("Erie")
    const typed = reducer(picked, { type: "typeAddress", text: "123 Trailhead Wa" })
    expect(typed.address).toBe("123 Trailhead Wa")
    expect(typed.place).toBeNull()
    expect(typed.town).toBeNull()
    expect(reducer(initialState(), { type: "pickPlace", place: boulder }).town).toBeNull()
  })
})

describe("addressProblem", () => {
  it("says nothing while typing, asks for a pick after Enter, and names the city outside the area", () => {
    expect(addressProblem({ place: null }, false)).toBeNull()
    expect(addressProblem({ place: null }, true)).toBe(PICK_ADDRESS)
    expect(addressProblem({ place: FIXTURE_HOME }, true)).toBeNull()
    expect(addressProblem({ place: boulder }, false)).toBe("We don't serve Boulder yet. We work in Erie, Longmont, Louisville, Lafayette, Firestone and Broomfield.")
  })
})

describe("the last name", () => {
  it("is required on the contact step, beside the first name", () => {
    expect(contactProblem("lastName", "")).toBe("Add your last name.")
    expect(contactProblem("lastName", "  ")).not.toBeNull()
    expect(contactProblem("lastName", "Dalton")).toBeNull()
    expect(canContinue({ ...filled, step: 5, lastName: " " })).toBe(false)
    expect(canContinue({ ...filled, step: 5 })).toBe(true)
  })

  it("starts empty, and lands on the pass the Done step shows", () => {
    expect(initialState().lastName).toBe("")
    expect(toPass({ ...filled, step: 7 }, 2027).lastName).toBe("Dalton")
  })
})

describe("contactProblem", () => {
  it("needs a shaped email and a ten-digit phone", () => {
    expect(contactProblem("email", "")).toBe("We need an email for the receipt.")
    expect(contactProblem("email", "andrea@")).toBe("That email doesn't look complete.")
    expect(contactProblem("email", "andrea.dalton@example.com")).toBeNull()
    expect(contactProblem("phone", "970 555 012")).toBe("We need a ten-digit phone number for the day-of text.")
    expect(contactProblem("phone", "(970) 555-0123")).toBeNull()
  })
})

describe("canContinue", () => {
  it("address: needs a picked address inside the six cities and the access answer", () => {
    expect(canContinue({ ...initialState(), address: "123 Trailhead Way, Erie, CO 80516", place: null, access: "yes" })).toBe(false)
    expect(canContinue({ ...initialState(), address: boulder.label, place: boulder, access: "yes" })).toBe(false)
    expect(canContinue({ ...initialState(), address: FIXTURE_HOME.label, place: FIXTURE_HOME })).toBe(false)
    expect(canContinue({ ...initialState(), address: FIXTURE_HOME.label, place: FIXTURE_HOME, access: "no" })).toBe(true)
    expect(canContinue({ ...initialState(), address: FIXTURE_HOME.label, place: FIXTURE_HOME, access: "yes" })).toBe(true)
  })

  it("sells only the visits still ahead when bought mid-season, and records who must be home", () => {
    const june = toPass({ ...filled, today: "2027-06-10", inspection: true }, 2027)
    expect(june.visits.map((v) => v.kind)).toEqual(["inspection", "blowout"])
    const august = toPass({ ...filled, today: "2027-08-10", inspection: true }, 2027)
    expect(august.visits.map((v) => v.kind)).toEqual(["blowout"])
    expect(toPass({ ...filled, today: "2026-11-20" }, 2027).visits.map((v) => v.kind)).toEqual(["turn-on", "blowout"])
    const home = toPass({ ...filled, access: "no", accessNote: "" }, 2027)
    expect(home.needsCustomerHome).toBe(true)
    expect(home.accessNote).toBeUndefined()
    const away = toPass(filled, 2027)
    expect(away.needsCustomerHome).toBeUndefined()
    expect(away.accessNote).toBe("Gate code 4471, controller in the garage.")
  })

  it("zones: needs a count between 6 and 16", () => {
    expect(canContinue({ ...filled, step: 2, zones: 5 })).toBe(false)
    expect(canContinue({ ...filled, step: 2, zones: 17 })).toBe(false)
    expect(canContinue({ ...filled, step: 2, zones: 6 })).toBe(true)
    expect(canContinue({ ...filled, step: 2, zones: 16 })).toBe(true)
  })

  it("inspection: always has an answer, the add-on off", () => {
    expect(canContinue({ ...initialState(), step: 3 })).toBe(true)
    expect(canContinue({ ...filled, step: 3, inspection: true })).toBe(true)
  })

  it("days: waits for the offers, needs the day AND time of a visit that is open now, asks the others only a timing, and passes when none are on offer", () => {
    const offers = fixtureOffers(2027, ["turn-on", "blowout"])
    expect(canContinue({ ...filled, step: 4 })).toBe(false)
    expect(canContinue({ ...filled, step: 4, offers })).toBe(false)
    const loaded = reducer({ ...filled, step: 4 }, { type: "offered", offers })
    // April 14: only the turn-on takes a day now; the blowout is months away and holds nothing but its preference
    expect(loaded.days.map((d) => [d.kind, d.day, d.picked])).toEqual([["turn-on", offers["turn-on"]![0]!.day, undefined]])
    expect(canContinue(loaded)).toBe(false)
    const picked = { ...loaded, days: withChoice(loaded.days, offers["turn-on"]![0]!, "turn-on", "10:00") }
    expect(picked.days[0]).toMatchObject({ kind: "turn-on", start: "10:00", picked: true })
    expect(canContinue(picked)).toBe(true)
    expect(canContinue({ ...filled, step: 4, offers: {} })).toBe(true)
  })

  it("days: a fresh set of offers keeps a day and time the customer chose that is still on offer, and drops one that is not", () => {
    const offers = fixtureOffers(2027, ["turn-on"])
    const first = reducer({ ...filled, step: 4 }, { type: "offered", offers })
    const chosen = withChoice(first.days, offers["turn-on"]![2]!, "turn-on", "10:00")
    const again = reducer({ ...first, days: chosen }, { type: "offered", offers }).days[0]!
    expect([again.day, again.start, again.picked]).toEqual([offers["turn-on"]![2]!.day, "10:00", true])
    expect(reducer({ ...first, days: chosen }, { type: "offered", offers: { "turn-on": offers["turn-on"]!.slice(0, 2) } }).days[0]!.day).toBe(offers["turn-on"]![0]!.day)
  })

  it("days: new zones or a new address clear the offers so the step asks again", () => {
    const loaded = reducer({ ...filled, step: 4 }, { type: "offered", offers: fixtureOffers(2027, ["turn-on"]) })
    expect(reducer(loaded, { type: "set", field: "zones", value: 10 }).offers).toBeNull()
    expect(reducer(loaded, { type: "pickPlace", place: FIXTURE_HOME }).offers).toBeNull()
  })

  it("toPass carries the picked day and time as the visit's own, chosen, and the far visit with no day", () => {
    const offers = fixtureOffers(2027, ["turn-on", "blowout"])
    let state = reducer({ ...filled, step: 4 }, { type: "offered", offers })
    state = { ...state, days: withChoice(state.days, offers["turn-on"]![0]!, "turn-on", "10:00") }
    expect(toPass(state, 2027).visits.map((v) => [v.kind, v.scheduledOn, v.startTime, v.timeChosen])).toEqual([["turn-on", offers["turn-on"]![0]!.day, "10:00", true], ["blowout", undefined, undefined, undefined]])
  })

  it("contact: needs a name, an email with an @ and a ten-digit phone", () => {
    expect(canContinue({ ...filled, step: 5, firstName: " " })).toBe(false)
    expect(canContinue({ ...filled, step: 5, email: "andrea.example.com" })).toBe(false)
    expect(canContinue({ ...filled, step: 5, phone: "555-0123" })).toBe(false)
    expect(canContinue({ ...filled, step: 5, phone: "970 555 0123" })).toBe(true)
    expect(canContinue({ ...filled, step: 5 })).toBe(true)
  })

  it("card: the terms were agreed by Continue on the contact step; done: never", () => {
    expect(canContinue({ ...filled, step: 6 })).toBe(true)
    expect(canContinue({ ...filled, step: 7 })).toBe(false)
  })
})

describe("toConsent", () => {
  it("records the Season Pass terms as agreed at Continue, with their version and time, and no marketing, never texts", () => {
    expect(toConsent("2026-11-12T20:00:00Z")).toEqual({
      termsAcceptedAt: "2026-11-12T20:00:00Z",
      termsVersion: "2026-11",
      marketingOptIn: false,
      marketingChannels: [],
      source: "checkout",
      recordedAt: "2026-11-12T20:00:00Z",
    })
  })
})

describe("toPass", () => {
  it("builds an active pass for 6 zones at the published prices, with the preferences and the consent", () => {
    const pass = toPass({ ...filled, zones: 6, step: 7, cardSaved: true }, 2027, "2026-11-12T20:00:00Z")
    expect(pass.id).toBe("p-new")
    expect(pass.number).toBe("TH-2027-NEW")
    expect(pass.status).toBe("active")
    expect(pass.firstName).toBe("Andrea")
    expect(pass.town).toBe("Erie")
    expect(pass.zones).toBe(6)
    expect(pass.turnOnPreference).toBe("earlier")
    expect(pass.blowoutPreference).toBe("recommended")
    expect(pass.visits.map((v) => v.kind)).toEqual(["turn-on", "blowout"])
    expect(pass.visits.map((v) => v.amount)).toEqual([145, 95])
    expect(pass.visits.map((v) => v.window)).toEqual(["May", "October"])
    const withJuly = toPass({ ...filled, zones: 6, inspection: true }, 2027)
    expect(withJuly.visits.map((v) => `${v.kind} ${v.window} ${v.amount}`)).toEqual(["turn-on May 145", "inspection July 145", "blowout October 95"])
    expect(pass.consent).toEqual(toConsent("2026-11-12T20:00:00Z"))
    expect(pass.cardLast4).toBe("4242")
    expect(pass.stripeUrl).toMatch(/^https:\/\//)
    expect(pass.jobberUrl).toMatch(/^https:\/\//)
    expect("blowoutWeek" in pass).toBe(false)
  })

  it("adds the extra zones to each visit for 8 and 12 zones", () => {
    const eight = toPass({ ...filled, zones: 8, inspection: true }, 2027)
    expect(eight.visits.map((v) => v.amount)).toEqual([145, 145, 115])
    const twelve = toPass({ ...filled, zones: 12 }, 2027)
    expect(twelve.visits.map((v) => v.amount)).toEqual([185, 155])
  })

  it("stamps the consent with the time it is given, and leaves the card off until it is saved", () => {
    const before = Date.now()
    const pass = toPass(filled, 2027)
    expect(Date.parse(pass.consent?.termsAcceptedAt ?? "")).toBeGreaterThanOrEqual(before)
    expect(pass.consent?.marketingChannels).toEqual([])
    expect(pass.cardLast4).toBeUndefined()
  })
})

describe("the server round trip", () => {
  const pass = { id: "p1" } as never
  it("begun records the pass and the session and opens the card step; going back keeps them", () => {
    const at = { ...filled, step: 5 }
    const begun = reducer(at, { type: "begun", passId: "p1", sessionId: "cs_1", clientSecret: "sec" })
    expect(begun).toMatchObject({ step: 6, passId: "p1", sessionId: "cs_1", clientSecret: "sec" })
    expect(reducer(begun, { type: "back" })).toMatchObject({ step: 5, passId: "p1" })
  })
  it("failed holds the step and shows a message that the next answer clears", () => {
    const failed = reducer({ ...filled, step: 5 }, { type: "failed", message: "Try again" })
    expect(failed).toMatchObject({ step: 5, failure: "Try again" })
    expect(reducer(failed, { type: "set", field: "email", value: "x@y.com" }).failure).toBeUndefined()
  })
  it("finished stores the real pass, marks the card saved and ends on Done with no way back", () => {
    const done = reducer({ ...filled, step: 6, passId: "p1" }, { type: "finished", pass })
    expect(done).toMatchObject({ step: 7, cardSaved: true, pass })
    expect(reducer(done, { type: "back" })).toBe(done)
  })
})
