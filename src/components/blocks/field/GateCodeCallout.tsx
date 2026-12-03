"use client"

import { useState } from "react"
import { Check, KeyRound } from "lucide-react"
import { cn } from "@/lib/utils"
import { FIELD_FOCUS } from "./field-kit"

// The way in as the admin's Property block would draw it, at a touch size: one compact row (the common case is no code at all) with a key, "Gate code" and the code in the card size; pressing it copies the code ("Copy" and "Copied" are that press's plain
// labels). Under it the access words in plain sentences ("Must be home. Side gate sticks."). Nothing draws when the yard has no code, no note and no must-be-home.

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
    <div data-slot="field-gate" className={cn("flex flex-col gap-1", className)}>
      {code && (
        <button type="button" onClick={copy} aria-label={`Gate code ${code}, ${copied ? "Copied" : "Copy"}`} className={cn("-mx-1 flex min-h-12 w-[calc(100%+0.5rem)] cursor-pointer items-center gap-2 rounded-lg px-1 text-left hover:bg-stone", FIELD_FOCUS)}>
          <KeyRound className="size-4 shrink-0 text-navy" aria-hidden />
          <span className="type-admin-meta text-muted-foreground">Gate code</span>
          <span className="flex-1 type-admin-label tracking-wider text-navy">{code}</span>
          <span className="flex items-center gap-1 type-admin-meta text-navy">
            {copied && <Check className="size-4" aria-hidden />}
            {copied ? "Copied" : "Copy"}
          </span>
        </button>
      )}
      {note && <p className="type-admin-meta text-muted-foreground">{note}</p>}
    </div>
  )
}
