import { describe, expect, it } from "vitest"
import type { Person } from "@/lib/admin/types"
import { daysInPreference } from "@/components/blocks/unscheduled-worklist-model"
import { preferenceWeek, weekDaysShown } from "./schedule-prototype-view"

// The Unscheduled list's "Go to" (Dec 26 2026): the owner's "Early May" group offered "Go to Apr 26", the week BEFORE its first weekday, because May 1 2027 is a Saturday nobody works: the week
// it landed on showed none of the Preference's days, so the link stayed and led nowhere.

const weekdays = { id: "p1", name: "Ryan Garner", workingDays: ["mon", "tue", "wed", "thu", "fri"] } as unknown as Person
const EARLY_MAY_2027 = { from: "2027-05-01", to: "2027-05-15" }

describe("preferenceWeek", () => {
  it("skips the week that shows none of the Preference's days", () => {
    const to = preferenceWeek(EARLY_MAY_2027, [weekdays], [])
    expect(to).toEqual({ week: "2027-05-03", day: "2027-05-03" })
    expect(daysInPreference(weekDaysShown(to.week, [weekdays], []), EARLY_MAY_2027).length).toBeGreaterThan(0)
  })
  it("keeps the first week when it shows a day of the Preference: its start is a weekday, or the weekend is on the calendar", () => {
    expect(preferenceWeek({ from: "2028-05-01", to: "2028-05-15" }, [weekdays], [])).toEqual({ week: "2028-05-01", day: "2028-05-01" })
    expect(preferenceWeek({ from: "2027-11-11", to: "2027-11-20" }, [weekdays], [])).toEqual({ week: "2027-11-08", day: "2027-11-11" })
    const saturdays = { ...weekdays, workingDays: [...weekdays.workingDays, "sat"] } as unknown as Person
    expect(preferenceWeek(EARLY_MAY_2027, [saturdays], [])).toEqual({ week: "2027-04-26", day: "2027-05-01" })
  })
  it("falls back to the Preference's first day when no week shows one", () => {
    expect(preferenceWeek({ from: "2027-05-01", to: "2027-05-02" }, [weekdays], [])).toEqual({ week: "2027-04-26", day: "2027-05-01" })
  })
})
