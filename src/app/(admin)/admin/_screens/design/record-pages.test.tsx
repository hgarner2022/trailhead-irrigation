// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"
import { ToastProvider } from "@/components/blocks/Toast"
import { CustomerPage } from "./CustomerPage"
import { customerPageOf } from "./customer-fixtures"
import { JobPage } from "./JobPage"
import { jobPageOf } from "./job-fixtures"

// Decision 2 of the panels-to-pages plan: the prototype features with no backend yet are in the code but drawn only when a page is given `unbuilt`.
// By default none of them is on the page, so the pages can ship.

afterEach(cleanup)

/** Opens the header's More menu, where an unbuilt item would be. */
const openMore = () => {
  const footer = document.querySelector("[data-slot=record-page-actions] [data-slot=record-footer]") as HTMLElement | null
  const more = footer && within(footer).queryByRole("button", { name: "More" })
  if (more) fireEvent.pointerDown(more, { button: 0, ctrlKey: false })
}
const checklist = () => document.getElementById("checklist-h")
const UNBUILT_WORDS = [/^Archive/, /^Merge$/, /^Delete/, /^New quote$/, /Do not service/]

describe("the pages as they ship (unbuilt off)", () => {
  it("draws no Archive, Merge, Delete, New quote, Do not service, Quotes, Photos or Collect payment on a customer", () => {
    render(<ToastProvider><CustomerPage customer={{ ...customerPageOf("pass-holder"), doNotService: { reason: "Gate locked" }, statusFacts: { ...customerPageOf("pass-holder").statusFacts, archivedAt: "2026-11-20" } }} /></ToastProvider>)
    openMore()
    for (const word of UNBUILT_WORDS) expect(screen.queryAllByText(word)).toHaveLength(0)
    expect(screen.queryByRole("heading", { name: "Quotes" })).toBeNull()
    expect(screen.queryByText("Photos from the customer")).toBeNull()
    expect(document.querySelector("[data-slot=archived-banner]")).toBeNull()
    expect(within(document.querySelector("[data-slot=record-page-actions]") as HTMLElement).queryByRole("button", { name: "Collect payment" })).toBeNull()
  })
  it("draws no Checklist and no Delete job on a job", () => {
    render(<ToastProvider><JobPage job={jobPageOf("active")} /></ToastProvider>)
    expect(checklist()).toBeNull()
    cleanup()
    render(<ToastProvider><JobPage job={jobPageOf("unscheduled")} /></ToastProvider>)
    openMore()
    expect(screen.queryAllByText(/Delete job|can't be deleted/)).toHaveLength(0)
  })
  it("draws them all again with unbuilt", () => {
    render(<ToastProvider><JobPage job={jobPageOf("active")} unbuilt /></ToastProvider>)
    expect(checklist()).not.toBeNull()
    cleanup()
    render(<ToastProvider><JobPage job={jobPageOf("unscheduled")} unbuilt /></ToastProvider>)
    openMore()
    expect(screen.getByRole("menuitem", { name: "Delete job" })).toBeInTheDocument()
  })
})
