import { describe, expect, it, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import { MessageDialog } from "./design/MessageDialog"
import { MessageRedirectProvider } from "./message-redirect"
import type { ConfirmFacts } from "./design/confirm-copy"

// The office's message dialog is a desktop modal. In the phone app (Hannah, Dec 4 2026: "This is for desktop") it must never be drawn: it opens the customer's conversation instead.
const facts = { first: "Abby", customer: "Abby Reed", channel: "text", phone: "(970) 555-6143", email: "abby.reed@example.com", service: "", amount: "", address: "", dueOn: "" } as ConfirmFacts

describe("MessageDialog inside the phone app", () => {
  it("draws no dialog, opens the customer's conversation and closes itself", () => {
    const open = vi.fn()
    const onClose = vi.fn()
    render(<MessageRedirectProvider value={open}><MessageDialog facts={facts} onClose={onClose} onSend={vi.fn()} /></MessageRedirectProvider>)
    expect(screen.queryByRole("dialog")).toBeNull()
    expect(document.querySelector("[data-slot=message-dialog]")).toBeNull()
    expect(open).toHaveBeenCalledWith(facts)
    expect(onClose).toHaveBeenCalled()
  })

  it("is the office's dialog, unchanged, everywhere else", () => {
    render(<MessageDialog facts={facts} onClose={vi.fn()} onSend={vi.fn()} />)
    expect(screen.getByRole("dialog", { name: "Send a message" })).toBeInTheDocument()
    expect(screen.getByRole("radio", { name: "Text to (970) 555-6143" })).toBeInTheDocument()
    expect(screen.getByPlaceholderText("What do you want to tell Abby?")).toBeInTheDocument()
  })
})
