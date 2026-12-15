import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"
import { STILL_GET, UNSUBSCRIBE_DONE, UNSUBSCRIBE_FAILED, UNSUBSCRIBE_TITLE, UnsubscribeScreen } from "./UnsubscribeScreen"
import { UNSUBSCRIBE_NOT_FOUND_LINE, UnsubscribeNotFound } from "./UnsubscribeNotFound"

describe("UnsubscribeScreen", () => {
  it("opening it changes nothing: one heading, one button, and the action has not run", () => {
    const onUnsubscribe = vi.fn()
    render(<UnsubscribeScreen onUnsubscribe={onUnsubscribe} />)
    expect(screen.getByRole("heading", { level: 1, name: UNSUBSCRIBE_TITLE })).toBeInTheDocument()
    expect(screen.getAllByRole("button")).toHaveLength(1)
    expect(onUnsubscribe).not.toHaveBeenCalled()
  })

  it("pressing the button records it once and says so", async () => {
    const onUnsubscribe = vi.fn(async () => ({ ok: true as const }))
    render(<UnsubscribeScreen onUnsubscribe={onUnsubscribe} />)
    await userEvent.click(screen.getByRole("button", { name: "Unsubscribe" }))
    expect(await screen.findByRole("heading", { level: 1, name: UNSUBSCRIBE_DONE })).toBeInTheDocument()
    expect(screen.getByText(STILL_GET)).toBeInTheDocument()
    expect(screen.queryByRole("button")).toBeNull()
    expect(onUnsubscribe).toHaveBeenCalledTimes(1)
  })

  it("says so when it could not save, and keeps the button so the customer can try again", async () => {
    const onUnsubscribe = vi.fn(async () => ({ ok: false as const, message: UNSUBSCRIBE_FAILED }))
    render(<UnsubscribeScreen onUnsubscribe={onUnsubscribe} />)
    await userEvent.click(screen.getByRole("button", { name: "Unsubscribe" }))
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent(UNSUBSCRIBE_FAILED))
    expect(screen.getByRole("button", { name: "Unsubscribe" })).toBeEnabled()
  })

  it("uses no em dash and no exclamation mark", () => {
    for (const words of [UNSUBSCRIBE_TITLE, UNSUBSCRIBE_DONE, STILL_GET, UNSUBSCRIBE_FAILED, UNSUBSCRIBE_NOT_FOUND_LINE]) expect(words).not.toMatch(/[—–!]/)
  })
})

describe("UnsubscribeNotFound", () => {
  it("says the link is old or wrong and offers Text Ryan, with nothing to press that changes anything", () => {
    render(<UnsubscribeNotFound />)
    expect(screen.getByText(UNSUBSCRIBE_NOT_FOUND_LINE)).toBeInTheDocument()
    expect(screen.getByRole("link", { name: /Text Ryan/ }).getAttribute("href")).toMatch(/^sms:\+19706927270/)
    expect(screen.queryByRole("button", { name: "Unsubscribe" })).toBeNull()
  })
})
