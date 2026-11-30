import { Clock, KeyRound } from "lucide-react"
import { Button } from "@/components/ui/button"
import { StatusPill } from "@/components/blocks/StatusPill"
import { cn } from "@/lib/utils"
import { ContactRow } from "./ContactRow"
import { accessLine, type RouteStop } from "./field-model"

// "Where next?": the one card at the top of My day (docs/audit/2026-11-30/field-app.md, sketch 1). The route number and "Next visit", the street
// large (it is a button that opens the visit), the customer and the service, the window or Any time, and a window that has ended says "Past its
// window" in gold beside it. The access line (gate code, must be home, the access note) sits right above Directions, where it is needed. Then
// Directions, Call and Text as one row of big tiles, and the card's one primary: On my way. Once On my way has gone the card reads Active and its
// primary is Open visit ("I'm here").

export interface NextStopCardProps {
  stop: RouteStop
  pastWindow: boolean
  onMyWaySent: boolean
  onOpen: () => void
  onMyWay: () => void
}

export function NextStopCard({ stop, pastWindow, onMyWaySent, onOpen, onMyWay }: NextStopCardProps) {
  const access = accessLine(stop.yard)
  return (
    <section aria-labelledby="field-next" data-slot="field-next-stop" className="flex flex-col gap-4 rounded-lg border border-border bg-card p-4 shadow-sm">
      <div className="flex items-center gap-3">
        <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-full bg-navy text-base font-semibold text-white tabular-nums">
          {stop.route}
        </span>
        <h2 id="field-next" className="type-caption text-muted-foreground">
          Next visit
        </h2>
        {onMyWaySent && <StatusPill status="job-active" size="lg" className="ml-auto" />}
      </div>
      <div>
        <button type="button" onClick={onOpen} className="-mx-1 block cursor-pointer rounded-lg px-1 text-left outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
          <span className="type-title block text-navy [overflow-wrap:anywhere]">{stop.street}</span>
          <span className="mt-1 block text-lg text-foreground">
            {stop.customer} · {stop.service}
          </span>
        </button>
        <p className={cn("mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-lg font-semibold", pastWindow ? "text-warning-ink" : "text-navy")}>
          <span className="flex items-center gap-2">
            <Clock className="size-5" aria-hidden />
            {stop.window}
          </span>
          {pastWindow && <span className="rounded-full border border-warning/40 bg-warning/14 px-3 py-0.5 text-base">Past its window</span>}
        </p>
      </div>
      {access && (
        <p data-slot="field-access-line" className="flex items-start gap-2 rounded-lg bg-stone px-3 py-2 text-base text-foreground">
          <KeyRound className="mt-0.5 size-5 shrink-0 text-navy" aria-hidden />
          <span>{access}</span>
        </p>
      )}
      <ContactRow stop={stop} />
      {onMyWaySent ? (
        <Button size="field-primary" className="w-full" onClick={onOpen}>
          Open visit
        </Button>
      ) : (
        <Button size="field-primary" className="w-full" onClick={onMyWay}>
          On my way
        </Button>
      )}
    </section>
  )
}
