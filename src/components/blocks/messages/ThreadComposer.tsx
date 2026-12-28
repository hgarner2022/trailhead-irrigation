"use client"

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Notice } from "../Notice"
import { useCompany, useTexter } from "../company-context"
import { PinnedBar } from "../field"
import { textOpening } from "@/sms/opening"
import { MAX_WORDS, countLine, countOf, placeholderOf, sentWords } from "@/lib/admin/message-compose"

// The reply box of a conversation, pinned at the bottom above the tab bar (Jobber's "Send a message" box; Hannah, Dec 4 2026: no pop-up, the box is always there). It sends a TEXT: the thread is texts only, so there is no channel
// choice. The rules are the office dialog's (`message-compose.ts`): the fixed opening ("Hey, this is Ryan with Trailhead Lawn & Irrigation."), the count against 160, and the opt-out line on the first text a number gets. The box grows to four lines and keeps its draft
// per customer in the app. When nothing can be sent (offline, texts paused with no email, no mobile number) the box is replaced by the office's own sentence.

export interface ThreadComposerProps {
  first: string
  draft: string
  onDraft: (v: string) => void
  /** the first text this number has had: the opt-out line is added */
  firstText: boolean
  /** called with the whole text as it goes out ("Hey, this is Ryan with Trailhead Lawn & Irrigation. ...") and the words alone (the live app sends the words: the server adds the opener and the opt-out line). It may answer the API's refusal, which shows under the box and keeps the words. */
  onSend: (text: string, words: string) => void | { ok: true } | { ok: false; message: string } | Promise<void | { ok: true } | { ok: false; message: string }>
  /** why nothing can be sent, in the office's words; the box is not drawn */
  blocked?: string
  /** said above the box while it still works (texts paused: it goes by email) */
  note?: string
  /** a warning above the note (the sending number is not registered) */
  notice?: string
  /** the button's words; "Send the text" unless texts are paused ("Send email") */
  sendLabel?: string
  /** false when there is nowhere to send: Send is off */
  canSend?: boolean
  /** texts are paused and this goes by email: no opening and no text count (an email carries neither) */
  email?: boolean
  /** no signal: Send is off */
  offline?: boolean
  autoFocus?: boolean
  /** inside a drawer the box is the drawer's own footer, not the phone's pinned bar */
  inline?: boolean
  /** the box is not drawn, this is: a number no customer has has no box, its way forward is "New customer" */
  replacement?: ReactNode
}

export function ThreadComposer({ first, draft, onDraft, firstText, onSend, blocked, note, notice, sendLabel = "Send the text", canSend = true, email, offline, autoFocus, inline, replacement }: ThreadComposerProps) {
  const company = useCompany()
  const texter = useTexter()
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState("")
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
  const count = countOf("text", draft, firstText, company, texter)
  const can = Boolean(draft.trim()) && !offline && canSend && !busy
  const send = async () => {
    if (!can) return
    setProblem("")
    setBusy(true)
    const out = await onSend(sentWords("text", draft, firstText, company, texter), draft.trim())
    setBusy(false)
    if (out && !out.ok) setProblem(out.message)
    else onDraft("")
  }
  return (
    <Bar className="[&_textarea]:min-h-(--control-touch)">
      <form data-slot="thread-composer" className="flex flex-col gap-1" onSubmit={(e) => (e.preventDefault(), void send())}>
        {notice && <p className="type-admin-meta text-warning">{notice}</p>}
        {note && <p className="type-admin-meta text-muted-foreground">{note}</p>}
        <div className="flex flex-col gap-0.5">
          {!email && <span className="type-admin-meta text-muted-foreground">{textOpening(company, texter)}</span>}
          <Textarea ref={box} rows={1} maxLength={MAX_WORDS} value={draft} onChange={(e) => onDraft(e.target.value)} placeholder={placeholderOf(email ? "email" : "text", first)} aria-label={email ? placeholderOf("email", first) : `Text to ${first}`} className="max-h-28 min-h-(--control-touch) resize-none overflow-y-auto py-2.5 leading-6" />
        </div>
        <p role="alert" className="type-admin-meta text-destructive empty:hidden">
          {problem}
        </p>
        <div className="flex items-center justify-between gap-3">
          {email ? <span /> : <p className="type-admin-meta text-muted-foreground">{countLine(count)}</p>}
          <Button type="submit" size="lg" disabled={!can}>
            {sendLabel}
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
