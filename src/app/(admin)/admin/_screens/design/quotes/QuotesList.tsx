"use client"

import { useMemo, useState, type ReactNode } from "react"
import { CircleCheck, CircleX, Clock, Percent, TrendingUp } from "lucide-react"
import { useBulkRemove, type BulkRemoveOptions } from "@/components/blocks/BulkRemove"
import { DataGrid, type GridColumnDef } from "@/components/blocks/DataGrid"
import type { GridCardSlots } from "@/components/blocks/DataGridCard"
import { PageHeader } from "@/components/blocks/PageHeader"
import { StatusPill } from "@/components/blocks/StatusPill"
import { SummaryBand } from "@/components/blocks/SummaryBand"
import { TextLink } from "@/components/blocks/TextLink"
import { recordHref } from "@/components/blocks/record-preview-model"
import { Button } from "@/components/ui/button"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { quoteStays } from "@/lib/quotes/delete-rules"
import { canQuote } from "@/lib/quotes/rules"
import { QUOTE_ARCHIVE_REASONS } from "../requests/request-model"
import { QuoteReminderDialog } from "./QuoteDialogs"
import { QUOTE_TABS, closeRate, oldestWaitingDays, quoteRowsOf, quoteTotals, sortQuoteRows, tabCounts, type QuoteListRow, type QuoteTab } from "./quote-list-model"
import { QUOTE_PILL, agoDays, dayOf, money, type Channel, type QuoteRecord } from "./quote-model"

// Quotes, a nav item after Jobs (Hannah, Nov 20 2026), the list of the quote records (Nov 22 2026: a quote is its own record, so Drafts are here too, and "New quote" is this page's one filled
// button). From the top: a row of tiles by stage (Open pipeline, Waiting for an answer with how long the oldest has waited, Approved this month, Declined this month, and Close rate, which is
// shown only once a quote is decided and is only approved divided by approved plus declined); each tile that has something to show is also the filter, it sets the tab below. Then status tabs
// with live counts (All, Draft, Sent, Approved, Declined, Replaced, Archived), then search and one `DataGrid` with the quote number, customer and what it is for, the amount, the deposit (a
// dollar figure or a dash), the day it was sent with its age, the status pill and a Next action: Remind on a Sent quote (the quote's own reminder dialog, once a day), and nothing on the others.
// The waiting ones come first. One link a row (Hannah, Nov 25 2026): the quote's number is the link, the whole row opens the quote's page, and the customer is plain text. On a phone the table is
// cards, the tiles two by two and the tabs a row that scrolls sideways. Pure props.

/** a row action: a quiet text link that never wraps (Remind) */
const ROW_ACTION = "whitespace-nowrap px-2 type-ui-small"
const CARD: GridCardSlots = { line: ["customer", "service"], state: "status", when: ["datesText"], money: "amount", actions: "next" }
const TAB_WORDS: Record<QuoteTab, string> = { all: "All", draft: QUOTE_PILL.draft.label, sent: QUOTE_PILL.sent.label, approved: QUOTE_PILL.approved.label, declined: QUOTE_PILL.declined.label, replaced: QUOTE_PILL.replaced.label, archived: QUOTE_PILL.archived.label }
const days = (n: number) => `${n} ${n === 1 ? "day" : "days"}`

/** Next action: Remind on a Sent quote (greyed once pressed today). Every other row has none: the row itself opens the quote. */
function NextAction({ row, onRemind }: { row: QuoteListRow; onRemind: (r: QuoteListRow) => void }) {
  if (row.state !== "sent") return null
  return (
    <span className="flex flex-nowrap items-center justify-end">
      <TextLink weight="medium" className={ROW_ACTION} disabled={row.remindedToday} onClick={() => onRemind(row)}>
        {row.remindedToday ? "Reminded today" : "Remind"}
      </TextLink>
    </span>
  )
}

