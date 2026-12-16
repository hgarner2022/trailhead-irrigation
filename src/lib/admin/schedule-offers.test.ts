import { describe, expect, it } from "vitest"
import { recommendedId } from "@/components/blocks/find-a-time-model"
import { openingsOfOffers, recommendedWords, suggestionOfOffers, type OfferedDay } from "./schedule-offers"

const day = (d: string, over: Partial<OfferedDay> = {}): OfferedDay => ({ day: d, best: false, start: "09:00", end: "10:00", personId: "person_ryan", personName: "Ryan Garner", added: 0, ...over })
const DAYS = [day("2027-04-26"), day("2027-04-27", { best: true, start: "16:30", end: "17:30", added: 4.4 }), day("2027-04-29", { start: "14:30", personId: "person_two", personName: "Tech Two" })]
const PEOPLE = [{ id: "person_ryan" }, { id: "person_two" }]

describe("the server's offered days as the Schedule's openings", () => {
  it("one opening per offered day, the rule's day first by score", () => {
    const rows = openingsOfOffers(DAYS, PEOPLE)
    expect(rows.map((r) => r.day)).toEqual(["2027-04-26", "2027-04-27", "2027-04-29"])
    expect(rows.find((r) => r.score === 0)!.day).toBe("2027-04-27")
    expect(recommendedId(rows)).toBe("o-2027-04-27-16:30-person_ryan")
    expect(rows[1]).toMatchObject({ start: "16:30", end: "17:30", personName: "Ryan Garner", addedMinutes: 4 })
  })

  it("the first day stands in when the rule's own day is not among them (a tech's own starts leave it out)", () => {
    const rows = openingsOfOffers([DAYS[0]!, DAYS[2]!], PEOPLE)
    expect(recommendedId(rows)).toBe("o-2027-04-26-09:00-person_ryan")
  })

  it("leaves out a person the calendar does not know", () => {
    expect(openingsOfOffers(DAYS, [{ id: "person_ryan" }]).map((r) => r.day)).toEqual(["2027-04-26", "2027-04-27"])
  })

  it("is empty for no offered days", () => {
    expect(openingsOfOffers([], PEOPLE)).toEqual([])
  })
})

describe("the suggestion line", () => {
  it("is the prototype's words for the rule's own day", () => {
    expect(suggestionOfOffers(DAYS, PEOPLE)).toEqual({ rowId: "o-2027-04-27-16:30-person_ryan", words: "Recommended: Tue, Apr 27 at 4:30 pm · Ryan" })
    expect(recommendedWords({ day: "2027-04-26", start: "09:00", personName: "Tech Two" })).toBe("Recommended: Mon, Apr 26 at 9:00 am · Tech")
  })

  it("is nothing when the days are outside the customer's Preference: that time is the person's call, in the dialog", () => {
    expect(suggestionOfOffers(DAYS.map((d) => ({ ...d, outsidePreference: true })), PEOPLE)).toBeNull()
  })

  it("is nothing before the server answers and nothing when no day is open in the service's dates", () => {
    expect(suggestionOfOffers(undefined, PEOPLE)).toBeNull()
    expect(suggestionOfOffers([], PEOPLE)).toBeNull()
  })

  it("is nothing for an offered day whose person is not on the schedule", () => {
    expect(suggestionOfOffers([day("2027-04-26", { personId: "gone" })], PEOPLE)).toBeNull()
  })
})
