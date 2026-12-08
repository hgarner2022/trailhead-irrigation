"use client"

import { Fragment } from "react"
import { TriangleAlert } from "lucide-react"
import { statusWords, isTrouble } from "../MessageThread"
import { dayOf } from "@/lib/admin/calendar"
import { TIME_ZONE, shortDay } from "@/lib/admin/format"
import type { Message } from "@/lib/admin/types"
import { cn } from "@/lib/utils"
import { readableBody, senderOf } from "./conversation-model"

// The phone's conversation, the way Jobber's and iMessage's are drawn: what we sent on the right in navy, what the customer wrote on the left in a neutral bubble, the day between days, and under each of ours who sent it, the time
// and how it went (the office's own delivery words, in the warning colour with its icon when it did not arrive). Nothing is a card: the thread sits on the page. Pure render.

const TIME = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: TIME_ZONE })
/** "9:15 am" */
export const timeOf = (iso: string): string => TIME.format(new Date(iso)).replace(" AM", " am").replace(" PM", " pm")
/** "Today", else "Tue, Nov 3" */
export const dayLabel = (iso: string, today: string): string => (dayOf(iso, TIME_ZONE) === today ? "Today" : shortDay(dayOf(iso, TIME_ZONE)))

export interface BubbleProps {
  message: Message
  /** the button under the message that opens the record it is about ("Open visit") */
  record?: { label: string; onOpen: () => void }
}

/** One message: a customer's on the left, ours on the right. A link in it is not printed: the words stand and the record button under the bubble opens what it was about; the whole text stays the bubble's accessible description (`aria-description`). */
export function Bubble({ message, record }: BubbleProps) {
  const inbound = message.direction === "in"
  const trouble = !inbound && isTrouble(message)
  const words = readableBody(message.body)
  const hidden = words !== message.body
  return (
    <li data-slot="bubble" data-side={inbound ? "in" : "out"} data-trouble={trouble || undefined} data-status={message.status} className={cn("flex max-w-[80%] flex-col gap-1", inbound ? "items-start self-start" : "items-end self-end")}>
      <p aria-description={hidden ? message.body : undefined} className={cn("whitespace-pre-wrap rounded-2xl px-3 py-2 type-admin-body [overflow-wrap:anywhere]", inbound ? "rounded-bl-sm bg-stone text-foreground" : "rounded-br-sm bg-navy text-white", trouble && "ring-2 ring-warning")}>{words}</p>
      <p className={cn("flex flex-wrap items-center gap-1 type-admin-dense", inbound ? "justify-start" : "justify-end text-right", trouble ? "font-medium text-warning" : "text-muted-foreground")}>
        {trouble && <TriangleAlert className="size-3.5 shrink-0" aria-hidden />}
        <span>{inbound ? timeOf(message.at) : `${senderOf(message)} · ${timeOf(message.at)} · ${statusWords(message)}`}</span>
      </p>
      {record && !inbound && (
        <button type="button" onClick={record.onOpen} className="-my-1 min-h-11 cursor-pointer rounded-lg px-1 type-admin-label text-navy underline-offset-2 outline-hidden hover:underline focus-visible:ring-2 focus-visible:ring-ring">
          {record.label}
        </button>
      )}
    </li>
  )
}

export interface BubblesProps {
  messages: readonly Message[]
  /** the sample world's today, ISO */
  today: string
  /** the button under a visit's last message */
  recordFor?: (m: Message) => { label: string; onOpen: () => void } | undefined
}

/** The thread, oldest first, a separator where the day changes; the record button sits under the last message about it. */
export function Bubbles({ messages, today, recordFor }: BubblesProps) {
  return (
    <ol data-slot="message-thread" aria-label="Messages" className="flex flex-col gap-3">
      {messages.map((m, i) => {
        const prev = messages[i - 1]
        // the record button belongs to OUR newest message about that visit or job, never to a customer's reply that came after it
        const key = m.visitId ?? m.jobId
        const last = m.direction !== "in" && Boolean(key) && !messages.slice(i + 1).some((n) => n.direction !== "in" && (n.visitId ?? n.jobId) === key)
        const newDay = !prev || dayOf(prev.at, TIME_ZONE) !== dayOf(m.at, TIME_ZONE)
        return (
          <Fragment key={m.id}>
            {newDay && <li data-slot="day-separator" className="self-center pt-2 type-admin-meta font-medium text-muted-foreground">{dayLabel(m.at, today)}</li>}
            <Bubble message={m} record={last ? recordFor?.(m) : undefined} />
          </Fragment>
        )
      })}
    </ol>
  )
}