export interface QuotesListProps {
  quotes: readonly QuoteRecord[]
  /** the moment ages are counted from */
  now: string
  /** the reminder the dialog sent: the store's `remind`, and the toast */
  onRemind?: (quote: QuoteRecord, o: { via: Channel; line: string }) => void | { ok: true } | { ok: false; message: string } | Promise<void | { ok: true } | { ok: false; message: string }>
  /** where a quote's number leads; the prototype's own address by default (the live page links straight to the quote's id) */
  hrefOf?: (number: string) => string
  /** the live page: the reminder is the API's one fixed message */
  live?: boolean
  /** New quote, the page's one filled button: opens the sheet (customer, what it is for) */
  onNewQuote?: () => void
  /** the tab that is open on first render (a link from Home: Sent; the no-match story) */
  initialTab?: QuoteTab
  /** bulk archive and delete; without them the list has no checkboxes */
  onArchive?: BulkRemoveOptions<QuoteListRow>["onArchive"]
  onDelete?: BulkRemoveOptions<QuoteListRow>["onDelete"]
}

export function QuotesList({ quotes, now, onRemind, onNewQuote, initialTab = "all", hrefOf = recordHref.quote, live = false, onArchive, onDelete }: QuotesListProps) {
  const bulk = useBulkRemove<QuoteListRow>({
    noun: ["quote", "quotes"],
    onArchive,
    onDelete,
    reasons: QUOTE_ARCHIVE_REASONS,
    archiveStays: (r) => (canQuote(r.state, "archive") ? undefined : r.state === "archived" ? "Already archived" : r.state === "approved" ? "Approved" : "Replaced"),
    deleteStays: (r) => quoteStays({ sentOn: r.sentOn, jobId: r.jobId, replaces: quotes.find((q) => q.id === r.id)?.replaces }),
  })
  const [tab, setTab] = useState<QuoteTab>(initialTab)
  const [remind, setRemind] = useState<QuoteListRow | null>(null)
  const rows = useMemo(() => quoteRowsOf(quotes, now), [quotes, now])
  const sorted = useMemo(() => sortQuoteRows(rows), [rows])
  const data = useMemo(() => (tab === "all" ? sorted : sorted.filter((r) => r.state === tab)), [sorted, tab])
  const t = quoteTotals(rows, now)
  const counts = tabCounts(rows)
  const oldest = oldestWaitingDays(rows, now)
  const rate = closeRate(rows)
  const remindQuote = remind ? quotes.find((q) => q.id === remind.id) : undefined

  const columns = useMemo<GridColumnDef<QuoteListRow>[]>(
    () => [
      {
        id: "number",
        accessorFn: (r) => `${r.id} ${r.customer} ${r.street}`,
        header: "Quote",
        meta: { href: (r) => hrefOf((r as QuoteListRow).id), csv: (r) => (r as QuoteListRow).id },
        cell: ({ row: { original: r } }) => <span className="whitespace-nowrap">{r.id}</span>,
      },
      { id: "customer", accessorFn: (r) => r.customer, header: "Customer" },
      { id: "service", accessorFn: (r) => r.service, header: "For" },
      { id: "amount", accessorFn: (r) => r.amount, header: "Amount", meta: { align: "right", csv: (r) => String((r as QuoteListRow).amount) }, cell: ({ row: { original: r } }) => money(r.amount) },
      {
        id: "deposit",
        accessorFn: (r) => r.deposit ?? 0,
        header: "Deposit",
        meta: { align: "right", csv: (r) => String((r as QuoteListRow).deposit ?? "") },
        cell: ({ row: { original: r } }) =>
          r.deposit ? (
            money(r.deposit)
          ) : (
            <span className="text-muted-foreground">
              <span aria-hidden>{"—"}</span>
              <span className="sr-only">No deposit</span>
            </span>
          ),
      },
      {
        id: "sent",
        accessorFn: (r) => r.sentOn ?? "",
        header: "Sent",
        meta: { csv: (r) => (r as QuoteListRow).sentOn ?? "" },
        cell: ({ row: { original: r } }) =>
          r.sentOn ? (
            <span className="flex flex-col whitespace-nowrap leading-tight">
              <span>{dayOf(r.sentOn)}</span>
              {agoDays(r.sentOn, now) && <span className="type-ui-fine text-muted-foreground">{agoDays(r.sentOn, now)}</span>}
            </span>
          ) : (
            <span className="text-muted-foreground">Not sent</span>
          ),
      },
      { id: "datesText", accessorFn: (r) => (r.sentOn ? [`Sent ${dayOf(r.sentOn)}`, agoDays(r.sentOn, now)].filter(Boolean).join(", ") : "Not sent"), header: "Sent and age" },
      { id: "status", accessorFn: (r) => r.state, header: "Status", meta: { csv: (r) => QUOTE_PILL[(r as QuoteListRow).state].label }, cell: ({ row: { original: r } }) => <StatusPill status={QUOTE_PILL[r.state].status} label={QUOTE_PILL[r.state].label} /> },
      {
        id: "next",
        enableSorting: false,
        enableHiding: false,
        header: "Next action",
        meta: { align: "right" },
        cell: ({ row: { original: r } }) => <NextAction row={r} onRemind={setRemind} />,
      },
    ],
    [now, hrefOf],
  )

  const plural = (n: number) => `${n} ${n === 1 ? "quote" : "quotes"}`
  const tile = (label: string, value: string, sub: ReactNode, icon: typeof Clock, to: QuoteTab | null, any: boolean) => ({
    label,
    value,
    sub,
    icon,
    tone: "plain" as const,
    ...(to && any ? { onClick: () => setTab(to) } : {}),
  })
  const band = [
    tile("Open pipeline", money(t.waiting.total), plural(t.waiting.count), TrendingUp, "sent", t.waiting.count > 0),
    tile("Waiting for an answer", String(t.waiting.count), oldest === null ? "Nothing waiting" : <span className="whitespace-nowrap">{`Oldest: ${days(oldest)}`}</span>, Clock, "sent", t.waiting.count > 0),
    tile("Approved this month", money(t.approved.total), `${plural(t.approved.count)} approved`, CircleCheck, "approved", t.approved.count > 0),
    tile("Declined this month", String(t.declined.count), t.declined.count ? money(t.declined.total) : "None declined", CircleX, "declined", t.declined.count > 0),
    ...(rate ? [tile("Close rate", `${rate.percent}%`, `${rate.approved} approved of ${rate.decided} decided`, Percent, null, false)] : []),
  ]

  return (
    <div data-slot="quotes-list" className="flex flex-col gap-4">
      <PageHeader title="Quotes" context={rows.length ? `${t.waiting.count} waiting, ${money(t.waiting.total)}.` : "No quotes yet."} primary={onNewQuote ? <Button type="button" onClick={onNewQuote}>New quote</Button> : undefined} />
      <SummaryBand
        items={band}
        oneRow
      />
      <Tabs value={tab} onValueChange={(v) => setTab(v as QuoteTab)}>
        <TabsList variant="line" aria-label="Status" className="h-11! w-full max-w-full justify-start overflow-x-auto border-b border-border p-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {QUOTE_TABS.map((value) => (
            <TabsTrigger key={value} value={value} aria-controls={undefined} className="min-h-(--control-touch) flex-none px-3 after:bottom-0! data-[state=active]:font-semibold">
              {TAB_WORDS[value]}
              <span className="tabular-nums text-muted-foreground">{counts[value]}</span>
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <DataGrid
        columns={columns}
        bulkActions={bulk.actions}
        card={CARD}
        data={data}
        getRowId={(r) => r.id}
        search={{ column: "number", placeholder: "Search by number or name" }}
        hiddenColumns={["datesText"]}
        rowOpens
        exportName="quotes"
        pageSize={25}
        noMatchTitle="No quotes match."
        emptyTitle={rows.length ? "No quotes match." : "No quotes yet"}
        emptyLine={rows.length ? "" : "A quote shows here when you make one."}
      />
      {bulk.dialog}
      {remind && remindQuote && <QuoteReminderDialog quote={remindQuote} live={live} onClose={() => setRemind(null)} onSend={(o) => onRemind?.(remindQuote, o)} />}
    </div>
  )
}
