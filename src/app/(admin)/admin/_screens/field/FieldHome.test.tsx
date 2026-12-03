import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { FieldHomeTab } from "./FieldHomeTab"
import { minutesAt } from "./field-model"
import { NOW, RYAN_STOPS, STOPS, TEAM_STOPS, TODAY } from "./field-fixture"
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
    expect(text).not.toMatch(/Unpaid|Ahead \$|Done \$/)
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
