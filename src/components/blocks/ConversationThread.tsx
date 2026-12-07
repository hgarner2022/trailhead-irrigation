"use client"

import { useEffect, useRef } from "react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { LIST_ERROR } from "./ConversationList"
import { aboutLabel, byDay, metaOf, separatorOf, timeOf, wordsOf, type ThreadMessage } from "./conversation-model"

// One conversation as bubbles (docs/plans/2026-12-04-two-way-texting-backend.md): the customer's texts at the left in a neutral bubble, ours at the
// right in navy, a separator for each day, and under ours the sender (a person's first name or Trailhead), the time and the delivery words, in the warning
// tone when the text was not delivered. A text that knows its visit or invoice has a record button under it; a long link in our own text is not printed
// raw (`wordsOf`: the button opens the same page). It opens scrolled to the newest text, and scrolls again when one arrives. Presentational. Client component.

export { LIST_ERROR as THREAD_ERROR }

export interface ConversationThreadProps {
  messages: ThreadMessage[]
  now: string
  /** opens the record a text is about, in the same panel */
  onOpenAbout?: (about: NonNullable<ThreadMessage["about"]>) => void
  loading?: boolean
  error?: string
  onRetry?: () => void
  className?: string
}

function Bubble({ message, onOpenAbout }: { message: ThreadMessage; onOpenAbout?: ConversationThreadProps["onOpenAbout"] }) {
  const ours = message.direction === "out"
  const trouble = ours && message.delivery?.trouble
  const words = wordsOf(message) || (message.mediaCount > 0 ? "(picture)" : "")
  return (
    <li data-slot="thread-message" data-direction={message.direction} className={cn("flex max-w-[85%] flex-col gap-1", ours ? "items-end self-end" : "items-start self-start")}>
      <p className={cn("whitespace-pre-wrap break-words rounded-lg px-3 py-2 type-admin-body", ours ? "bg-navy text-white" : "bg-stone text-foreground")}>{words}</p>
      <p className={cn("type-admin-caption", trouble ? "font-medium text-warning" : "text-muted-foreground")}>{ours ? metaOf(message) : timeOf(message.at)}</p>
      {message.about && onOpenAbout && (
        <Button type="button" variant="link" size="sm" className="h-auto min-h-11 px-0 text-primary-dark" onClick={() => onOpenAbout(message.about!)}>
          {aboutLabel(message.about)}
        </Button>
      )}
    </li>
  )
}

export function ConversationThread({ messages, now, onOpenAbout, loading, error, onRetry, className }: ConversationThreadProps) {
  const end = useRef<HTMLDivElement>(null)
  const newest = messages[messages.length - 1]?.id
  // The newest text is in view when the thread opens and when one arrives (jsdom has no scrollIntoView).
  useEffect(() => {
    end.current?.scrollIntoView?.({ block: "end" })
  }, [newest])
  if (error) {
    return (
      <div role="alert" className={cn("flex flex-col items-start gap-2 type-admin-body text-destructive", className)}>
        <p>{error}</p>
        {onRetry && (
          <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={onRetry}>
            Try again
          </Button>
        )}
      </div>
    )
  }
  if (loading && messages.length === 0) {
    return (
      <div data-slot="conversation-thread-loading" aria-busy="true" className={cn("flex flex-col gap-3", className)}>
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-10 w-1/2 self-end" />
        <Skeleton className="h-10 w-3/5" />
      </div>
    )
  }
  return (
    <div data-slot="conversation-thread" className={cn("flex flex-col gap-4", className)}>
      {byDay(messages).map((group) => (
        <section key={group.day} aria-label={separatorOf(group.at, now)} className="flex flex-col gap-3">
          <h3 className="self-center type-admin-caption font-medium text-muted-foreground">{separatorOf(group.at, now)}</h3>
          <ol className="flex flex-col gap-3">
            {group.messages.map((m) => (
              <Bubble key={m.id} message={m} onOpenAbout={onOpenAbout} />
            ))}
          </ol>
        </section>
      ))}
      <div ref={end} aria-hidden />
    </div>
  )
}
