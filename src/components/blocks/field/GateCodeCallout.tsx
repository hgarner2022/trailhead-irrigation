"use client"

import { useState } from "react"
import { Check, Copy, KeyRound } from "lucide-react"
import { cn } from "@/lib/utils"
import { FIELD_FOCUS } from "./field-kit"

// The way in, as one calm block (Hannah, Dec 1 2026: not a grey box of stacked labels): a navy rule on the left, "Gate code" over the code in the figure size, one 56 px Copy, and under it the access words in
// plain sentences ("Must be home. Side gate sticks. Lift the latch and push."). Nothing draws when the yard has no code, no note and no must-be-home.

export interface GateCodeCalloutProps {
  code?: string
  /** the access note and "Must be home", already in sentences */
  note?: string
  className?: string
}

export function GateCodeCallout({ code, note, className }: GateCodeCalloutProps) {
  const [copied, setCopied] = useState(false)
  if (!code && !note) return null
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code ?? "")
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // no clipboard (an insecure page): the code stays on screen to read
    }
  }
  return (
    <div data-slot="field-gate" className={cn("flex flex-col gap-2 border-l-4 border-navy bg-background py-1 pl-4", className)}>
      {code && (
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="flex items-center gap-2 type-field-caption text-foreground">
              <KeyRound className="size-5" aria-hidden />
              Gate code
            </p>
            <p className="type-field-figure tracking-wide text-navy">{code}</p>
          </div>
          <button type="button" onClick={copy} className={cn("flex min-h-14 min-w-28 cursor-pointer items-center justify-center gap-2 rounded-lg border border-border px-4 type-field-label text-navy hover:bg-stone", FIELD_FOCUS)}>
            {copied ? <Check className="size-5" aria-hidden /> : <Copy className="size-5" aria-hidden />}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      )}
      {note && <p className="type-field-body text-foreground">{note}</p>}
    </div>
  )
}
