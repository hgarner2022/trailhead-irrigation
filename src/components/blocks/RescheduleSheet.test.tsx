import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

const { refresh } = vi.hoisted(() => ({ refresh: vi.fn() }))
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh, push: () => {}, replace: () => {}, back: () => {}, forward: () => {}, prefetch: () => {} }) }))
import { RescheduleSheet } from "./RescheduleSheet"
import { pickDay } from "./day-calendar-kit"

const days = ["2027-04-29", "2027-04-30", "2027-05-05", "2027-05-07", "2027-05-12"]
const props = { service: "Spring turn-on", address: "480 Briggs St", currentDay: "2027-04-28", days, textHref: "sms:+19706927270?&body=Hi" }

describe("RescheduleSheet", () => {
  it("is the one calendar: the soonest open day selected and marked, the visit's own day marked Your day, one button that names the day and a way to keep the old one", async () => {
    render(<RescheduleSheet {...props} />)
    await userEvent.click(screen.getByRole("button", { name: /^Pick another day/ }))
    expect(screen.getByRole("heading", { name: /^Pick another day/ })).toBeInTheDocument()
    expect(screen.getByRole("grid", { name: "Open days, April 2027" })).toBeInTheDocument()
    // a day only is asked for: no start times, no radios, no list of days with a button for more
    expect(screen.queryByRole("radio")).toBeNull()
    expect(screen.queryByText(/more days/i)).toBeNull()
    expect(screen.getByRole("button", { name: "Thursday, April 29, soonest" })).toHaveAttribute("aria-pressed", "true")
    expect(screen.getByRole("button", { name: "Wednesday, April 28, your day, not open" })).toHaveAttribute("data-current", "true")
    expect(screen.getByText("Your day")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Move it to Thursday, Apr 29" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Keep Wednesday, April 28" })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Text Ryan" })).toHaveAttribute("href", "sms:+19706927270?&body=Hi")
  })

  it("reaches a day in the next month with the arrow", async () => {
    render(<RescheduleSheet {...props} />)
    await userEvent.click(screen.getByRole("button", { name: /^Pick another day/ }))
    await userEvent.click(screen.getByRole("button", { name: "Next month" }))
    await userEvent.click(screen.getByRole("button", { name: "Wednesday, May 5" }))
    expect(screen.getByRole("button", { name: "Move it to Wednesday, May 5" })).toBeInTheDocument()
  })

  it("moves the visit to the chosen day through the action and says it did, with the new day texted", async () => {
    const onPick = vi.fn(async () => ({ ok: true as const }))
    render(<RescheduleSheet {...props} onPick={onPick} />)
    await userEvent.click(screen.getByRole("button", { name: /^Pick another day/ }))
    await userEvent.click(screen.getByRole("button", { name: "Friday, April 30" }))
    await userEvent.click(screen.getByRole("button", { name: "Move it to Friday, Apr 30" }))
    expect(onPick).toHaveBeenCalledWith("2027-04-30")
    expect(await screen.findByRole("heading", { name: "Moved to Friday, April 30." })).toBeInTheDocument()
    expect(screen.getByText("We sent you the new day.")).toBeInTheDocument()
  })

  it("shows the handler's own words when the move is refused, and stays open", async () => {
    render(<RescheduleSheet {...props} onPick={async () => ({ ok: false as const, message: "That day is not one of the days on offer; pick another." })} />)
    await userEvent.click(screen.getByRole("button", { name: /^Pick another day/ }))
    await userEvent.click(screen.getByRole("button", { name: /^Move it to/ }))
    expect(await screen.findByRole("alert")).toHaveTextContent(/^That day is not one of the days on offer; pick another\.$/)
  })

  it("adds Try again, or text Ryan only to its own fallback, when the move failed without a reason", async () => {
    render(<RescheduleSheet {...props} onPick={async () => ({ ok: false as const })} />)
    await userEvent.click(screen.getByRole("button", { name: /^Pick another day/ }))
    await userEvent.click(screen.getByRole("button", { name: /^Move it to/ }))
    expect(await screen.findByRole("alert")).toHaveTextContent("We couldn't save that day. Try again, or text Ryan.")
  })

  it("says Pick a day for a visit with no day, and books the day", async () => {
    const onPick = vi.fn(async () => ({ ok: true as const }))
    render(<RescheduleSheet {...props} currentDay={null} onPick={onPick} />)
    await userEvent.click(screen.getByRole("button", { name: /^Pick a day/ }))
    await userEvent.click(screen.getByRole("button", { name: "Book Thursday, Apr 29" }))
    expect(await screen.findByRole("heading", { name: "You're booked for Thursday, April 29." })).toBeInTheDocument()
  })

  it("says so and offers Text Ryan when no day is open", async () => {
    render(<RescheduleSheet {...props} days={[]} />)
    await userEvent.click(screen.getByRole("button", { name: /^Pick another day/ }))
    expect(screen.getByText("No open days left. Text Ryan.")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Text Ryan" })).toBeInTheDocument()
    expect(screen.queryByRole("radio")).toBeNull()
    expect(screen.queryByRole("grid")).toBeNull()
  })

  it("with slots asks for a time too: the soonest day first, the button waits for a time and then names the day and the time", async () => {
    const onPickTime = vi.fn(async () => ({ ok: true as const }))
    const offers = [{ day: "2027-04-29", times: [{ start: "09:00" }, { start: "10:30" }] }, { day: "2027-04-30", times: [{ start: "13:00" }] }]
    render(<RescheduleSheet {...props} offers={offers} onPickTime={onPickTime} currentStart="10:30" />)
    await userEvent.click(screen.getByRole("button", { name: /^Pick another day/ }))
    expect(screen.getByRole("heading", { name: "Pick another day and time" })).toBeInTheDocument()
    // these are other days: 10:30 on one of them is not her own time
    expect(screen.queryByText(/Your own time/)).toBeNull()
    expect(screen.getByRole("button", { name: "Tap a time" })).toBeDisabled()
    await userEvent.click(screen.getByRole("radio", { name: "10:30 am" }))
    await userEvent.click(screen.getByRole("button", { name: "Move it to Thursday, April 29 at 10:30 am" }))
    expect(onPickTime).toHaveBeenCalledWith({ day: "2027-04-29", start: "10:30" })
    expect(await screen.findByText("We sent you the new time.")).toBeInTheDocument()
  })

  it("says her own time is offered again only on her own day, and only while that start is open", async () => {
    const own = { day: props.currentDay, times: [{ start: "09:00" }, { start: "10:30" }] }
    const other = { day: "2027-04-30", times: [{ start: "10:30" }] }
    const line = "Your own time, 10:30 am, is offered again."
    const view = render(<RescheduleSheet {...props} offers={[own, other]} onPickTime={async () => ({ ok: true as const })} currentStart="10:30" />)
    await userEvent.click(screen.getByRole("button", { name: /^Pick another day/ }))
    await pickDay(screen, userEvent, own.day)
    expect(screen.getByText(line)).toBeInTheDocument()
    await pickDay(screen, userEvent, other.day)
    expect(screen.queryByText(line)).toBeNull()
    view.rerender(<RescheduleSheet {...props} offers={[{ ...own, times: [{ start: "09:00" }] }, other]} onPickTime={async () => ({ ok: true as const })} currentStart="10:30" />)
    await pickDay(screen, userEvent, own.day)
    expect(screen.queryByText(line)).toBeNull()
  })

  it("holds the time when it is tapped, and never when only a day is tapped", async () => {
    const onHold = vi.fn()
    const offers = [{ day: "2027-04-29", times: [{ start: "09:00" }, { start: "10:30" }] }]
    render(<RescheduleSheet {...props} offers={offers} onPickTime={async () => ({ ok: true as const })} onHold={onHold} />)
    await userEvent.click(screen.getByRole("button", { name: /^Pick another day/ }))
    expect(onHold).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole("radio", { name: "9:00 am" }))
    expect(onHold).toHaveBeenCalledWith({ day: "2027-04-29", start: "09:00" })
  })

  it("a time taken a moment ago: says the handler's words, reloads the offers, and clears the pick once the time is gone", async () => {
    refresh.mockClear()
    const gone = "That day is not one of the days on offer; pick another."
    const onPickTime = vi.fn(async () => ({ ok: false as const, message: gone }))
    const offers = [{ day: "2027-04-29", times: [{ start: "09:00" }, { start: "10:30" }] }, { day: "2027-04-30", times: [{ start: "13:00" }] }]
    const { rerender } = render(<RescheduleSheet {...props} offers={offers} onPickTime={onPickTime} />)
    await userEvent.click(screen.getByRole("button", { name: /^Pick another day/ }))
    await userEvent.click(screen.getByRole("radio", { name: "9:00 am" }))
    await userEvent.click(screen.getByRole("button", { name: /^Move it to/ }))
    expect(await screen.findByRole("alert")).toHaveTextContent(gone)
    expect(refresh).toHaveBeenCalled()
    // the page reloads without 9:00 am
    rerender(<RescheduleSheet {...props} offers={[{ day: "2027-04-29", times: [{ start: "10:30" }] }, offers[1]!]} onPickTime={onPickTime} />)
    expect(screen.getByRole("button", { name: "Tap a time" })).toBeDisabled()
  })
})
