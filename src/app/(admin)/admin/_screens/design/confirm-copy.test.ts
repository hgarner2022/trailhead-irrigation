import { describe, it, expect } from "vitest"
import { collectConfirm, doneToast, footerConfirms, reminderText, type ConfirmFacts } from "./confirm-copy"

const F: ConfirmFacts = { first: "Andrea", service: "repair", amount: "$145", phone: "(970) 555-0123", address: "480 Briggs St", cardWords: "Visa ending 4242", dueOn: "Nov 27" }

describe("confirmation words", () => {
  it("says the amount, the card and the receipt for a charge, a check and an invoice", () => {
    expect(collectConfirm("card", F)?.message).toBe("Charge $145 to the Visa ending 4242. Andrea gets a receipt by text.")
    expect(collectConfirm("check", F, "1042")?.message).toBe("Record a $145 check, number 1042. Andrea gets a receipt by text.")
    expect(collectConfirm("cash", F)?.message).toBe("Record $145 in cash. Andrea gets a receipt by text.")
    expect(collectConfirm("invoice", F)?.message).toBe("Send the invoice for $145 by text at (970) 555-0123, due Nov 27.")
    expect(collectConfirm("later", F)).toBeNull()
  })

  it("says the open invoice is settled when a payment lands on one", () => {
    const open = { ...F, invoiceOpen: true }
    expect(collectConfirm("check", open, "1042")?.message).toBe("Record a $145 check, number 1042. Andrea gets a receipt by text. The open invoice is settled and its pay link stops working.")
    expect(footerConfirms(F)["Record the payment"]).toBeUndefined()
    expect(doneToast("invoice", F)).toBe("Invoice sent to Andrea")
  })

  it("sends the receipt by the customer's contact preference and gives no payment a without-notifying twin (a receipt is not a notification)", () => {
    expect(collectConfirm("card", { ...F, channel: "email" })?.message).toBe("Charge $145 to the Visa ending 4242. Andrea gets a receipt by email.")
    expect(collectConfirm("cash", { ...F, channel: "both" })?.message).toBe("Record $145 in cash. Andrea gets a receipt by text and email.")
    for (const way of ["card", "check", "venmo", "cash", "invoice"]) expect(collectConfirm(way, F)?.quiet).toBeUndefined()
    expect(["check", "venmo", "cash"].map((way) => collectConfirm(way, F)?.confirmLabel)).toEqual(["Record the check", "Record the Venmo payment", "Record the cash"])
    for (const way of ["check", "venmo", "cash"]) expect(collectConfirm(way, F)?.title).toBe(collectConfirm(way, F)?.confirmLabel)
  })

  it("adds the office's line after the reminder's words", () => {
    expect(reminderText(F, " Thank you! ")).toBe(`${reminderText(F)} Thank you!`)
  })

  it("shows the exact reminder text, with was due once it is past due and never the word overdue", () => {
    expect(reminderText({ ...F, pastDue: true })).toBe("Hello from Trailhead Lawn & Irrigation. A reminder that your $145 invoice for the repair was due Nov 27. Pay here: trailheadirrigation.com/pay/INV-2026-0001")
    expect(reminderText(F)).toContain("is due Nov 27")
    const c = footerConfirms(F)["Send a payment reminder"]!
    expect(c.confirmLabel).toBe("Send the reminder")
    expect(c.message).toContain("(970) 555-0123")
    expect(JSON.stringify(c).toLowerCase()).not.toContain("overdue")
  })

  it("says a cancel is a text and that nothing is charged", () => {
    const c = footerConfirms(F)["Cancel job"]!
    expect(c.destructive).toBe(true)
    expect(c.message).toBe("Cancel this job. Andrea gets a text that the repair is canceled. Nothing is charged.")
  })
})
