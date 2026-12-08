import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { FieldHomeTab } from "./FieldHomeTab"
import { minutesAt } from "./field-model"
import { LATE_NOW, NOW, PAST_WINDOW, RYAN_STOPS, STOPS, TEAM_STOPS, TODAY } from "./field-fixture"
import { needRowsFor } from "./field-app-lists"
import { greetingFor } from "./field-view"

// Home is one component for both roles (Dec 3 2026). A tech is handed only his own stops, and even when someone else's are passed in by mistake nothing of them, and no day total, reaches the screen.
const base = { team: TEAM_STOPS, teamName: "Aaron Lee", meName: "Ryan Garner", day: TODAY, now: minutesAt(NOW), needRows: [], sent: [], who: "Ryan", onOpen: vi.fn(), onMyWay: vi.fn(async () => ({ ok: true as const })), onNeeds: vi.fn(), onSchedule: vi.fn() }

describe("Home for a tech", () => {
  it("shows only his own visits and counts: no one else's customer, street, name or count, no money total, no People", () => {
    // the tech is Aaron: his own stops are his world's, the other person in it is Ryan
    const { container } = render(<FieldHomeTab {...base} role="tech" who="Aaron" meName="Aaron Lee" teamName="Ryan Garner" team={RYAN_STOPS} mine={STOPS} />)
    const text = container.textContent ?? ""
    for (const s of RYAN_STOPS) {
      expect(text).not.toContain(s.customer)
      expect(text).not.toContain(s.street)
    }
    expect(text).not.toContain("Ryan Garner")
    expect(screen.queryByRole("heading", { name: "People" })).toBeNull()
    expect(text).not.toMatch(/Unpaid|Ahead \$|Complete \$/)
    expect(text).not.toMatch(/visits · \$/)
    expect(text).toContain("5 visits")
    expect(text).toContain("1 of 5 complete")
  })
  it("greets by the hour with the first name", () => {
    expect(greetingFor(11 * 60 + 20, "Ryan")).toBe("Good morning, Ryan")
    expect(greetingFor(13 * 60, "Ryan")).toBe("Good afternoon, Ryan")
    expect(greetingFor(18 * 60, "Ryan")).toBe("Good evening, Ryan")
  })
})

describe("Home for Ryan", () => {
  it("counts the whole business and keeps his own visits as the cards", () => {
    const { container } = render(<FieldHomeTab {...base} role="admin" mine={RYAN_STOPS} />)
    expect(container.textContent).toContain("10 visits · $")
    expect(screen.getByText("Next visit · Ryan Garner")).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "People" })).toBeInTheDocument()
  })
})

// The day line's counts are read from the one sample world, never typed (Dec 3 2026, review item 8). At the story's 11:20 am nothing of today is past its window, so the line has no late count; Needs action's "Nick's repair on Nov 11 is late"
// is a visit of an EARLIER day (the office's Today leaves those to Needs action). At 12:30 pm the 11:30 blowout is past its window and the line says so, for each role.
describe("the day line counts", () => {
  const line = (c: HTMLElement) => c.querySelector("[data-slot=field-home-map] p")?.textContent ?? ""
  it("Ryan: three of ten complete and no late count at 11:20 am", () => {
    const { container } = render(<FieldHomeTab {...base} role="admin" mine={RYAN_STOPS} />)
    expect(line(container)).toContain("10 visits")
    expect(line(container)).toContain("3 of 10 complete")
    expect(line(container)).not.toMatch(/late/)
  })
  it("Aaron: one of five complete, no late count, while his Needs action says a visit of Nov 11 is late", () => {
    const rows = needRowsFor("tech", STOPS, TODAY)
    expect(rows.some((r) => /Nov 11 is late/.test(r.message))).toBe(true)
    const { container } = render(<FieldHomeTab {...base} role="tech" who="Aaron" meName="Aaron Lee" teamName="Ryan Garner" team={RYAN_STOPS} mine={STOPS} needRows={rows} />)
    expect(line(container)).toContain("1 of 5 complete")
    expect(line(container)).not.toMatch(/late/)
  })
  it("at 12:30 pm the late count appears for both roles and done + ahead + late is every visit", () => {
    const now = minutesAt(LATE_NOW)
    const tech = render(<FieldHomeTab {...base} now={now} role="tech" who="Aaron" meName="Aaron Lee" teamName="Ryan Garner" team={RYAN_STOPS} mine={PAST_WINDOW} />)
    expect(line(tech.container)).toContain("5 visits")
    expect(line(tech.container)).toMatch(/1 of 5 complete, 1 late/)
    tech.unmount()
    const admin = render(<FieldHomeTab {...base} now={now} role="admin" mine={RYAN_STOPS} team={PAST_WINDOW} />)
    expect(line(admin.container)).toContain("10 visits")
    expect(line(admin.container)).toMatch(/complete, 1 late/)
  })
})
