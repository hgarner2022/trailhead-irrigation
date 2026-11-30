import type { FooterAction } from "@/components/blocks/RecordFooter"
import type { LineItem, LineTotal } from "@/components/blocks/LineItemList"
import { money } from "@/lib/admin/format"
import type { Job } from "@/lib/admin/jobs"
import type { Visit } from "@/lib/admin/types"
import { visitBar, type BarId } from "../visit-bar-model"
import { NO_DELETE, type FooterPlan } from "./job-fixtures"

// The pure rules the job and customer PAGES need before they replace the side panels (docs/plans/2026-11-30-panels-to-pages-plan.md, step 1):
// what stays hidden until its backend exists (decision 2), when a job's lines may change (the rules `lines.*` enforce, in the API's own words),
// the visit's buttons on the job page (the shipped `visitBar`, so the page and the panel agree), what a technician keeps, and the customer page's
// header actions. No React, no I/O.

/** The prototype features with no backend yet. Each stays in the code, drawn only when a page is given `unbuilt` (Hannah, Nov 30 2026: hidden so the pages ship). */
export const UNBUILT_FEATURES = ["archive", "merge", "delete", "do-not-service", "quotes", "checklist", "customer-photos", "customer-collect"] as const
export type UnbuiltFeature = (typeof UNBUILT_FEATURES)[number]

/** The labels in a footer that belong to an unbuilt feature: Delete job (and the line that says why it is not offered) and New quote. */
export const UNBUILT_JOB_LABELS: readonly string[] = ["Delete job", NO_DELETE, "New quote"]

/** A job page's footer with the unbuilt actions taken out (or kept, with `unbuilt`). */
export function withoutUnbuilt(plan: FooterPlan, unbuilt = false): FooterPlan {
  if (unbuilt) return plan
  const keep = (a?: FooterAction) => (a && !UNBUILT_JOB_LABELS.includes(a.label) ? a : undefined)
  const secondary = plan.secondary?.filter((a) => keep(a)) as FooterPlan["secondary"]
  return { ...plan, primary: keep(plan.primary), secondary: secondary?.length ? secondary : undefined, more: plan.more?.filter((a) => keep(a)), destructive: keep(plan.destructive) }
}

// ── Lines ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** The API's refusals (src/api/v1/lines/handlers.ts), word for word: the page says why a line cannot change instead of offering a button that would be refused. */
export const LINE_REFUSALS = {
  canceled: "This job is canceled, so its lines cannot change",
  pass: "A Season Pass changes through its own buttons: add an inspection, skip a visit or cancel the pass",
  paid: "This job is paid in full, so its lines cannot change",
} as const

export interface LinesFacts {
  /** a technician, or anyone without the write scope */
  readOnly?: boolean
  isPass: boolean
  canceled: boolean
  /** whole dollars, canceled lines left out */
  total: number
  owed: number
}

/** Whether a job's lines may change: the shipped panel's rule (`canEditLines` and a manager), with the refusal to show when they may not. A tech gets no words, only the list. */
export function linesRule(f: LinesFacts): { editable: boolean; why?: string } {
  if (f.readOnly) return { editable: false }
  if (f.canceled) return { editable: false, why: LINE_REFUSALS.canceled }
  if (f.isPass) return { editable: false, why: LINE_REFUSALS.pass }
  if (f.total > 0 && f.owed === 0) return { editable: false, why: LINE_REFUSALS.paid }
  return { editable: true }
}

export interface PageLine {
  id: string
  name: string
  description?: string
  quantity: number
  /** whole dollars; 0 is a line to quote later */
  unitPrice: number
  canceled?: boolean
}

export type LineChange =
  | { type: "add"; line: Omit<PageLine, "id" | "canceled"> }
  | { type: "update"; id: string; quantity: number; unitPrice: number }
  | { type: "cancel"; id: string }

/** One change to the lines, as `lines.add`, `lines.update` and `lines.cancel` make it: a canceled line stays, struck through, and is never changed again. */
export function changeLines(lines: readonly PageLine[], c: LineChange): PageLine[] {
  if (c.type === "add") return [...lines, { ...c.line, id: `line-${lines.length + 1}` }]
  return lines.map((l) => (l.id !== c.id || l.canceled ? l : c.type === "cancel" ? { ...l, canceled: true } : { ...l, quantity: Math.max(1, c.quantity), unitPrice: Math.max(0, c.unitPrice) }))
}

