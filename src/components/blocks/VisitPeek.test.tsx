import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"
import { VisitPeek, type VisitPeekProps } from "./VisitPeek"

function media(wide: boolean) {
  vi.stubGlobal("matchMedia", vi.fn((q: string) => ({ matches: wide, media: q, addEventListener: vi.fn(), removeEventListener: vi.fn() })))
}
afterEach(() => vi.unstubAllGlobals())

const base: VisitPeekProps = { customer: "Willow Dr", service: "Fall blowout", when: "Wed, Nov 18, 8:00 to 9:00 am", length: "1 h", who: "Ryan Garner", address: "Willow Dr, Erie", job: "Fall blowout at Willow Dr", canMarkDone: false, onEdit: () => {}, onMarkDone: () => {}, onOpenJob: () => {}, onClose: () => {} }

describe("VisitPeek", () => {
  it("is the docked card from 768 and the full-height sheet only below it", () => {
    const at = (px: number) => vi.stubGlobal("matchMedia", vi.fn((q: string) => ({ matches: Number(/min-width:\s*(\d+)px/.exec(q)?.[1] ?? 0) <= px, media: q, addEventListener: vi.fn(), removeEventListener: vi.fn() })))
    for (const px of [768, 1024, 1279]) {
      at(px)
      const { unmount } = render(<VisitPeek {...base} />)
      expect(screen.getByRole("complementary", { name: "Willow Dr" })).toHaveAttribute("data-mode", "docked")
      unmount()
    }
    at(767)
    render(<VisitPeek {...base} />)
    expect(screen.queryByRole("complementary", { name: "Willow Dr" })).toBeNull()
    expect(screen.getByRole("dialog", { name: "Willow Dr" })).toBeInTheDocument()
  })
  it("is a non-modal aside from 1280 that names the customer and lists the facts in the product's words", () => {
    media(true)
    render(<VisitPeek {...base} />)
    const aside = screen.getByRole("complementary", { name: "Willow Dr" })
    expect(aside).toHaveAttribute("data-mode", "docked")
    expect(screen.queryByRole("dialog")).toBeNull()
    for (const word of ["Service", "When", "Length", "Who", "Where", "Job"]) expect(screen.getByText(word)).toBeInTheDocument()
    expect(screen.getByText("Wed, Nov 18, 8:00 to 9:00 am")).toBeInTheDocument()
  })
  it("offers Edit and Open job, and Mark complete only for a visit today or earlier that is not complete", async () => {
    media(true)
    const onEdit = vi.fn()
    const onOpenJob = vi.fn()
    const onMarkDone = vi.fn()
    const { rerender } = render(<VisitPeek {...base} onEdit={onEdit} onOpenJob={onOpenJob} onMarkDone={onMarkDone} />)
    expect(screen.queryByRole("button", { name: "Mark complete" })).toBeNull()
    await userEvent.click(screen.getByRole("button", { name: "Edit" }))
    await userEvent.click(screen.getByRole("button", { name: "Open job" }))
    expect(onEdit).toHaveBeenCalledOnce()
    expect(onOpenJob).toHaveBeenCalledOnce()
    rerender(<VisitPeek {...base} canMarkDone onMarkDone={onMarkDone} />)
    await userEvent.click(screen.getByRole("button", { name: "Mark complete" }))
    expect(onMarkDone).toHaveBeenCalledOnce()
    rerender(<VisitPeek {...base} canMarkDone done />)
    expect(screen.queryByRole("button", { name: "Mark complete" })).toBeNull()
    expect(screen.getByText("Complete")).toBeInTheDocument()
  })
  it("has exactly one filled button: Mark complete when it shows, else Edit", () => {
    media(true)
    const filled = () => screen.getAllByRole("button").filter((b) => b.className.includes("bg-primary-dark"))
    const { rerender } = render(<VisitPeek {...base} />)
    expect(filled().map((b) => b.textContent)).toEqual(["Edit"])
    rerender(<VisitPeek {...base} canMarkDone />)
    expect(filled().map((b) => b.textContent)).toEqual(["Mark complete"])
  })
  it("closes with Escape and with its Close button", async () => {
    media(true)
    const onClose = vi.fn()
    render(<VisitPeek {...base} onClose={onClose} />)
    await userEvent.keyboard("{Escape}")
    expect(onClose).toHaveBeenCalledTimes(1)
    await userEvent.click(screen.getByRole("button", { name: "Close panel" }))
    expect(onClose).toHaveBeenCalledTimes(2)
  })
  it("moves focus to its heading when it opens", () => {
    media(true)
    render(<VisitPeek {...base} />)
    expect(screen.getByRole("heading", { name: "Willow Dr" })).toHaveFocus()
  })
  it("links Directions to the maps app for the address, named with the street", () => {
    media(true)
    render(<VisitPeek {...base} address="480 Briggs St, Erie" />)
    const link = screen.getByRole("link", { name: /480 Briggs St/ })
    expect(link).toHaveTextContent("Directions")
    expect(link).toHaveAttribute("href", "https://www.google.com/maps/dir/?api=1&destination=480%20Briggs%20St%2C%20Erie")
    expect(link).toHaveAttribute("target", "_blank")
    expect(link).toHaveAttribute("rel", "noopener noreferrer")
  })
})
