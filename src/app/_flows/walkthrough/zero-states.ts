import type { StepKey } from "./routes"

// The zero, empty, error and loading screens of the customer walk as steps of their own (Hannah, Dec 1 2026: "zero states weren't added"). Each is one step of the walk in one of
// its "Prototype only" situations (`situations.ts`), so pressing it shows that screen at once, in the frame in use. The Prototype only choices stay under each step.

export interface ZeroState {
  label: string
  step: StepKey
  /** the situation key under that step */
  sit: string
}
const z = (step: StepKey, sit: string, label: string): ZeroState => ({ step, sit, label })

export const ZERO_STATES: { title: string; states: ZeroState[] }[] = [
  {
    title: "Home",
    states: [
      z("empty", "new", "Nothing booked, new customer, April"),
      z("empty", "returning", "Nothing booked, returning, October"),
      z("empty", "offseason", "Nothing booked, January"),
      z("empty", "alldone", "Season Pass, every visit complete"),
      z("empty", "nothingonoffer", "Nothing on offer"),
    ],
  },
  {
    title: "Visits",
    states: [z("list", "none", "No visits at all"), z("list", "past", "Only past visits"), z("visits", "noday", "An unscheduled visit"), z("visits", "nophotos", "A visit with no photos"), z("visits", "refused", "Pick another day, refused"), z("visits", "noopen", "Pick another day, nothing open")],
  },
  {
    title: "Season Pass and receipts",
    states: [z("pass", "none", "Never held a Season Pass"), z("receipts", "nophotos", "A receipt with no photos")],
  },
  {
    title: "Booking",
    states: [z("book", "typed", "The search finds nothing"), z("book", "outside", "An address we do not serve"), z("book", "off", "Repair turned off"), z("book", "full", "No open day")],
  },
  {
    title: "Errors",
    states: [z("empty", "error", "Something went wrong"), z("oldlink", "invoice", "Invoice not found"), z("oldlink", "visit", "Account page not found"), z("quote", "old", "Quote link old or wrong"), z("quote", "replaced", "Quote replaced")],
  },
  {
    title: "Loading",
    states: [z("empty", "loading", "Home loading"), z("list", "loading", "Visits loading"), z("pass", "loading", "Season Pass loading"), z("details", "loading", "Details loading"), z("pay", "loading", "Pay page loading"), z("buypass", "loading", "Season Pass checkout loading")],
  },
]
