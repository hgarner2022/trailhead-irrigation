"use client"

import { useState } from "react"
import { Check, KeyRound } from "lucide-react"
import { cn } from "@/lib/utils"
import { FIELD_FOCUS } from "./field-kit"

// The way in as the admin's Property block would draw it, at a touch size: one 48 px row on a quiet tint with a key, "Gate code" and the code in the card size; pressing it copies the code ("Copy" and "Copied" are that press's plain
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
    <div data-slot="field-gate" className={cn("overflow-hidden rounded-lg border border-border bg-stone", className)}>
      {code && (
        <button type="button" onClick={copy} aria-label={`Gate code ${code}, ${copied ? "Copied" : "Copy"}`} className={cn("flex min-h-12 w-full cursor-pointer items-center gap-3 px-3 text-left hover:bg-navy/5", FIELD_FOCUS)}>
          <KeyRound className="size-4 shrink-0 text-navy" aria-hidden />
          <span className="type-admin-meta text-muted-foreground">Gate code</span>
          <span className="flex-1 type-admin-card tracking-wider text-navy">{code}</span>
          <span className="flex items-center gap-1 type-admin-label text-navy">
            {copied && <Check className="size-4" aria-hidden />}
            {copied ? "Copied" : "Copy"}
          </span>
        </button>
      )}
      {note && <p className={cn("px-3 py-2 type-admin-body text-foreground", code && "border-t border-border")}>{note}</p>}
    </div>
  )
}
