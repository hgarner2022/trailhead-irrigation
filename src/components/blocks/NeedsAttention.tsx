import Link from "next/link"
import { BadgeCheck, Ban, Banknote, CalendarCheck, CalendarClock, CalendarX, CircleDashed, Clock, Clock3, CreditCard, ClipboardList, MessageSquare, MessageSquareOff, ReceiptText, UserRound, type LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import type { Attention } from "@/lib/admin/types"
import { isJevRow } from "@/lib/admin/jev-row"
import { customerUrl, jobUrl } from "@/lib/admin/links"
import type { RecordKey } from "@/lib/admin/record-url"
import { RecordLink } from "@/app/(admin)/admin/_screens/RecordHost"
import { EmptyState } from "./EmptyState"
import { AttentionAction, type ActionResult } from "./needs-attention-action"
import { relativeTime } from "./needs-attention-time"

// The short list on Home of what needs a person: a failed charge, a task that
// did not finish, a card about to expire, late jobs, a pass canceled. One row per item with an icon coloured by how urgent the kind
// is, the message, how long it has been waiting, and ONE action (Retry, Send
// card link, Reply, ...) so the list can be cleared like an inbox (the
// review, 2026-11-12). A row about a job, a customer or one stop opens that record in the one panel over the screen (the address updated, Back returns); with no
// panel to open it in (a bare screen, a new tab) it is a link to the record's page. The action is `onAction`, a server action in the app, and logs in the catalog. Server
// component; the action button carries its own client boundary.

export interface NeedsAttentionProps {
  items: Attention[]
  /**
   * ISO datetime the relative times are measured from. Screens must pass it
   * (the sync time, or the request time) so the server and the client render
   * the same words; the fallback to now is only for ad hoc use.
   */
  now?: string
  /** runs a row's one action (a server action in the app); without it the button only logs, as in the catalog */
  onAction?: (item: Attention) => Promise<ActionResult | void>
  /** Dismiss on every row, or with `undo` its Undo; a server action in the app. Rows show no Dismiss without it unless `onAction` is given too. */
  onDismiss?: (item: Attention, undo: boolean) => Promise<ActionResult | void>
  /** a tech reads the list; the rows keep their links and lose their buttons */
  readOnly?: boolean
  /** a tech's rows: each keeps its button and has no Dismiss */
  noDismiss?: boolean
  /** when given, only rows of these kinds keep Dismiss (the grouped list: a row leaves when its work is done, and only a kind nothing else can clear is dismissed) */
  dismissKinds?: ReadonlySet<Attention["kind"]>
  className?: string
}

/** Each kind's icon, its colour and its name; the grouped list (`NeedsGroups`) reads the same table. */
export const KINDS: Record<Attention["kind"], { icon: LucideIcon; tone: string; name: string }> = {
  "new-pass": { icon: BadgeCheck, tone: "bg-stone text-muted-foreground", name: "New pass" },
  "charge-failed": { icon: CreditCard, tone: "bg-warning/10 text-warning", name: "Card failed" },
  "charge-not-pressed": { icon: CreditCard, tone: "bg-warning/10 text-warning", name: "Card not charged" },
  "no-card": { icon: CreditCard, tone: "bg-warning/10 text-warning", name: "No card" },
  "jobs-failed": { icon: CalendarX, tone: "bg-warning/10 text-warning", name: "Task needs a retry" },
  owed: { icon: Banknote, tone: "bg-warning/10 text-warning", name: "Complete, unpaid" },
  overdue: { icon: ReceiptText, tone: "bg-warning/10 text-warning", name: "Invoice past due" },
  "pending-pass": { icon: Clock, tone: "bg-stone text-muted-foreground", name: "Pass not paid" },
  "card-expiring": { icon: Clock, tone: "bg-stone text-muted-foreground", name: "Card expiring" },
  "not-closed": { icon: CircleDashed, tone: "bg-stone text-muted-foreground", name: "Late jobs" },
  "pass-cancelled": { icon: Ban, tone: "bg-warning/10 text-warning", name: "Pass canceled" },
  "customer-changed": { icon: UserRound, tone: "bg-warning/10 text-warning", name: "Customer change" },
  "text-undelivered": { icon: MessageSquare, tone: "bg-warning/10 text-warning", name: "Text problem" },
  "text-reply": { icon: MessageSquare, tone: "bg-primary/10 text-primary-dark", name: "Customer text" },
  "texts-paused": { icon: MessageSquareOff, tone: "bg-warning/10 text-warning", name: "Texts paused" },
  "provider-limit": { icon: Clock, tone: "bg-stone text-muted-foreground", name: "Drive times" },
  "quote-request": { icon: ClipboardList, tone: "bg-primary/10 text-primary-dark", name: "Quote request" },
  "quote-decided": { icon: ClipboardList, tone: "bg-primary/10 text-primary-dark", name: "Quote decided" },
  "quote-deposit": { icon: ClipboardList, tone: "bg-warning/10 text-warning", name: "Deposit" },
  scheduled: { icon: CalendarCheck, tone: "bg-stone text-muted-foreground", name: "Schedule run" },
  unplaced: { icon: CalendarX, tone: "bg-warning/10 text-warning", name: "Unscheduled" },
  // neutral, as the visit's own Waiting on customer pill is (the Nov 18 design's default); the clock is the calendar legend's mark for it
  waiting: { icon: Clock3, tone: "bg-stone text-muted-foreground", name: "Waiting on customer" },
  // a tech asked for time off and an admin has not answered (PROTOTYPE: no handler raises it yet, docs/plans/2026-12-28-personal-settings-time-off-research.md)
  "time-off-request": { icon: CalendarClock, tone: "bg-primary/10 text-primary-dark", name: "Time off request" },
}

/** The record a row is about, and the address of its own page: the row opens that record in the one panel over Home (docs/plans/2026-11-18-admin-holistic-design.md, 5.1) and a link opened in a new tab goes to the page. */
export function attentionRecord(item: Attention): { kind: RecordKey; id: string; href: string } | undefined {
  // a request or a quote is a page of its own, never a panel: its row is a plain link to it (`attentionHref`)
  if (item.kind === "quote-request" || item.kind === "quote-decided" || item.kind === "quote-deposit") return undefined
  // a customer's reply opens its thread in the Messages drawer (the whole row is the link: no button repeats it)
  if (item.kind === "text-reply" && item.conversationId) return { kind: "conversation", id: item.conversationId, href: `/admin?conversation=${encodeURIComponent(item.conversationId)}` }
  if (item.kind === "overdue" && item.jobId) return { kind: "job", id: item.jobId, href: jobUrl(item.jobId) }
  if ((item.kind === "overdue" || item.kind === "charge-failed" || item.kind === "text-undelivered") && !item.passId && !item.visitId && item.customerId) return { kind: "customer", id: item.customerId, href: customerUrl(item.customerId) }
  if (item.visitId) return { kind: "visit", id: item.visitId, href: `/admin/schedule?visit=${encodeURIComponent(item.visitId)}` }
  // A pass is a job: its row opens that job (HomeScreen puts the job on a row that names only a pass).
  if (item.passId && item.jobId) return { kind: "job", id: item.jobId, href: jobUrl(item.jobId) }
  return undefined
}

/** The page a row goes to: its record's, else the Jobs list for a pass with no job, else the Schedule for the kinds that live there; the rest have no page of their own. */
export function attentionHref(item: Attention): string | undefined {
  // a new request opens its page; a decided quote opens its page (which links the job it made)
  if (item.kind === "quote-request" && item.key) return `/admin/requests/${encodeURIComponent(item.key)}`
  if (item.kind === "quote-decided" && item.key) return `/admin/quotes/${encodeURIComponent(item.key)}`
  // a deposit nobody was waiting for opens its quote (the key is `<quote id>:<payment id>`)
  if (item.kind === "quote-deposit" && item.key) return `/admin/quotes/${encodeURIComponent(item.key.split(":")[0]!)}`
  const record = attentionRecord(item)
  if (record) return record.href
  // a customer's text opens its conversation (the Messages drawer or tab); the host takes the press
  if (item.kind === "text-reply") return `/admin/messages?conversation=${encodeURIComponent(item.key ?? "")}`
  if (item.passId) return "/admin/jobs"
  if (item.kind === "unplaced" || item.kind === "not-closed" || item.kind === "scheduled") return "/admin/schedule"
  return undefined
}

function Row({ item, now, onAction, onDismiss, readOnly, noDismiss }: { item: Attention; now: string; onAction?: NeedsAttentionProps["onAction"]; onDismiss?: NeedsAttentionProps["onDismiss"]; readOnly?: boolean; noDismiss?: boolean }) {
  const { icon: Icon, tone, name: kindName } = KINDS[item.kind]
  const name = isJevRow(item) ? undefined : kindName
  const body = (
    <>
      <span data-slot="attention-icon" className={cn("flex size-8 shrink-0 items-center justify-center rounded-full", tone)} title={name}>
        <Icon className="size-4" aria-hidden />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="type-admin-body text-foreground">
          {name && !item.message.startsWith(`${name}:`) && <span className="sr-only">{`${name}: `}</span>}
          {item.message}
        </span>
        {!item.noAge && (
          <time dateTime={item.since} className="type-admin-meta text-muted-foreground">
            {relativeTime(item.since, now)}
          </time>
        )}
      </span>
    </>
  )
  const href = attentionHref(item)
  const record = attentionRecord(item)
  const layout = "flex min-w-0 flex-1 items-start gap-3"
  const link = cn(layout, "-mx-2 min-h-(--control-touch) rounded-lg px-2 py-1 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring")
  return (
    <li data-kind={item.kind} className="flex flex-col gap-2 py-3 has-[[data-dismissed]]:hidden sm:flex-row sm:items-center sm:gap-3">
      {record ? (
        <RecordLink kind={record.kind} id={record.id} href={record.href} className={link}>
          {body}
        </RecordLink>
      ) : href ? (
        <Link href={href} className={link}>
          {body}
        </Link>
      ) : (
        <div className={layout}>{body}</div>
      )}
      {!readOnly && <AttentionAction item={item} onAction={onAction} onDismiss={onDismiss} noDismiss={noDismiss} />}
    </li>
  )
}

export function NeedsAttention({ items, now, onAction, onDismiss, readOnly, noDismiss, dismissKinds, className }: NeedsAttentionProps) {
  if (items.length === 0) {
    return <EmptyState className={className} title="Nothing needs you." line="Failed cards, unscheduled jobs and late jobs show up here." />
  }
  const at = now ?? new Date().toISOString()
  return (
    <ul data-slot="needs-attention" className={cn("divide-y divide-border", className)}>
      {items.map((item, i) => (
        <Row key={`${item.kind}-${item.key ?? item.passId ?? i}`} item={item} now={at} onAction={onAction} onDismiss={onDismiss} readOnly={readOnly} noDismiss={noDismiss || (dismissKinds ? !dismissKinds.has(item.kind) : false)} />
      ))}
    </ul>
  )
}
