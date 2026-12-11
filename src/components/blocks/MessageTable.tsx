"use client"

import { useMemo, useState } from "react"
import { Mail, MessageSquare } from "lucide-react"
import { TIME_ZONE, shortDate } from "@/lib/admin/format"
import type { Message } from "@/lib/admin/types"
import { ConfirmDialog } from "./ConfirmDialog"
import { DataGrid, type GridColumnDef } from "./DataGrid"
import type { GridCardSlots } from "./DataGridCard"
import { KIND_NAMES, isTrouble, statusWords } from "./MessageThread"
import { StatusPill, type PillStatus } from "./StatusPill"

// Everything the app sent one customer, as a table (Hannah, Nov 19 2026: emails and more will come, so a list, not chat bubbles): Date,
// Message (the kind as the title, the first line of the body under it, quiet), Channel (icon and word), To (the number or address), Status
// (a dot pill: Delivered, Sent, Not delivered with its reason). Newest first. A row opens the whole message in a read-only dialog: the whole row is the
// target and the date is drawn as text, not in the link colour, because a message is not a record with a page (Hannah, Nov 25 2026: "Too many links"). On a phone
// the same rows are cards. It is a `DataGrid` underneath, so it sorts and pages like every other table; `compact` (in a side panel) leaves
// the To column out. Client component.

export interface MessageTableProps {
  messages: Message[]
  /** where each channel went: the customer's number and address */
  to: { sms: string; email: string }
  /** a side panel: no To column */
  compact?: boolean
  /** false on a record page, where an embedded table has no Columns or export toolbar. Default true */
  toolbar?: boolean
}

interface Row {
  id: string
  at: string
  date: string
  title: string
  preview: string
  channel: Message["channel"]
  to: string
  status: PillStatus
  statusLabel: string
  /** the customer wrote it ("Replied by text"): no delivery state, and it came from the number, not to it */
  inbound: boolean
  message: Message
}

const pillOf = (m: Message): PillStatus => (isTrouble(m) ? "failed" : m.status === "delivered" ? "active" : "pending")
const firstLine = (body: string) => body.split("\n")[0] ?? body

const COLUMNS: GridColumnDef<Row>[] = [
  { id: "date", accessorKey: "at", header: "Date", cell: ({ row }) => row.original.date, meta: { csv: (r) => (r as Row).date } },
  {
    id: "message",
    accessorFn: (r) => `${r.title} ${r.preview}`,
    header: "Message",
    cell: ({ row }) => (
      <span className="block min-w-0 max-w-[36ch]">
        <span className="block font-medium">{row.original.title}</span>
        <span className="block text-muted-foreground [overflow-wrap:anywhere]">{row.original.preview}</span>
      </span>
    ),
  },
  {
    id: "channel",
    accessorKey: "channel",
    header: "Channel",
    cell: ({ row }) => {
      const sms = row.original.channel === "sms"
      const Icon = sms ? MessageSquare : Mail
      return (
        <span className="inline-flex items-center gap-1.5">
          <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          {sms ? "Text" : "Email"}
        </span>
      )
    },
  },
  { id: "to", accessorKey: "to", header: "To" },
  { id: "status", accessorKey: "statusLabel", header: "Status", cell: ({ row }) => (row.original.inbound ? null : <StatusPill status={row.original.status} label={row.original.statusLabel} />) },
]

/** On a phone: the day, the kind, the first line, the channel, and the status. */
const CARD: GridCardSlots = { title: "date", line: ["message"], state: "status", when: ["channel"] }

export function MessageTable({ messages, to, compact, toolbar = true }: MessageTableProps) {
  const [open, setOpen] = useState<Row | null>(null)
  const rows = useMemo<Row[]>(
    () =>
      [...messages]
        .sort((a, b) => b.at.localeCompare(a.at))
        .map((m) => ({
          id: m.id,
          at: m.at,
          date: shortDate(m.at, TIME_ZONE),
          title: m.direction === "in" ? "Replied by text" : KIND_NAMES[m.kind],
          // a link in our own text is never printed (the thread's rule): the words stand without it
          preview: firstLine(m.body).replace(/\s*https?:\/\/\S+/g, ""),
          channel: m.channel,
          to: m.toName ?? (m.channel === "sms" ? to.sms : to.email),
          status: pillOf(m),
          statusLabel: m.direction === "in" ? "" : statusWords(m),
          inbound: m.direction === "in",
          message: m,
        })),
    [messages, to.sms, to.email],
  )
  return (
    <div data-slot="message-table">
      <DataGrid
        columns={COLUMNS}
        card={CARD}
        data={rows}
        getRowId={(r) => r.id}
        onOpen={setOpen}
        rowOpens
        nameTone="plain"
        hiddenColumns={compact ? ["to"] : undefined}
        toolbar={toolbar}
        inCard={!toolbar}
        pageSize={10}
        emptyTitle="No messages yet"
        emptyLine="Every email and text the app sends this customer shows here."
      />
      <ConfirmDialog
        open={open !== null}
        onOpenChange={(o) => !o && setOpen(null)}
        title={open?.title ?? "Message"}
        actions="none"
        size="md"
        slot="message-dialog"
      >
        {open && (
          <div className="flex flex-col gap-3 type-admin-body">
            <p className="text-muted-foreground">
              {open.inbound ? `Text from ${open.to}` : `${open.channel === "sms" ? "Text" : "Email"} to ${open.to}`} · {open.date}{open.statusLabel ? ` · ${open.statusLabel}` : ""}
            </p>
            <p className="whitespace-pre-wrap rounded-lg bg-stone p-3">{open.message.body}</p>
          </div>
        )}
      </ConfirmDialog>
    </div>
  )
}
