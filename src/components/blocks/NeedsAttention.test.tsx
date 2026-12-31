import { describe, it, expect, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import type { Attention } from "@/lib/admin/types"
import { NeedsAttention } from "./NeedsAttention"
import { attentionLabel } from "./needs-attention-action"

const now = "2026-11-12T18:00:00Z"
const items: Attention[] = [
  { kind: "charge-failed", passId: "p3", message: "Card declined for the spring turn-on; customer emailed an update link", since: "2026-11-10T15:04:00Z" },
  { kind: "jobs-failed", passId: "p7", message: "Jobber jobs for pass TH-2027-0007 were not created; retrying", since: "2026-11-11T22:41:00Z" },
  { kind: "card-expiring", message: "A card on file with no pass yet expires next month", since: "2026-11-12T17:20:00Z" },
  { kind: "card-expiring", passId: "p5", message: "Card on file expires before the October blowout", since: "2026-11-12T08:00:00Z" },
]

const rows = () => Array.from(document.querySelectorAll<HTMLElement>('[data-slot="needs-attention"] > li'))
const iconOf = (row: HTMLElement) => row.querySelector<HTMLElement>('[data-slot="attention-icon"]') as HTMLElement

describe("NeedsAttention", () => {
  it("renders one row per item with its message and the time since", () => {
    render(<NeedsAttention items={items} now={now} />)
    expect(rows()).toHaveLength(4)
    expect(screen.getByText("Card declined for the spring turn-on; customer emailed an update link")).toBeInTheDocument()
    expect(screen.getByText("2 days ago")).toBeInTheDocument()
    expect(screen.getByText("19 hours ago")).toBeInTheDocument()
    expect(screen.getByText("40 minutes ago")).toBeInTheDocument()
    expect(screen.getByText("10 hours ago")).toBeInTheDocument()
  })

  it("draws Waiting on customer as a row that opens the visit, its kind named once for a screen reader", () => {
    const waiting: Attention = { kind: "waiting", key: "v4@2026-11-19", visitId: "v4", message: "Waiting on customer: Jim Parker was asked to confirm Thu, Nov 19", since: "2026-11-12T15:10:00Z" }
    render(<NeedsAttention items={[waiting]} now={now} />)
    expect(rows()[0]!.querySelector(".sr-only")).toBeNull()
    expect(screen.getByRole("link", { name: /Waiting on customer: Jim Parker was asked to confirm Thu, Nov 19/ })).toHaveAttribute("href", "/admin/schedule?visit=v4")
    expect(attentionLabel(waiting)).toBe("Open visit")
    expect(iconOf(rows()[0]!)).toHaveClass("bg-stone", "text-muted-foreground")
  })

  it("names the kind for a screen reader before the message", () => {
    render(<NeedsAttention items={items} now={now} />)
    const hidden = rows().map((r) => r.querySelector(".sr-only")?.textContent)
    expect(hidden).toEqual(["Card failed: ", "Task needs a retry: ", "Card expiring: ", "Card expiring: "])
  })

  it("colours the icon circle by kind", () => {
    render(<NeedsAttention items={items} now={now} />)
    const [charge, jobs, , card] = rows().map(iconOf)
    expect(charge).toHaveClass("bg-warning/10", "text-warning")
    expect(jobs).toHaveClass("bg-warning/10", "text-warning")
    expect(card).toHaveClass("bg-stone", "text-muted-foreground")
    expect(charge.querySelector("svg")).not.toBeNull()
    expect(rows().map((r) => r.dataset.kind)).toEqual(["charge-failed", "jobs-failed", "card-expiring", "card-expiring"])
  })

  it("links a row about a pass to its job on Jobs when the row carries it, to Jobs when it does not, and leaves a row without a pass unlinked", () => {
    render(<NeedsAttention items={items.map((i, n) => (n === 0 ? { ...i, jobId: "job_p3" } : i))} now={now} />)
    const links = screen.getAllByRole("link")
    expect(links.map((l) => l.getAttribute("href"))).toEqual(["/admin/jobs/job_p3", "/admin/jobs", "/admin/jobs"])
    expect(rows()[2].querySelector("a")).toBeNull()
  })

  it("gives every row one action, labelled by its kind", () => {
    render(<NeedsAttention items={items} now={now} />)
    const actions = Array.from(document.querySelectorAll('[data-slot="attention-action"]')).map((b) => b.textContent)
    expect(actions).toEqual(["Send card link", "Retry", "Send card link", "Send card link"])
    expect(screen.getByRole("button", { name: /^Retry: Jobber jobs for pass TH-2027-0007/ })).toBeInTheDocument()
  })

  it("opens the visit of a text that was not delivered, or the customer when it had none", () => {
    const withVisit: Attention = { kind: "text-undelivered", key: "v1:c100:m1", visitId: "v1", message: "Text not delivered: Hannah, date set. Filtered by the carrier.", since: "2026-11-10T15:04:00Z" }
    const without: Attention = { kind: "text-undelivered", key: "-:c100:m2", customerId: "c100", message: "Text not delivered: Hannah, receipt. Unknown number.", since: "2026-11-10T15:05:00Z" }
    render(<NeedsAttention items={[withVisit, without]} now={now} />)
    expect(Array.from(document.querySelectorAll('[data-slot="attention-action"]')).map((b) => b.textContent)).toEqual(["Open visit", "Open customer"])
    expect(screen.getAllByRole("link")[0]!.getAttribute("href")).toBe("/admin/schedule?visit=v1")
    expect(screen.getAllByRole("link")[1]!.getAttribute("href")).toBe("/admin/customers/c100")
    expect(rows()[0]!.dataset.kind).toBe("text-undelivered")
  })

  it("names a job that is complete and unpaid, opens its visit and offers Collect payment", () => {
    const owed: Attention = { kind: "owed", key: "job-1", jobId: "job-1", visitId: "v1", message: "Andrea's repair is complete, $145 unpaid", since: "2026-11-10T15:04:00Z" }
    render(<NeedsAttention items={[owed]} now={now} />)
    expect(rows()[0]!.querySelector(".sr-only")?.textContent).toBe("Complete, unpaid: ")
    expect(screen.getByRole("link").getAttribute("href")).toBe("/admin/schedule?visit=v1")
    expect(document.querySelector('[data-slot="attention-action"]')?.textContent).toBe("Collect payment")
    expect(rows()[0]!.dataset.kind).toBe("owed")
    expect(document.body.textContent).not.toMatch(/Unpaid|not paid/)
  })

  it("names a done visit whose card was not charged, and its button names the amount it charges", async () => {
    const onAction = vi.fn().mockResolvedValue({ ok: true })
    const row: Attention = { kind: "charge-not-pressed", key: "v1", jobId: "job-1", visitId: "v1", amount: 145, message: "Card not charged for Andrea's repair, $145 unpaid", since: "2026-11-17T19:00:00Z" }
    render(<NeedsAttention items={[row]} now={now} onAction={onAction} />)
    expect(rows()[0]!.querySelector(".sr-only")?.textContent).toBe("Card not charged: ")
    expect(screen.getByRole("link").getAttribute("href")).toBe("/admin/schedule?visit=v1")
    const button = document.querySelector('[data-slot="attention-action"]') as HTMLElement
    expect(button.textContent).toBe("Charge $145")
    expect(onAction).not.toHaveBeenCalled()
    await userEvent.click(button)
    expect(onAction).toHaveBeenCalledWith(row)
  })

  it("a failed card on a job with no pass opens the customer, since the card link already went by email", () => {
    const row: Attention = { kind: "charge-failed", key: "c1@t", customerId: "c 1", message: "The card for Nora Vale didn't go through; Nora has the update link", since: "2026-11-17T19:00:00Z" }
    render(<NeedsAttention items={[row]} now={now} />)
    expect(screen.getByRole("link").getAttribute("href")).toBe("/admin/customers/c%201")
    expect((document.querySelector('[data-slot="attention-action"]') as HTMLElement).textContent).toBe("Open customer")
  })

  it("names an overdue invoice, opens its job and offers Remind; a tech reads it with no button", () => {
    const overdue: Attention = { kind: "overdue", key: "invoice-i1@2026-12-01", invoiceId: "i1", jobId: "job-1", customerId: "c 1", message: "Andrea's invoice of $145 was due Dec 1", since: "2026-12-01T19:00:00Z" }
    const { unmount } = render(<NeedsAttention items={[overdue]} now="2026-12-04T18:00:00Z" />)
    expect(rows()[0]!.querySelector(".sr-only")?.textContent).toBe("Invoice past due: ")
    expect(iconOf(rows()[0]!)).toHaveClass("bg-warning/10", "text-warning")
    expect(screen.getByRole("link").getAttribute("href")).toBe("/admin/jobs/job-1")
    expect(document.querySelector('[data-slot="attention-action"]')?.textContent).toBe("Remind")
    expect(screen.getByText("2 days ago")).toBeInTheDocument()
    unmount()
    render(<NeedsAttention items={[overdue]} now="2026-12-04T18:00:00Z" readOnly />)
    expect(document.querySelector('[data-slot="attention-action"]')).toBeNull()
    expect(screen.getByRole("link")).toBeInTheDocument()
  })

  it("runs Remind through onAction and shows the answer under the buttons", async () => {
    const overdue: Attention = { kind: "overdue", key: "invoice-i1@2026-12-01", invoiceId: "i1", customerId: "c1", message: "Andrea's invoice of $145 was due Dec 1", since: "2026-12-01T19:00:00Z" }
    const onAction = vi.fn().mockResolvedValue({ ok: true, message: "Reminder sent." })
    render(<NeedsAttention items={[overdue]} now="2026-12-04T18:00:00Z" onAction={onAction} />)
    await userEvent.click(screen.getByRole("button", { name: /^Remind: Andrea's invoice/ }))
    expect(onAction).toHaveBeenCalledWith(overdue)
    expect(await screen.findByRole("status")).toHaveTextContent("Reminder sent.")
  })

  it("shows the empty state when nothing needs attention", () => {
    render(<NeedsAttention items={[]} now={now} />)
    expect(rows()).toHaveLength(0)
    expect(document.querySelector('[data-slot="empty-state"]')).toHaveTextContent("Nothing needs you.")
    expect(document.querySelector('[data-slot="empty-state"]')).toHaveTextContent("Failed cards, unscheduled jobs and late jobs show up here.")
    expect(document.querySelector('[data-slot="empty-state"]')?.textContent).not.toMatch(/visit/i)
    expect(screen.getByText("Failed cards, unscheduled jobs and late jobs show up here.")).toBeInTheDocument()
  })

  it("shows visits not closed with the dashed circle, a muted icon and a link to the Schedule", () => {
    render(<NeedsAttention items={[{ kind: "not-closed", message: "3 jobs are late.", since: "2026-11-09T17:00:00Z" }]} now={now} />)
    const [row] = rows()
    expect(row.querySelector(".sr-only")?.textContent).toBe("Late jobs: ")
    expect(iconOf(row)).toHaveClass("bg-stone", "text-muted-foreground")
    expect(row.querySelector("a")).toHaveAttribute("href", "/admin/schedule")
  })

  it("links an unplaced visit to that visit on the Schedule", () => {
    render(<NeedsAttention items={[{ kind: "unplaced", visitId: "v 1", message: "Percy could not be placed.", since: "2026-11-09T17:00:00Z" }]} now={now} />)
    expect(rows()[0]!.querySelector("a")).toHaveAttribute("href", "/admin/schedule?visit=v%201")
  })

  it("shows a customer's own change with its words, opens the visit and offers Open visit", () => {
    render(<NeedsAttention items={[{ kind: "customer-changed", key: "v1:cancelled:2027-04-10T15:00:00.000Z", visitId: "v1", message: "Andrea Smith canceled Spring turn-on, Wed, Apr 28, Erie. The day is free.", since: "2026-11-12T17:30:00Z" }]} now={now} onAction={async () => undefined} />)
    expect(screen.getByText("Customer change:")).toBeInTheDocument()
    expect(screen.getByText("Andrea Smith canceled Spring turn-on, Wed, Apr 28, Erie. The day is free.").closest("a")).toHaveAttribute("href", "/admin/schedule?visit=v1")
    expect(screen.getByRole("button", { name: /^Open visit:/ })).toBeInTheDocument()
  })

  it("a button names what it opens: a visit, a job or a customer", () => {
    expect(attentionLabel({ kind: "customer-changed", visitId: "v1", message: "m", since: "2026-11-12T17:30:00Z" })).toBe("Open visit")
    expect(attentionLabel({ kind: "customer-changed", jobId: "j1", message: "m", since: "2026-11-12T17:30:00Z" })).toBe("Open job")
    expect(attentionLabel({ kind: "customer-changed", customerId: "c1", message: "m", since: "2026-11-12T17:30:00Z" })).toBe("Open customer")
    expect(attentionLabel({ kind: "new-pass", passId: "p1", jobId: "j1", message: "m", since: "2026-11-12T17:30:00Z" })).toBe("Open job")
  })
})

describe("the paused texts row", () => {
  const item = { kind: "texts-paused" as const, key: "paused", message: "Texts are paused until the number is registered with the carriers (Twilio error 30034). Every text goes by email instead.", since: "2026-11-12T17:30:00Z" }
  it("says the whole sentence, names itself, opens Settings and can be dismissed", () => {
    render(<NeedsAttention items={[item]} now={now} onAction={async () => undefined} />)
    expect(screen.getByText(item.message)).toBeInTheDocument()
    expect(screen.getByText("Texts paused:")).toBeInTheDocument()
    expect(attentionLabel(item)).toBe("Open Settings")
    expect(screen.getByRole("button", { name: /^Dismiss:/ })).toBeInTheDocument()
  })
})

describe("the one row about the sending number", () => {
  const member = { kind: "text-undelivered" as const, key: "v1:c1:m1", message: "m", since: "2026-11-12T17:30:00Z" }
  const summary = { kind: "text-undelivered" as const, key: "number-not-registered", message: "20 texts not delivered since Nov 18: the number is not registered for business texting yet", since: "2026-11-12T17:30:00Z", members: [member, { ...member, key: "v2:c2:m2" }] }
  it("opens Settings, and Dismiss clears every text it stands for", async () => {
    const onDismiss = vi.fn(async () => ({ ok: true as const }))
    render(<NeedsAttention items={[summary]} now={now} onAction={async () => undefined} onDismiss={onDismiss} />)
    expect(attentionLabel(summary)).toBe("Open Settings")
    expect(screen.getByText(summary.message)).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: /^Dismiss:/ }))
    expect(onDismiss).toHaveBeenCalledTimes(2)
    expect(onDismiss).toHaveBeenCalledWith(expect.objectContaining({ key: "v1:c1:m1" }), false)
    expect(onDismiss).toHaveBeenCalledWith(expect.objectContaining({ key: "v2:c2:m2" }), false)
  })
  it("leaves a single text's own row as Open", () => {
    expect(attentionLabel({ ...member, visitId: "v1" })).toBe("Open visit")
  })
})

describe("a time off request row", () => {
  it("has Review and no Dismiss: it is answered, never cleared", async () => {
    const onAction = vi.fn(async () => undefined)
    render(<NeedsAttention items={[{ kind: "time-off-request", key: "req-1", message: "Time off request: Aaron Lee asked for Fri, Apr 23", since: "2027-04-14T15:35:00Z" }]} now="2027-04-14T16:00:00Z" onAction={onAction} onDismiss={async () => ({ ok: true as const })} />)
    await userEvent.click(screen.getByRole("button", { name: /^Review:/ }))
    expect(onAction).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole("button", { name: /^Dismiss:/ })).toBeNull()
  })
})
