// @vitest-environment jsdom
import { act, render } from "@testing-library/react"
import { renderToString } from "react-dom/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { DayTimeOffer } from "@/lib/booking/day-time"
import { SERVICE_LIST } from "@/lib/services"
import type { OffersFor } from "./_screens/booking-groups"

// Open days that could not be read are asked for again and never handed to the form as "no day is open", which would turn a booking into a request (backend check, Dec 23 2026).
const m = vi.hoisted(() => ({ loadOffers: vi.fn(), seen: [] as DayTimeOffer[][] }))
vi.mock("./actions", () => ({ loadOffers: m.loadOffers, loadPassOffers: vi.fn(), lookUpAddress: vi.fn(), checkEmail: vi.fn() }))
vi.mock("./_screens/BookingForm", () => ({
  BookingForm: ({ offersFor }: { offersFor: OffersFor }) => {
    m.seen.push(offersFor("visit", 60, "Erie", "2027-04-22", undefined, { serviceKey: "repair", zones: 6 }))
    return null
  },
}))
import { BookingClient } from "./BookingClient"

const DAYS: DayTimeOffer[] = [{ day: "2027-04-26", times: [{ start: "09:00" }] }]
const pass = (seconds: number) => act(() => vi.advanceTimersByTimeAsync(seconds * 1000))

beforeEach(() => { vi.useFakeTimers(); m.seen = []; m.loadOffers.mockReset() })
afterEach(() => { vi.useRealTimers() })

describe("the open days of the live form", () => {
  it("asks again after a failure, and the form never reads the failure as an empty calendar", async () => {
    m.loadOffers.mockResolvedValueOnce(null).mockRejectedValueOnce(new Error("offline")).mockResolvedValue(DAYS)
    render(<BookingClient services={SERVICE_LIST} today="2027-04-21" />)
    await pass(0)
    expect(m.loadOffers).toHaveBeenCalledTimes(1)
    await pass(3)
    await pass(10)
    expect(m.loadOffers).toHaveBeenCalledTimes(3)
    expect(m.seen.at(-1)).toEqual(DAYS)
    for (const list of m.seen) expect(list).not.toEqual([])
  })

  it("an empty answer is an answer: asked once", async () => {
    m.loadOffers.mockResolvedValue([])
    render(<BookingClient services={SERVICE_LIST} today="2027-04-21" />)
    await pass(120)
    expect(m.loadOffers).toHaveBeenCalledTimes(1)
    expect(m.seen.at(-1)).toEqual([])
  })

  it("asks nothing while the server renders the page: a signed-in customer's town is known from the first render", () => {
    renderToString(<BookingClient services={SERVICE_LIST} today="2027-04-21" />)
    expect(m.loadOffers).not.toHaveBeenCalled()
    // still being read, never "no day is open"
    expect(m.seen.at(-1)).not.toEqual([])
  })
})
