import { CloudOff, TriangleAlert } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

// What waits on the phone (Dec 1 2026, parity matrix O1): the one quiet banner at the top of every screen, drawn only when there is something to say. Offline it is the field's "No signal. N waiting to send." with each waiting write
// named under it ("Mark done, 206 Coal Creek Dr"); online a write the server refused stays here, with the refusal in the server's words, and two 48 pt buttons: Try again and Remove. Nothing is ever dropped without a press.

export interface OutboxLine {
  key: string
  /** "Mark done, 206 Coal Creek Dr" */
  label: string
  /** the server's refusal, when it refused */
  refusal?: string
}

export function OutboxBanner({ online, waiting, refused, onRetry, onRemove, className }: { online: boolean; waiting: readonly OutboxLine[]; refused: readonly OutboxLine[]; onRetry?: (key: string) => void; onRemove?: (key: string) => void; className?: string }) {
  if (online && waiting.length === 0 && refused.length === 0) return null
  return (
    <div data-slot="field-outbox" className={cn("flex flex-col", className)}>
      {!online && (
        <div role="status" className="flex min-h-12 items-start gap-3 bg-warning/14 px-4 py-3 type-admin-meta font-semibold text-warning-ink">
          <CloudOff className="mt-0.5 size-5 shrink-0" aria-hidden />
          <div className="flex min-w-0 flex-col gap-1">
            <span>No signal{waiting.length > 0 ? `. ${waiting.length} waiting to send.` : "."}</span>
            {waiting.length > 0 && (
              <ul className="font-normal">
                {waiting.map((w) => (
                  <li key={w.key}>{w.label}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
      {refused.map((r) => (
        <div key={r.key} role="alert" className="flex flex-col gap-2 border-b border-destructive/30 bg-destructive/5 px-4 py-3">
          <div className="flex items-start gap-3">
            <TriangleAlert className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden />
            <p className="type-admin-body text-foreground">
              <span className="font-semibold">{r.label}</span>
              {r.refusal && <span className="block">{r.refusal}</span>}
            </p>
          </div>
          <div className="flex gap-2">
            <Button type="button" size="field" variant="outline" className="flex-1" onClick={() => onRetry?.(r.key)}>
              Try again
            </Button>
            <Button type="button" size="field" variant="ghost" className="flex-1" onClick={() => onRemove?.(r.key)}>
              Remove
            </Button>
          </div>
        </div>
      ))}
    </div>
  )
}
