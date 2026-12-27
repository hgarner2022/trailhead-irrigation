import type { ReactNode } from "react"
import { CloudOff, TriangleAlert, type LucideIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

// The field's own empty, error and offline states (docs/DESIGN.md, "Field app"): one icon, one title in the stop size, at most one line, one 56 px action. The offline banner is the one quiet line at the top of a
// screen: "No signal" and what waits on the phone; a payment by tap is never queued, so the screens grey it out and say so there, not here.

export function FieldEmpty({ icon: Icon, title, line, action, className }: { icon: LucideIcon; title: string; line?: string; action?: ReactNode; className?: string }) {
  return (
    <div data-slot="field-empty" className={cn("flex flex-col items-center gap-3 rounded-lg border border-border bg-card px-6 py-10 text-center", className)}>
      <Icon className="size-10 text-navy" aria-hidden />
      <p className="type-admin-card text-navy">{title}</p>
      {line && <p className="type-admin-body text-foreground">{line}</p>}
      {action}
    </div>
  )
}

export function FieldError({ title, line, onRetry, retryLabel = "Try again", className }: { title: string; line?: string; onRetry?: () => void; retryLabel?: string; className?: string }) {
  return (
    <div role="alert" data-slot="field-error" className={cn("flex flex-col items-center gap-3 rounded-lg border border-destructive/40 bg-card px-6 py-10 text-center", className)}>
      <TriangleAlert className="size-10 text-destructive" aria-hidden />
      <p className="type-admin-card text-navy">{title}</p>
      {line && <p className="type-admin-body text-foreground">{line}</p>}
      {onRetry && (
        <Button size="lg" variant="outline" onClick={onRetry}>
          {retryLabel}
        </Button>
      )}
    </div>
  )
}

export function OfflineBanner({ waiting = 0, className }: { waiting?: number; className?: string }) {
  return (
    <div role="status" data-slot="field-offline" className={cn("flex min-h-(--control-lg) items-center gap-3 bg-warning/14 px-4 py-2 type-admin-meta font-semibold text-warning-ink", className)}>
      <CloudOff className="size-5 shrink-0" aria-hidden />
      <span>No signal{waiting > 0 ? `. ${waiting} waiting to send.` : "."}</span>
    </div>
  )
}

export function FieldLoading({ label = "Loading" }: { label?: string }) {
  return (
    <div role="status" aria-busy aria-label={label} data-slot="field-loading" className="flex flex-col gap-3">
      {[0, 1, 2].map((i) => (
        <div key={i} className="min-h-(--control-lg) animate-pulse rounded-lg border border-border bg-stone" />
      ))}
    </div>
  )
}

/** The day's progress as one row under the date: a thin bar, navy on stone, and "1 of 5 complete" at its right, on the title's left edge. */
export function DayBar({ done, total, className }: { done: number; total: number; className?: string }) {
  if (total === 0) return null
  return (
    <div data-slot="field-day-bar" className={cn("mt-3 flex items-center gap-3", className)}>
      <div aria-hidden className="h-1.5 flex-1 overflow-hidden rounded-full bg-stone">
        <div className="h-full rounded-full bg-navy" style={{ width: `${(done / total) * 100}%` }} />
      </div>
      <p className="shrink-0 type-admin-meta text-muted-foreground tabular-nums">
        {done} of {total} done
      </p>
    </div>
  )
}
