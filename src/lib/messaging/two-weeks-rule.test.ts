import { describe, expect, it } from "vitest"
import { dayToldRecently, reminderDaysOf } from "./two-weeks-rule"

// The two-weeks-out message is skipped when the day was sent less than seven days before it goes (customer journeys audit, finding 21).
const NOW = new Date("2027-05-05T11:00:00Z")
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000)

describe("dayToldRecently", () => {
  it("skips the reminder after a Day set three days ago", () => {
    expect(dayToldRecently([{ kind: "date-set", status: "sent", createdAt: daysAgo(3) }], NOW, 14)).toBe(true)
  })
  it("skips the reminder after a Day moved six days ago", () => {
    expect(dayToldRecently([{ kind: "date-moved", status: "delivered", createdAt: daysAgo(6) }], NOW, 14)).toBe(true)
  })
  it("keeps the reminder when the day was sent seven days or more before", () => {
    expect(dayToldRecently([{ kind: "date-set", status: "sent", createdAt: daysAgo(7) }], NOW, 14)).toBe(false)
    expect(dayToldRecently([{ kind: "date-set", status: "sent", createdAt: daysAgo(20) }], NOW, 14)).toBe(false)
  })
  it("keeps the reminder when the day was never sent, or its message failed or was skipped", () => {
    expect(dayToldRecently([], NOW, 14)).toBe(false)
    expect(dayToldRecently([{ kind: "date-set", status: "failed", createdAt: daysAgo(1) }, { kind: "date-moved", status: "skipped", createdAt: daysAgo(1) }], NOW, 14)).toBe(false)
  })
  it("counts only the messages that tell the day", () => {
    expect(dayToldRecently([{ kind: "day-before", status: "sent", createdAt: daysAgo(1) }, { kind: "invoice", status: "sent", createdAt: daysAgo(1) }], NOW, 14)).toBe(false)
  })
  it("counts a queued Day set, which is on its way", () => {
    expect(dayToldRecently([{ kind: "date-set", status: "queued", createdAt: daysAgo(0) }], NOW, 14)).toBe(true)
  })
  it("at the default lead of a week, only a message of the last three days counts", () => {
    expect(dayToldRecently([{ kind: "date-set", status: "sent", createdAt: daysAgo(2) }], NOW)).toBe(true)
    expect(dayToldRecently([{ kind: "date-set", status: "sent", createdAt: daysAgo(3) }], NOW)).toBe(false)
  })
  it("reads the saved lead, and the default for anything else", () => {
    expect(reminderDaysOf(null)).toBe(7)
    expect(reminderDaysOf({ visitReminder: { daysBefore: 14 } })).toBe(14)
    expect(reminderDaysOf({ visitReminder: { daysBefore: 0 } })).toBe(7)
  })
})
