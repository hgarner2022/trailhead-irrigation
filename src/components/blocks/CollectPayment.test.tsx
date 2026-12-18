import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { collectPlan, type CollectInput } from "@/lib/money/collect"
import { CollectPayment, REPORT_LABEL } from "./CollectPayment"

// The office's "Include the visit report" box under Send an invoice (the reviewed prototype's words), on by default; unticked, the invoice goes without it.

const base: CollectInput = { amount: 145, isPass: false, invoiceOpen: false, canInvoice: true, declined: false, charging: false }
const ok = async () => ({ ok: true as const })

function setup(reportLabel?: string) {
  const onInvoice = vi.fn(ok)
  render(<CollectPayment plan={collectPlan(base)} summary="Repair · $145 unpaid" firstName="Andrea" onCharge={ok} onRecord={ok} onInvoice={onInvoice} onLater={() => undefined} onClose={() => undefined} reportLabel={reportLabel} />)
  return onInvoice
}

describe("CollectPayment, Include the visit report", () => {
  it("shows the box only under Send an invoice, ticked, and sends the invoice with the report", async () => {
    const onInvoice = setup(REPORT_LABEL)
    expect(screen.queryByRole("checkbox", { name: REPORT_LABEL })).toBeNull()
    fireEvent.click(screen.getByRole("radio", { name: "Send an invoice" }))
    expect(screen.getByRole("checkbox", { name: REPORT_LABEL })).toBeChecked()
    fireEvent.click(screen.getByRole("button", { name: "Send the invoice" }))
    await waitFor(() => expect(onInvoice).toHaveBeenCalledWith({ report: true }))
  })
  it("sends it without the report once unticked", async () => {
    const onInvoice = setup(REPORT_LABEL)
    fireEvent.click(screen.getByRole("radio", { name: "Send an invoice" }))
    fireEvent.click(screen.getByRole("checkbox", { name: REPORT_LABEL }))
    fireEvent.click(screen.getByRole("button", { name: "Send the invoice" }))
    await waitFor(() => expect(onInvoice).toHaveBeenCalledWith({ report: false }))
  })
  it("has no box where no label is given", () => {
    setup()
    fireEvent.click(screen.getByRole("radio", { name: "Send an invoice" }))
    expect(screen.queryByRole("checkbox")).toBeNull()
  })
})
