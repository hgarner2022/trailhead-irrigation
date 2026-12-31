import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"
import { TimeOffRequestDialog } from "./TimeOffRequestDialog"
import { TimeOffRequests } from "./TimeOffRequests"
import type { TimeOffRequest } from "./time-off-requests"

const base: TimeOffRequest = { id: "r1", personId: "p", personName: "Aaron Lee", from: "2027-04-23", to: "2027-04-23", start: null, end: null, note: "Family in the city", state: "pending" }
const approved: TimeOffRequest = { ...base, id: "r2", from: "2027-05-03", to: "2027-05-05", note: "", state: "approved" }
const declined: TimeOffRequest = { ...base, id: "r3", from: "2027-04-16", to: "2027-04-16", note: "", state: "declined", declineNote: "Can you take the Monday?" }

describe("TimeOffRequests", () => {
  it("mine: Withdraw while it waits, Remove once approved, the admin's line and no button when declined", async () => {
    const onRemove = vi.fn()
    render(<TimeOffRequests list={[approved, declined, base]} audience="mine" onRemove={onRemove} />)
    const rows = screen.getAllByRole("listitem")
    expect(rows.map((r) => r.getAttribute("data-state"))).toEqual(["pending", "declined", "approved"])
    expect(within(rows[0]).getByText("Pending")).toBeInTheDocument()
    expect(within(rows[0]).getByText("Family in the city")).toBeInTheDocument()
    expect(within(rows[1]).getByText("Can you take the Monday?")).toBeInTheDocument()
    expect(within(rows[1]).queryByRole("button")).toBeNull()
    await userEvent.click(within(rows[0]).getByRole("button", { name: "Withdraw time off Fri, Apr 23" }))
    expect(onRemove).toHaveBeenCalledWith(base)
    expect(within(rows[2]).getByRole("button", { name: "Remove time off Mon, May 3 to Wed, May 5" })).toBeInTheDocument()
  })
  it("approver: names the person and offers Review only on what waits", async () => {
    const onReview = vi.fn()
    render(<TimeOffRequests list={[base, approved]} audience="approver" onReview={onReview} />)
    expect(screen.getByText("Aaron Lee, Fri, Apr 23")).toBeInTheDocument()
    expect(screen.getAllByRole("button")).toHaveLength(1)
    await userEvent.click(screen.getByRole("button", { name: /^Review time off request, Aaron Lee/ }))
    expect(onReview).toHaveBeenCalledWith(base)
  })
  it("approver, under the person's own name: the days alone", () => {
    render(<TimeOffRequests list={[base]} audience="approver" unnamed onReview={() => {}} />)
    expect(screen.getByText("Fri, Apr 23")).toBeInTheDocument()
    expect(screen.queryByText(/Aaron Lee,/)).toBeNull()
  })
  it("says the line for none, or nothing", () => {
    const { container, rerender } = render(<TimeOffRequests list={[]} audience="mine" none="None" />)
    expect(screen.getByText("None")).toBeInTheDocument()
    rerender(<TimeOffRequests list={[]} audience="mine" />)
    expect(container).toBeEmptyDOMElement()
  })
})

describe("TimeOffRequestDialog", () => {
  const inside = [{ id: "v1", label: "Cassie, Erie" }, { id: "v2", label: "Dana, Lafayette" }]
  const props = (extra: Partial<React.ComponentProps<typeof TimeOffRequestDialog>> = {}) => ({ request: { ...base, inside }, open: true, onOpenChange: () => {}, onApprove: () => {}, onDecline: () => {}, ...extra })

  it("shows who, when, the note and the visits inside", () => {
    render(<TimeOffRequestDialog {...props()} />)
    const dialog = screen.getByRole("dialog", { name: "Time off request" })
    expect(within(dialog).getByText("Aaron Lee")).toBeInTheDocument()
    expect(within(dialog).getByText("Fri, Apr 23")).toBeInTheDocument()
    expect(within(dialog).getByText("Family in the city")).toBeInTheDocument()
    expect(within(dialog).getByRole("status")).toHaveTextContent("Cassie, Erie")
  })
  it("Approve answers and closes", async () => {
    const onApprove = vi.fn()
    const onOpenChange = vi.fn()
    render(<TimeOffRequestDialog {...props({ onApprove, onOpenChange })} />)
    await userEvent.click(screen.getByRole("button", { name: "Approve" }))
    expect(onApprove).toHaveBeenCalledTimes(1)
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
  it("Decline asks for an optional line first, and Back returns", async () => {
    const onDecline = vi.fn()
    render(<TimeOffRequestDialog {...props({ onDecline })} />)
    await userEvent.click(screen.getByRole("button", { name: "Decline" }))
    expect(onDecline).not.toHaveBeenCalled()
    expect(screen.queryByRole("button", { name: "Approve" })).toBeNull()
    await userEvent.click(screen.getByRole("button", { name: "Back" }))
    expect(screen.getByRole("button", { name: "Approve" })).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Decline" }))
    await userEvent.type(screen.getByRole("textbox", { name: "A line for Aaron" }), " Not that day ")
    await userEvent.click(screen.getByRole("button", { name: "Decline" }))
    expect(onDecline).toHaveBeenCalledWith(expect.objectContaining({ id: "r1" }), "Not that day")
  })
})
