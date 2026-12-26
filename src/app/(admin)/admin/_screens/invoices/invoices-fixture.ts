import type { Message } from "@/lib/admin/types"
import type { TimelineLine } from "@/lib/events/timeline"
import type { InvoiceActions } from "./invoice-actions-types"
import type { InvoicePageData, InvoiceRow, InvoiceTotals } from "./invoices-model"

// Fixtures for the live Invoices screens' stories and tests, in the shape the API answers (`invoices.rows`, the page loader). Today is Thursday, Nov 12, 2026.

const row = (id: string, n: string, customerName: string, street: string, jobName: string, amount: number, sentOn: string, dueOn: string, status: InvoiceRow["status"], who: string | null, over: Partial<InvoiceRow> = {}): InvoiceRow => ({
  id,
  number: `INV-2026-${n}`,
  customerId: `c-${id}`,
  customerName,
  street,
  jobId: `j-${id}`,
  jobName,
  amount,
  balance: status === "sent" || status === "past-due" ? amount : 0,
  sentOn,
  dueOn,
  paidOn: null,
  status,
  who,
  whoId: who ? `p-${who}` : null,
  remindedToday: false,
  ...over,
})

export const INVOICE_ROWS: InvoiceRow[] = [
  row("i35", "0035", "Joe Alvarez", "22 Pine St", "Sprinkler repair", 145, "2026-10-23", "2026-11-06", "past-due", "Aaron Lee"),
  row("i38", "0038", "Reese Holloway", "51 Shadow Ln", "Fall blowout", 95, "2026-10-28", "2026-11-11", "past-due", "Ryan Garner"),
  row("i42", "0042", "Marcus Bell", "91 Main St", "Sprinkler repair", 145, "2026-11-06", "2026-11-26", "sent", "Ryan Garner"),
  row("i41", "0041", "Lena Park", "7 Oak Ct", "Sprinkler repair", 145, "2026-11-05", "2026-11-19", "sent", "Ryan Garner", { remindedToday: true }),
  row("i40", "0040", "Priya Shah", "330 Elm Dr", "Sprinkler repair", 145, "2026-11-04", "2026-11-18", "paid", "Aaron Lee", { paidOn: "2026-11-11" }),
  row("i33", "0033", "Dana Cho", "18 Cedar Way", "Fall blowout", 115, "2026-10-27", "2026-11-10", "paid", "Ryan Garner", { paidOn: "2026-11-03" }),
  row("i21", "0021", "Tom Becker", "600 Hill Rd", "Sprinkler repair", 145, "2026-10-12", "2026-10-20", "canceled", "Ryan Garner"),
]

export const INVOICE_TOTALS: InvoiceTotals = {
  unpaid: { total: 580, count: 4 },
  pastDue: { total: 240, count: 2 },
  sentThisMonth: { total: 435, count: 3 },
  paidThisMonth: { total: 260, count: 2 },
}
export const NO_TOTALS: InvoiceTotals = { unpaid: { total: 0, count: 0 }, pastDue: { total: 0, count: 0 }, sentThisMonth: { total: 0, count: 0 }, paidThisMonth: { total: 0, count: 0 } }

const msg = (id: string, at: string, kind: Message["kind"], body: string, channel: "sms" | "email" = "sms"): Message => ({ id, clientId: "c-i42", jobId: "j-i42", channel, kind, body, at, status: "delivered" })
const note = (id: string, at: string, what: string, actor = "Ryan"): TimelineLine => ({ id, at, actor, what, kind: "event" })

export type PageFixture = "sent" | "past-due" | "paid" | "canceled"
export const PAGE_FIXTURES: readonly PageFixture[] = ["sent", "past-due", "paid", "canceled"]

const BELL = { id: "c-i42", name: "Marcus Bell", first: "Marcus", phone: "(970) 555-0188", email: "marcus.bell@example.com", street: "91 Main St", town: "Longmont, CO", channel: "text" as const }
const base: InvoicePageData = {
  id: "i42",
  number: "INV-2026-0042",
  status: "sent",
  jobName: "Sprinkler repair",
  customer: BELL,
  job: { id: "j-i42", name: "Sprinkler repair", statusLabel: "Complete", pill: "done", total: "$145" },
  amount: "$145",
  unpaid: "$145",
  balance: 145,
  sent: "Nov 6",
  due: "Nov 26",
  lines: [{ name: "Repair", description: "A visit to find the problem and fix what we can that day.", amount: "$145" }],
  totals: [["Subtotal", "$145"], ["Tax", "$0"], ["Total", "$145", "strong"], ["Paid", "$0"], ["Unpaid", "$145", "alert"]],
  payments: [],
  messages: [msg("m1", "2026-11-06T21:42:00Z", "invoice", "Hello from Trailhead Lawn & Irrigation. Invoice INV-2026-0042 for your repair, $145, due Nov 26.")],
  notes: [note("n1", "2026-11-06T21:40:00Z", "Sent invoice INV-2026-0042, $145, due Nov 26")],
  remindedToday: false,
  payUrl: "https://trailheadirrigation.com/pay/i42?token=x",
  canRemind: true,
  canCancel: true,
  canCollect: true,
}

