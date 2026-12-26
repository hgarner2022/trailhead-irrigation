import { render } from "@testing-library/react"
import { beforeAll, describe, expect, it, vi } from "vitest"
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import type { Pass } from "@/lib/admin/types"
import type { BookLinks } from "@/lib/booking-links"
import { PassPageScreen } from "../pass/_screens/PassPageScreen"
import { andrea, canceledRepairJob, dana, passJobCanceled, passJobCanceledVisit, repairJob, TODAY } from "./account-fixtures"
import { HomeScreen } from "./HomeScreen"
import { VisitScreen } from "./VisitScreen"
import { VisitsScreen } from "./VisitsScreen"

// Every booking link of the account, with APP_BOOKING_LINKS off (no `book` given: exactly today's addresses) and on.
beforeAll(() => {
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} })
})

const ON: BookLinks = { on: true, bookable: ["season-pass", "spring-turn-on", "fall-blowout", "inspection", "repair"] }
const pass = snapshot.passes[0] as Pass
const canceledPass: Pass = { ...pass, status: "cancelled" }
const booking = () => [...document.querySelectorAll("a")].map((a) => a.getAttribute("href")!).filter((h) => /^\/book(ing)?(\?|$)/.test(h))

const cases: { name: string; ui: (book?: BookLinks) => React.ReactElement; off: string[]; on: string[] }[] = [
  {
    // the Season Pass card priced Dana's own yard (8 zones on her property), so its button carries the zones into the form
    name: "Home with nothing booked: the offer cards, Book a visit and the Season Pass card",
    ui: (book) => <HomeScreen customer={dana} jobs={[repairJob]} today={TODAY} book={book} />,
    off: ["/book?service=spring-turn-on", "/book?service=repair", "/book", "/book?service=season-pass"],
    on: ["/booking?service=spring-turn-on", "/booking?service=repair", "/booking", "/booking?service=season-pass&zones=8"],
  },
  { name: "Home's empty card, nothing on offer", ui: (book) => <HomeScreen customer={dana} jobs={[passJobCanceled]} today={TODAY} catalogue={[]} book={book} />, off: ["/book"], on: ["/booking"] },
  { name: "Home under a canceled pass", ui: (book) => <HomeScreen customer={andrea} jobs={[passJobCanceled]} today={TODAY} catalogue={[]} pass={canceledPass} book={book} />, off: ["/book", "/book"], on: ["/booking", "/booking"] },
  { name: "Visits with none", ui: (book) => <VisitsScreen customer={dana} jobs={[]} today={TODAY} book={book} />, off: ["/book"], on: ["/booking"] },
  { name: "Visits with only past ones", ui: (book) => <VisitsScreen customer={dana} jobs={[repairJob]} today={TODAY} book={book} />, off: ["/book"], on: ["/booking"] },
  { name: "a canceled repair", ui: (book) => <VisitScreen customer={andrea} job={canceledRepairJob} visitId="v8" today={TODAY} book={book} />, off: ["/book"], on: ["/booking?service=repair"] },
  { name: "a canceled pass turn-on", ui: (book) => <VisitScreen customer={andrea} job={passJobCanceledVisit} visitId="v1" today={TODAY} book={book} />, off: ["/book"], on: ["/booking?service=spring-turn-on"] },
  { name: "the Season Pass tab of a canceled pass", ui: (book) => <PassPageScreen pass={canceledPass} today={TODAY} book={book} />, off: ["/book"], on: ["/booking"] },
]

describe("the account's booking links", () => {
  for (const c of cases) {
    it(`${c.name}: today's with the switch off, the booking form with it on`, () => {
      const { unmount } = render(c.ui())
      expect(booking()).toEqual(c.off)
      unmount()
      render(c.ui(ON))
      expect(booking()).toEqual(c.on)
    })
  }
})
