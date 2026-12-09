import { describe, expect, it } from "vitest"
import type { ReactElement, ReactNode } from "react"
import { CancelVisitSheet } from "@/components/blocks/CancelVisitSheet"
import { RescheduleSheet } from "@/components/blocks/RescheduleSheet"
import { passJob, TODAY } from "../../_screens/account-fixtures"
import { CancelControl, RescheduleControl } from "../../_screens/VisitControls"
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import type { Pass } from "@/lib/admin/types"
import { PassVisitRows } from "./PassVisitRows"

// A live 500 (Nov 18 2026, Next digest 394504483): "Event handlers cannot be passed to Client Component props" on a client component. PassPageScreen and the visit controls (Reschedule, Cancel visit) are
// server components, so what they hand a "use client" component must be serializable: a server action (a reference), never an inline arrow. A render in jsdom
// cannot see this, so these tests read the element tree the server component returns and check what crosses the boundary.

/** What the framework gives a "use server" function when it crosses to a client: a reference carrying this marker. */
const serverAction = Object.assign(async () => ({ ok: true as const }), { $$typeof: Symbol.for("react.server.reference") })

function elements(node: ReactNode, found: ReactElement[] = []): ReactElement[] {
  if (Array.isArray(node)) node.forEach((n) => elements(n, found))
  else if (node && typeof node === "object" && "props" in node) {
    found.push(node as ReactElement)
    elements((node as ReactElement<{ children?: ReactNode }>).props.children, found)
  }
  return found
}

describe("what a server screen hands the day buttons", () => {
  it("the Reschedule and Cancel visit controls hand their sheets the server action bound to the visit, never an inline arrow", () => {
    const visit = passJob.visits[0]!
    const props = { job: passJob, visit, today: TODAY, days: ["2027-04-29"], textHref: "sms:+19706927270", onReschedule: serverAction, onCancel: serverAction }
    const reschedule = elements(RescheduleControl(props)).find((e) => e.type === RescheduleSheet)!
    const cancel = elements(CancelControl(props)).find((e) => e.type === CancelVisitSheet)!
    // `.bind` keeps a server reference a reference; an inline arrow is not "bound" and cannot cross to a client component
    expect((reschedule.props as { onPick: { name: string } }).onPick.name).toMatch(/^bound /)
    expect((cancel.props as { onCancel: { name: string } }).onCancel.name).toMatch(/^bound /)
  })

  it("the timed Reschedule hands the sheet the day-and-time action and the hold, both bound to the visit", () => {
    const visit = passJob.visits[0]!
    const props = { job: passJob, visit, today: TODAY, textHref: "sms:+19706927270", offers: [{ day: "2027-04-29", times: [{ start: "10:30" }] }], onRescheduleTime: serverAction, onHold: serverAction }
    const sheet = elements(RescheduleControl(props)).find((e) => e.type === RescheduleSheet)!
    expect((sheet.props as { onPickTime: { name: string } }).onPickTime.name).toMatch(/^bound /)
    expect((sheet.props as { onHold: { name: string } }).onHold.name).toMatch(/^bound /)
  })
})

describe("what the Season Pass tab hands the Cancel visit sheet", () => {
  it("each visit's own Cancel visit gets the visit page's cancel action bound to that visit", () => {
    const base = snapshot.passes[0] as Pass
    const pass: Pass = { ...base, visits: base.visits.map((v) => ({ ...v, id: v.id ?? `${base.id}-${v.kind}` })) }
    const sheets = elements(PassVisitRows({ pass, today: "2026-11-12", onCancelVisit: serverAction })).filter((e) => e.type === CancelVisitSheet)
    expect(sheets.length).toBeGreaterThan(0)
    for (const sheet of sheets) expect((sheet.props as { onCancel: { name: string } }).onCancel.name).toMatch(/^bound /)
  })
})
