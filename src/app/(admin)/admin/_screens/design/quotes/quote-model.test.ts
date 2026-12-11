import { describe, expect, it } from "vitest"
import { agoDays } from "./quote-model"

// A quote is sent on a day, not at a minute: the list's age counts Mountain calendar days and says nothing on the day itself.
describe("agoDays", () => {
  it("says nothing for a quote sent today, however many hours have passed", () => {
    // the API's day arrives as noon UTC (5 am Mountain); 7:55 pm Mountain the same day is still that day
    expect(agoDays("2026-12-10T12:00:00Z", "2026-12-11T02:55:00Z")).toBe("")
  })
  it("counts whole calendar days after that", () => {
    expect(agoDays("2026-12-10T12:00:00Z", "2026-12-11T16:00:00Z")).toBe("1 day ago")
    expect(agoDays("2026-11-03T21:00:00Z", "2026-11-12T16:00:00Z")).toBe("9 days ago")
  })
})
