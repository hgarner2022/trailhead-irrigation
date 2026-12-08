import { afterEach, describe, expect, it, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import { SeasonLine } from "@/components/blocks/SeasonLine"
import { initialState } from "@/app/(checkout)/season-pass/checkout/_screens/checkout-state"
import { customerChangeLine } from "@/app/(admin)/admin/_screens/visit-panel-model"
import { jobsContext, type JobRow } from "@/app/(admin)/admin/_screens/jobs-model"

// The business runs on Mountain time. 2026-12-07T01:30:00Z is Sunday Dec 6, 6:30 pm Mountain: "today" is Dec 6, not Dec 7.
const EVENING = "2026-12-07T01:30:00Z"

afterEach(() => vi.useRealTimers())

describe("today is the Mountain day on screens that read the clock", () => {
  it("the checkout starts on the Mountain day", () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(EVENING))
    expect(initialState().today).toBe("2026-12-06")
  })

  it("the season line's Today marker follows the Mountain month (Mar 31 evening is still before the season)", () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2027-04-01T03:00:00Z"))
    render(<SeasonLine mode="customer" season={2027} />)
    expect(screen.getByText("Before the season")).toBeTruthy()
  })

  it("the office's line about a customer's changes counts the cut-off from the Mountain day", () => {
    // Visit Tue Dec 8: the customer may change it until the end of Sunday Dec 6 Mountain, which is still now.
    expect(customerChangeLine({ scheduledOn: "2026-12-08" } as never, true, EVENING)).toMatch(/^Customer can change online until/)
  })

  it("this season is the Mountain year on New Year's Eve evening", () => {
    const rows = [{ season: 2026 }] as JobRow[]
    expect(jobsContext(rows, "2027-01-01T03:00:00Z")).toBe("1 job this season.")
  })
})
