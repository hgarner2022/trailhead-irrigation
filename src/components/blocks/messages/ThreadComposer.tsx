"use client"

import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Notice } from "../Notice"
import { PinnedBar } from "../field"
import { countLine, countOf, placeholderOf, sentWords } from "@/lib/admin/message-compose"

// The reply box of a conversation, pinned at the bottom above the tab bar (Jobber's "Send a message" box; Hannah, Dec 4 2026: no pop-up, the box is always there). It sends a TEXT: the thread is texts only, so there is no channel
// choice. The rules are the office dialog's (`message-compose.ts`): the fixed "Trailhead:" opener, the count against 160, and the opt-out line on the first text a number gets. The box grows to four lines and keeps its draft
// per customer in the app. When nothing can be sent (offline, texts paused with no email, no mobile number) the box is replaced by the office's own sentence.

export interface ThreadComposerProps {
  first: string
  draft: string
  onDraft: (v: string) => void
  /** the first text this number has had: the opt-out line is added */
  firstText: boolean
  /** called with the whole text as it goes out ("Trailhead: ...") */
  onSend: (text: string) => void
  /** why nothing can be sent, in the office's words; the box is not drawn */
  blocked?: string
  /** said above the box while it still works (texts paused: it goes by email) */
  note?: string
  /** no signal: Send is off */
  offline?: boolean
  autoFocus?: boolean
  /** inside a drawer the box is the drawer's own footer, not the phone's pinned bar */
  inline?: boolean
  /** the box is not drawn, this is: a number no customer has has no box, its way forward is "New customer" */
  replacement?: ReactNode
}

export function ThreadComposer({ first, draft, onDraft, firstText, onSend, blocked, note, offline, autoFocus, inline, replacement }: ThreadComposerProps) {
  const Bar = inline ? InlineBar : PinnedBar
  const box = useRef<HTMLTextAreaElement>(null)
  // the box is one line and grows with what is typed, to four
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    el.style.height = "auto"
    el.style.height = `${el.scrollHeight}px`
  }, [draft])
  useEffect(() => {
    if (autoFocus) box.current?.focus({ preventScroll: true })
  }, [autoFocus])
  if (replacement) return <Bar>{replacement}</Bar>
  if (blocked) {
    return (
      <Bar>
        <Notice tone="warning">{blocked}</Notice>
      </Bar>
    )
  }
  const count = countOf("text", draft, firstText)
  const can = Boolean(draft.trim()) && !offline
  const send = () => can && (onSend(sentWords("text", draft, firstText)), onDraft(""))
  return (
    <Bar className="[&_textarea]:min-h-11">
      <form data-slot="thread-composer" className="flex flex-col gap-1" onSubmit={(e) => (e.preventDefault(), send())}>
        {note && <p className="type-admin-meta text-muted-foreground">{note}</p>}
        <div className="flex flex-col gap-0.5">
          <span className="type-admin-meta text-muted-foreground">Trailhead:</span>
          <Textarea ref={box} rows={1} value={draft} onChange={(e) => onDraft(e.target.value)} placeholder={placeholderOf("text", first)} aria-label={`Text to ${first}`} className="max-h-28 min-h-11 resize-none overflow-y-auto py-2.5 leading-6" />
        </div>
        <div className="flex items-center justify-between gap-3">
          <p className="type-admin-meta text-muted-foreground">{countLine(count)}</p>
          <Button type="submit" size="field" disabled={!can}>
            Send the text
          </Button>
        </div>
      </form>
    </Bar>
  )
}

/** The drawer's box: the footer of the panel, in flow. */
function InlineBar({ children, className }: { children: ReactNode; className?: string }) {
  return <div data-slot="inline-bar" className={cn("flex w-full flex-col gap-2", className)}>{children}</div>
}