/** What the lines add up to, canceled ones left out. */
export const linesTotal = (lines: readonly PageLine[]): number => lines.filter((l) => !l.canceled).reduce((sum, l) => sum + l.quantity * l.unitPrice, 0)

/** "2 × $38", or Quote later when nothing has priced it (the panel's `lineDetail`). */
export const lineDetail = (l: Pick<PageLine, "quantity" | "unitPrice">): string => (l.unitPrice > 0 ? `${l.quantity} × ${money(l.unitPrice)}` : "Quote later")

/** The lines in the shape "What's included" draws. */
export const lineItemsOf = (lines: readonly PageLine[]): LineItem[] =>
  lines.map((l) => ({ name: l.name, description: l.description, amount: l.unitPrice > 0 ? money(l.quantity * l.unitPrice) : "Quote later", canceled: l.canceled }))

/** Total, Paid and Unpaid under the lines; Unpaid only while something is owed. */
export function lineTotalsOf(lines: readonly PageLine[], paid: number): LineTotal[] {
  const total = linesTotal(lines)
  const owed = Math.max(0, total - paid)
  return [["Total", total > 0 ? money(total) : "Quote later", "strong"], ["Paid", money(paid)], ...(owed > 0 && paid > 0 ? ([["Unpaid", money(owed), "alert"]] as LineTotal[]) : [])]
}

// ── The visit's buttons on the job page ───────────────────────────────────────────────────────────────────────────────────────────────

/** The shipped visit panel's words for each button, with the page's own two differences: a customer is reached by Send a message (the page's word), and Open job has no place on the job's own page. */
const PAGE_LABELS: Record<BarId, string> = {
  place: "Schedule", move: "Move", "mark-done": "Mark done", "not-done": "Not done", edit: "Edit", text: "Send a message", "on-my-way": "On my way",
  cancel: "Cancel job", confirmed: "Customer confirmed", collect: "Collect payment", "open-job": "", "undo-done": "Undo done", refund: "Refund $145",
}

export interface VisitPageInput {
  work: Job["work"]
  /** YYYY-MM-DD, absent when it has no day */
  day?: string
  today: string
  /** a manager (`all`) or a technician on their own visit (`collect`) */
  access: "all" | "collect"
  /** it is done and something is unpaid */
  collect?: boolean
  canUndo?: boolean
  refund?: boolean
}

/** The visit's buttons on a one-visit job page, read through the shipped `visitBar`, so the page and the visit panel offer the same thing in the same state. */
export function visitPagePlan(i: VisitPageInput): FooterPlan {
  const visit = { id: "v", scheduledOn: i.day } as Visit
  const states = { work: i.work } as Job
  const bar = visitBar({ visit, states }, { primary: i.collect ? "collect" : null, unpaid: i.collect ? 145 : 0, canUndo: Boolean(i.canUndo), refund: i.refund ? { paymentId: "p1", left: 145, method: "check" } : undefined }, i.access, i.today)
  const act = (id: BarId): FooterAction | undefined => (id === "open-job" ? undefined : { label: PAGE_LABELS[id] })
  const list = (ids: BarId[]) => ids.map(act).filter((a): a is FooterAction => Boolean(a))
  const secondary = list(bar.secondary).slice(0, 2)
  return {
    primary: bar.primary ? act(bar.primary) : undefined,
    secondary: secondary.length ? (secondary as FooterPlan["secondary"]) : undefined,
    more: list(bar.more),
    destructive: bar.destructive ? act(bar.destructive) : undefined,
  }
}

// ── A technician ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** What a technician keeps on their own visit (the `collect` scope): On my way, Mark done, Not done and Collect payment. Never a refund, a reminder, an edit or a cancel. */
export const TECH_LABELS: readonly string[] = ["On my way", "Mark done", "Not done", "Collect payment"]

/** A footer cut down to a technician's buttons; the first one kept leads. */
export function techPlan(plan: FooterPlan): FooterPlan {
  const all = [plan.primary, ...(plan.secondary ?? []), ...(plan.more ?? [])].filter((a): a is FooterAction => Boolean(a && TECH_LABELS.includes(a.label)))
  const [primary, ...rest] = all
  return { primary, secondary: rest.length ? (rest.slice(0, 2) as FooterPlan["secondary"]) : undefined }
}

/** The yard facts a technician reads on a customer's page: never the gate code, the access note or the contact phone (`gateYard`); on their OWN visit's job page the gate code shows. */
export const TECH_HIDDEN_FACTS: readonly string[] = ["Gate code", "Access note", "Contact phone"]
