// @vitest-environment jsdom
import { render } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { FIXTURE_HOME } from "@/lib/places/fixture"
import { BookingForm, type BookingFormProps } from "./BookingForm"

// An error is said once, under its field (Hannah, Nov 30 2026): after a Continue that could not pass, no message appears twice on any step.
const home = { address: FIXTURE_HOME.label, place: FIXTURE_HOME, town: "Erie" as const }
const steps: [string, Partial<BookingFormProps>][] = [
  ["address", { initial: { step: "address", attempted: true } }],
  ["service", { initial: { step: "service", fields: home, attempted: true } }],
  ["quote service", { initial: { step: "quote-service", quote: true, fields: home, attempted: true } }],
  ["details", { initial: { step: "details", service: "spring-turn-on", fields: home, attempted: true } }],
  ["pass details", { today: "2027-04-14", initial: { step: "details", service: "season-pass", fields: home, attempted: true } }],
  ["contact", { initial: { step: "contact", service: "spring-turn-on", fields: home, attempted: true } }],
  ["pass contact", { today: "2027-04-14", initial: { step: "contact", service: "season-pass", fields: home, attempted: true } }],
]

describe("the booking form says an error once", () => {
  for (const [name, props] of steps) {
    it(name, () => {
      const { container } = render(<BookingForm {...props} />)
      const said = [...container.querySelectorAll("[role=alert], .text-destructive, [id$=problem], [id$=error]")].map((el) => el.textContent?.trim() ?? "").filter(Boolean)
      expect(said.length).toBeGreaterThan(0)
      expect(new Set(said).size, said.join(" | ")).toBe(said.length)
    })
  }
})
