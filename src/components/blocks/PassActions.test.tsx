import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import { DEFAULT_TIMING } from "@/lib/settings/season-windows"
import type { Pass } from "@/lib/admin/types"
import { PassActions } from "./PassActions"

const pass = (snapshot.passes as Pass[])[3]!
const timing = pass.timing ?? DEFAULT_TIMING
const offers = (today: string, voice: "customer" | "admin" = "customer") => {
  const { unmount } = render(<PassActions pass={{ ...pass, timing }} today={today} voice={voice} include={["inspection"]} />)
  const shown = screen.queryByRole("button", { name: "Add mid-season inspection" }) !== null
  unmount()
  return shown
}

describe("Add mid-season inspection is offered only while the server would take it", () => {
  const { opens, closes } = timing.windows.inspection
  it("to a customer until the day its dates open", () => {
    expect(offers(`${pass.season}-01-05`)).toBe(true)
    expect(offers(`${pass.season}-${opens}`)).toBe(false)
    expect(offers(`${pass.season}-11-05`)).toBe(false)
  })
  it("to the office while its dates are open", () => {
    expect(offers(`${pass.season}-${closes}`, "admin")).toBe(true)
    expect(offers(`${pass.season}-12-01`, "admin")).toBe(false)
  })
})
