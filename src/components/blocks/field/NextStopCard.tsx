import type { ReactNode } from "react"
import { Clock } from "lucide-react"
import { cn } from "@/lib/utils"
import { StatusPill } from "@/components/blocks/StatusPill"
import { ContactActions } from "./ContactActions"
import type { StopCardData } from "./field-kit"

// "Where next?" (docs/DESIGN.md, "Field app"): the one card the field adds to the admin's Today, in the admin's card recipe (white, hairline border, 8 px radius, 16 padding). The window and its state first, the street in the page-title
// role, the customer and the service, Directions, Call and Text. It has no button of its own: the action is the pinned bar. A window that has passed says so in gold and in words.

export type NextState = "next" | "sent" | "working"

export interface NextStopCardProps {
  stop: StopCardData
  state?: NextState
  pastWindow?: boolean
  onOpen?: () => void
  /** Text opens the in-app thread */
  onText?: () => void
  /** the small heading: the Schedule says "Next visit", Home says the group the visit is in */
  heading?: string
  /** the visit's price, "$115": an admin sees it; a tech's card is given none */
  price?: string
  /** whose visit it is, when more than one person is on the list */
  person?: string
  /** the card's own button (On my way on Home), inside the card */
  action?: ReactNode
  className?: string
}

export function NextStopCard({ stop, state = "next", pastWindow = false, onOpen, onText, heading = "Next visit", person, price, action, className }: NextStopCardProps) {
  return (
    <section aria-labelledby="field-next" data-slot="field-next-stop" className={cn("flex flex-col gap-3 rounded-lg border border-border bg-card p-4", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="field-next" className="type-admin-meta text-muted-foreground">
          {heading}
        </h2>
        {state !== "next" ? (
          <StatusPill status="job-active" label="Active" />
        ) : (
          <span className={cn("flex items-center gap-1.5 type-admin-label", pastWindow ? "text-warning-ink" : "text-navy")}>
            <Clock className="size-4" aria-hidden />
            {stop.window}
            {price && <span className="font-normal text-muted-foreground">{price}</span>}
            {pastWindow && <span className="font-semibold">Late</span>}
          </span>
        )}
      </div>
      <button type="button" onClick={onOpen} className="-m-1 flex cursor-pointer flex-col gap-1 rounded-lg p-1 text-left outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
        {state !== "next" && (
          <span className="flex items-center gap-1.5 type-admin-label text-navy">
            <Clock className="size-4" aria-hidden />
            {stop.window}
          </span>
        )}
        <span className="type-admin-title text-navy [overflow-wrap:anywhere]">{stop.street}</span>
        <span className="type-admin-body text-foreground">
          {stop.customer} · {stop.service} · {stop.town}
        </span>
        {person && <span data-slot="next-person" className="type-admin-meta font-medium text-navy">{person}</span>}
      </button>
      <ContactActions directionsHref={stop.directionsHref} callHref={stop.callHref} onText={onText} street={stop.street} firstName={stop.firstName} />
      {action}
    </section>
  )
}
