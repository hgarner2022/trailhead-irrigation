"use client"

import { useEffect, useLayoutEffect, useRef } from "react"
import { flushSync } from "react-dom"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

// The one save strip of the Settings screen (docs/plans/2026-11-18-admin-holistic-design.md, section 8): nothing saves while typing; the
// first change shows this bar, "3 unsaved changes" with Discard and Save, stuck to the bottom of the screen. Problems (what would stop
// the save) show under the count and turn Save off; the API's own refusal comes back as `message`. After a save the bar says "Saved
// just now" until the next edit. Leaving the page with changes waiting asks first. Presentational: the screen owns the changes, and
// draws no bar at all for a reader who may not change anything.

export interface SaveBarProps {
  /** how many fields changed since the last save */
  count: number
  /** the unsaved edits in words ("Ryan Garner most repairs per day from 4 to 5"), listed under the count; they are not in the log until Save */
  lines?: string[]
  /** what would stop a save, in words; Save is off while there are any */
  problems?: string[]
  pending?: boolean
  /** the last save's outcome: "Saved just now" or the API's refusal */
  message?: string
  /** the message is a refusal, drawn in the destructive colour */
  failed?: boolean
  onSave: () => void
  onDiscard: () => void
  className?: string
}

/** More than this many lines fold into "and N more". */
const MAX_LINES = 5

export function SaveBar({ count, lines = [], problems = [], pending = false, message, failed = false, onSave, onDiscard, className }: SaveBarProps) {
  useEffect(() => {
    if (count === 0) return
    const ask = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener("beforeunload", ask)
    return () => window.removeEventListener("beforeunload", ask)
  }, [count])
  // The fields write their edit when they are left. A press on this bar would leave the field first, the new line would push the buttons up from under
  // the mouse and the press would be lost: so the press keeps the focus where it is, and the click takes the field's edit in and then acts on it.
  const latest = useRef({ onSave, onDiscard, blocked: problems.length > 0 })
  useLayoutEffect(() => {
    latest.current = { onSave, onDiscard, blocked: problems.length > 0 }
  })
  const keepFocus = (e: React.MouseEvent) => e.preventDefault()
  const press = (what: "onSave" | "onDiscard") => {
    const field = document.activeElement
    if (field instanceof HTMLElement && field.matches("input, textarea, select")) flushSync(() => field.blur())
    if (what === "onSave" && latest.current.blocked) return
    latest.current[what]()
  }
  if (count === 0 && !message) return null
  return (
    <div data-slot="save-bar" className={cn("sticky bottom-[4.5rem] z-30 rounded-lg border border-border bg-background px-4 py-3 shadow-md md:bottom-4", className)}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p role="status" className={cn("min-w-0 flex-1 type-admin-body", failed ? "text-destructive" : "text-foreground")}>
          {count > 0 ? <span className="font-medium">{`${count} unsaved ${count === 1 ? "change" : "changes"}`}</span> : null}
          {count > 0 && message ? " " : null}
          {message}
        </p>
        {count > 0 && (
          <div className="flex gap-2">
            <Button variant="outline" onMouseDown={keepFocus} onClick={() => press("onDiscard")} disabled={pending}>
              Discard
            </Button>
            <Button onMouseDown={keepFocus} onClick={() => press("onSave")} disabled={pending || problems.length > 0}>
              Save
            </Button>
          </div>
        )}
      </div>
      {count > 0 && lines.length > 0 && (
        <ul data-slot="save-bar-lines" aria-label="Unsaved changes" className="mt-2 space-y-0.5 type-admin-body text-muted-foreground">
          {lines.slice(0, MAX_LINES).map((l) => (
            <li key={l}>{l}</li>
          ))}
          {lines.length > MAX_LINES && <li>{`and ${lines.length - MAX_LINES} more`}</li>}
        </ul>
      )}
      {problems.length > 0 && (
        <ul className="mt-2 space-y-0.5 type-admin-body text-destructive">
          {problems.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      )}
    </div>
  )
}
