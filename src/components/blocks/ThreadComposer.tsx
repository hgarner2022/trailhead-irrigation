"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { FormRow } from "./FormRow"

// The box under a thread: the same free-text send the Send a text dialog makes (`messages.send` kind note, 320 characters, the opt-out line added to a
// number's first text), with the dialog's own sentence over it and its notices (texts paused, number not registered). A refusal shows in the API's
// words under the box; a send that goes clears the box and the thread draws the bubble. When a customer cannot be texted the box is replaced by the
// sentence that says why (`replacedBy`). Client component; the panel passes `onSend`, a server action in the app.

export const COMPOSER_MAX = 320

export interface ThreadComposerProps {
  /** what the box says before it goes: where it goes and the opt-out line (the dialog's `textConsentLine`), or the paused notice */
  note: string
  /** a notice above the note: the number is not registered */
  notice?: string
  /** the box is replaced by this sentence (the customer replied STOP) */
  replacedBy?: string
  /** the button's words: "Send text", or "Send email" while texts are paused */
  sendLabel: string
  /** false when there is nowhere to send (no mobile) */
  canSend: boolean
  /** sends the words; answers ok or the API's refusal */
  onSend: (text: string) => Promise<{ ok: true } | { ok: false; message: string }>
}

export function ThreadComposer({ note, notice, replacedBy, sendLabel, canSend, onSend }: ThreadComposerProps) {
  const [text, setText] = useState("")
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState("")
  if (replacedBy) {
    return (
      <p data-slot="thread-composer-replaced" className="w-full type-admin-body text-muted-foreground">
        {replacedBy}
      </p>
    )
  }
  const send = async () => {
    const words = text.trim()
    if (!words || busy) return
    setBusy(true)
    setProblem("")
    const out = await onSend(words)
    setBusy(false)
    if (out.ok) setText("")
    else setProblem(out.message)
  }
  return (
    <form
      data-slot="thread-composer"
      className="flex w-full flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        void send()
      }}
    >
      {notice && <p className="type-admin-caption text-warning">{notice}</p>}
      <p className="type-admin-caption text-muted-foreground">{note}</p>
      <FormRow label="Text to send" hideLabel hint={`${text.length}/${COMPOSER_MAX}`}>
        <Textarea value={text} maxLength={COMPOSER_MAX} rows={2} className="min-h-0 resize-none" onChange={(e) => setText(e.target.value)} placeholder="Running 20 minutes late." />
      </FormRow>
      <p role="alert" className="type-admin-body text-destructive empty:hidden">
        {problem}
      </p>
      <Button type="submit" disabled={!text.trim() || !canSend || busy} className="min-h-11 self-end">
        {sendLabel}
      </Button>
    </form>
  )
}
