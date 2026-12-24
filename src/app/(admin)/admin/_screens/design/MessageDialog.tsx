"use client"

import { useEffect, useState } from "react"
import { ConfirmDialog } from "@/components/blocks/ConfirmDialog"
import { FormRow } from "@/components/blocks/FormRow"
import { Textarea } from "@/components/ui/textarea"
import type { ConfirmFacts } from "./confirm-copy"
import { optionClass, optionGroup } from "@/components/blocks/option-styles"
import { useKeyboardFocus } from "@/components/blocks/keyboard-focus"
import { cn } from "@/lib/utils"
import { useMessageRedirect } from "../message-redirect"

import { useCompany } from "@/components/blocks/company-context"
import { textOpening } from "@/sms/opening"
import { countLine, countOf, placeholderOf, sentWords } from "./message-compose"

/** Send a message: the channel as a chip at the top (a text, or an email when both exist), the fixed "Hello from Trailhead Irrigation." opening in grey before the cursor, a live count, and a preview of exactly what the customer reads (the opt-out line only on the first text to that number). */
export function MessageDialog({ facts, onClose, onSend, initialBody = "" }: { facts: ConfirmFacts; onClose: () => void; onSend: (m: { channel: "text" | "email"; body: string }) => void; /** the words the box opens with (after the fixed "Hello from Trailhead Irrigation." opening): a move's "Your spring turn-on is now Fri, Nov 20 at 9:00 am." */ initialBody?: string }) {
  const [channel, setChannel] = useState<"text" | "email">(facts.channel === "email" ? "email" : "text")
  const [body, setBody] = useState(initialBody)
  const kbd = useKeyboardFocus()
  const company = useCompany()
  // inside the phone app the conversation is the place to write: open it and draw no dialog
  const redirect = useMessageRedirect()
  const toConversation = redirect !== null && redirect.handles(facts) && !(redirect.keepEmail && facts.channel === "email")
  useEffect(() => {
    if (toConversation) (redirect.open(facts), onClose())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  if (toConversation) return null
  const isText = channel === "text"
  const sent = sentWords(channel, body, Boolean(facts.firstText), company)
  const count = countOf(channel, body, Boolean(facts.firstText), company)
  return (
    <ConfirmDialog open onOpenChange={(o) => !o && onClose()} size="md" title="Send a message" confirmLabel={isText ? "Send the text" : "Send the email"} confirmDisabled={!body.trim()} slot="message-dialog" onConfirm={async () => (onSend({ channel, body: sent }), { ok: true })}>
      <div className="flex flex-col gap-3 text-sm">
        <div role="radiogroup" aria-label="Channel" className={cn("flex flex-wrap gap-2", optionGroup)} data-kbd={kbd.shown || undefined} {...kbd.handlers}>
          {([["text", `Text to ${facts.phone}`], ["email", `Email to ${facts.email ?? "the customer"}`]] as const).map(([c, label]) => (
            <button key={c} type="button" role="radio" aria-checked={channel === c} onClick={() => setChannel(c)} className={cn(optionClass({ selected: channel === c, focus: "selfKbd" }), "min-h-11 px-3 font-medium")}>{label}</button>
          ))}
        </div>
        <FormRow label="Message">
          <div className="flex flex-col gap-1">
            {isText && <span className="text-muted-foreground">{textOpening(company)}</span>}
            <Textarea value={body} rows={3} onChange={(e) => setBody(e.target.value)} placeholder={placeholderOf(channel, facts.first)} />
          </div>
        </FormRow>
        {isText && <p className="text-muted-foreground">{countLine(count)}</p>}
        <div>
          <p className="mb-1 text-muted-foreground">What {facts.first} will see</p>
          <p data-slot="message-preview" className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-bl-sm bg-stone px-3 py-2">{body.trim() ? sent : "Your message appears here."}</p>
        </div>
      </div>
    </ConfirmDialog>
  )
}
