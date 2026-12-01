import { Clock } from "lucide-react"
import { cn } from "@/lib/utils"
import { ContactActions } from "./ContactActions"
import { FieldChip } from "./FieldChip"
import { GateCodeCallout } from "./GateCodeCallout"
import type { StopCardData } from "./field-kit"

// "Where next?" (docs/DESIGN.md, "Field app"): one card, no button of its own (the action is the sticky bar). The window and its state on the first line, the street in the stop size, the customer and the service in
// body, the way in (GateCodeCallout) and the quiet Directions, Call, Text. A window that has passed says so in gold and in words.

export type NextState = "next" | "sent" | "working"

export interface NextStopCardProps {
  stop: StopCardData
  state?: NextState
  pastWindow?: boolean
  onOpen?: () => void
  className?: string
}

const STATE: Record<NextState, string | null> = { next: null, sent: "On my way sent", working: "Active" }

export function NextStopCard({ stop, state = "next", pastWindow = false, onOpen, className }: NextStopCardProps) {
  const note = [stop.mustBeHome ? "Must be home." : "", stop.accessNote ?? ""].filter(Boolean).join(" ")
  return (
    <section aria-labelledby="field-next" data-slot="field-next-stop" className={cn("flex flex-col gap-4 rounded-lg border border-border bg-card p-4", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="field-next" className="type-field-caption text-foreground">
          {state === "working" ? "Working now" : "Next visit"}
        </h2>
        {STATE[state] && <FieldChip tone="info">{STATE[state]}</FieldChip>}
      </div>
      <button type="button" onClick={onOpen} className="-m-1 flex cursor-pointer flex-col gap-1 rounded-lg p-1 text-left outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
        <span className={cn("flex items-center gap-2 type-field-label", pastWindow ? "text-warning-ink" : "text-navy")}>
          <Clock className="size-5" aria-hidden />
          {stop.window}
          {pastWindow && <span className="type-field-meta font-semibold">Past its window</span>}
        </span>
        <span className="type-field-stop text-navy [overflow-wrap:anywhere]">{stop.street}</span>
        <span className="type-field-body text-foreground">
          {stop.customer} · {stop.service}
        </span>
      </button>
      <GateCodeCallout code={stop.gateCode} note={note} />
      <ContactActions directionsHref={stop.directionsHref} callHref={stop.callHref} textHref={stop.textHref} street={stop.street} firstName={stop.firstName} />
    </section>
  )
}