export function invoicePageFixture(which: PageFixture): InvoicePageData {
  switch (which) {
    case "sent":
      return base
    case "past-due":
      return {
        ...base,
        id: "i38",
        number: "INV-2026-0038",
        status: "past-due",
        jobName: "Fall blowout",
        customer: { id: "c-i38", name: "Reese Holloway", first: "Reese", phone: "", email: "reese.holloway@example.com", street: "51 Shadow Ln", town: "Firestone, CO", channel: "email" },
        job: { id: "j-i38", name: "Fall blowout", statusLabel: "Complete", pill: "done", total: "$124" },
        amount: "$124",
        unpaid: "$124",
        balance: 124,
        sent: "Oct 28",
        due: "Nov 11",
        lines: [{ name: "Fall blowout", description: "Compressed air through every zone before the first hard freeze.", amount: "$115" }],
        totals: [["Subtotal", "$115"], ["Tax", "$9"], ["Total", "$124", "strong"], ["Paid", "$0"], ["Unpaid", "$124", "alert"]],
        messages: [{ ...msg("m3", "2026-11-11T17:00:00Z", "invoice-reminder", "Reminder: $124 invoice for your fall blowout, past due since Nov 11", "email"), clientId: "c-i38", jobId: "j-i38" }, { ...msg("m2", "2026-10-28T17:00:00Z", "invoice", "Invoice INV-2026-0038: $124 for your fall blowout at 51 Shadow Ln", "email"), clientId: "c-i38", jobId: "j-i38" }],
        notes: [note("n2", "2026-11-11T17:00:00Z", "Reminded Reese about invoice INV-2026-0038", "Trailhead"), note("n1", "2026-10-28T17:00:00Z", "Sent invoice INV-2026-0038, $124, due Nov 11")],
      }
    case "paid":
      return {
        ...base,
        id: "i40",
        number: "INV-2026-0040",
        status: "paid",
        customer: { id: "c-i40", name: "Priya Shah", first: "Priya", phone: "(970) 555-0166", email: "priya.shah@example.com", street: "330 Elm Dr", town: "Lafayette, CO", channel: "text" },
        sent: "Nov 4",
        due: "Nov 18",
        unpaid: "$0",
        balance: 0,
        paidOn: { label: "Nov 11, check", paymentId: "p-i40" },
        totals: [["Subtotal", "$145"], ["Tax", "$0"], ["Total", "$145", "strong"], ["Paid", "$145"], ["Unpaid", "$0"]],
        payments: [{ id: "p-i40", at: "2026-11-11T20:00:00Z", method: "check", methodLabel: "Check #2210", amount: "$145", by: "Trailhead", reference: "#2210", receiptHref: "/account/receipts/p-i40" }],
        messages: [msg("m2", "2026-11-11T20:00:00Z", "receipt", "Hello from Trailhead Lawn & Irrigation. Receipt for $145, your repair at 330 Elm Dr."), msg("m1", "2026-11-04T17:00:00Z", "invoice", "Hello from Trailhead Lawn & Irrigation. Invoice INV-2026-0040 for your repair, $145, due Nov 18.")],
        notes: [note("n2", "2026-11-11T20:00:00Z", "Recorded a $145 check, number 2210. The invoice is paid and its pay link is closed"), note("n1", "2026-11-04T17:00:00Z", "Sent invoice INV-2026-0040, $145, due Nov 18")],
        canRemind: false,
        canCancel: false,
        canCollect: false,
      }
    case "canceled":
      return {
        ...base,
        id: "i21",
        number: "INV-2026-0021",
        status: "canceled",
        customer: { id: "c-i21", name: "Tom Becker", first: "Tom", phone: "(970) 555-0123", email: "tom.becker@example.com", street: "600 Hill Rd", town: "Broomfield, CO", channel: "text" },
        job: { id: "j-i21", name: "Sprinkler repair", statusLabel: "Canceled", pill: "cancelled", total: "$145" },
        sent: "Oct 12",
        due: "Oct 20",
        unpaid: "$0",
        balance: 0,
        totals: [["Subtotal", "$145"], ["Tax", "$0"], ["Total", "$145", "strong"], ["Paid", "$0"], ["Unpaid", "$0"]],
        messages: [msg("m1", "2026-10-12T17:00:00Z", "invoice", "Hello from Trailhead Lawn & Irrigation. Invoice INV-2026-0021 for your repair, $145, due Oct 20.")],
        notes: [note("n2", "2026-10-15T17:00:00Z", "Canceled invoice INV-2026-0021 and closed its pay link"), note("n1", "2026-10-12T17:00:00Z", "Sent invoice INV-2026-0021, $145, due Oct 20")],
        payUrl: undefined,
        canRemind: false,
        canCancel: false,
        canCollect: false,
      }
  }
}

/** Actions that answer fine and remember what they were called with: a story's, a test's. */
export const fakeActions = (over: Partial<InvoiceActions> = {}): InvoiceActions => ({
  remind: async () => ({ ok: true, data: undefined }),
  record: async () => ({ ok: true, data: undefined }),
  resend: async () => ({ ok: true, data: undefined }),
  cancel: async () => ({ ok: true, data: undefined }),
  ...over,
})
