import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { DayCalendar, LOADING_DAY } from "./DayCalendar"

const none = { day: null, start: null }
const offers = (day: string) => [{ day, times: [{ start: "12:00" }] }]

describe("the calendar while the open days are still coming", () => {
  it("draws no day, never December 9999, then shows the real month", () => {
    const { container, rerender } = render(<DayCalendar legend="Pick your day" offers={offers(LOADING_DAY)} value={{ day: LOADING_DAY, start: null }} onChange={() => {}} />)
    expect(container.querySelector('[data-state="loading"]')).not.toBeNull()
    expect(screen.queryByText(/9999/)).toBeNull()
    rerender(<DayCalendar legend="Pick your day" offers={offers("2027-04-19")} value={none} onChange={() => {}} />)
    expect(screen.getByRole("heading", { name: "April 2027" })).toBeInTheDocument()
  })
  it("leaves a month that no longer has a day in it", () => {
    const { rerender } = render(<DayCalendar legend="Pick your day" offers={offers("2027-04-19")} value={none} onChange={() => {}} />)
    rerender(<DayCalendar legend="Pick your day" offers={offers("2027-06-07")} value={none} onChange={() => {}} />)
    expect(screen.getByRole("heading", { name: "June 2027" })).toBeInTheDocument()
  })
})
