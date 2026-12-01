import { MessageSquare, Navigation, Phone } from "lucide-react"
import { cn } from "@/lib/utils"
import { FIELD_FOCUS } from "./field-kit"

// Directions, Call and Text as a quiet row of three (the research, section 3: Jobber puts them as icons at the top of a visit; Housecall Pro opens the map from On my way). Plain links in the phone's own apps, 56 px,
// an icon over its word at 16. No fill: the row is never mistaken for the screen's one primary. A number the customer has not given leaves Call and Text out.

export interface ContactActionsProps {
  directionsHref: string
  callHref?: string
  textHref?: string
  street: string
  firstName: string
  className?: string
}

const LINK = cn("flex min-h-14 flex-1 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-border bg-background type-field-meta font-semibold text-navy hover:bg-stone", FIELD_FOCUS)

export function ContactActions({ directionsHref, callHref, textHref, street, firstName, className }: ContactActionsProps) {
  return (
    <div data-slot="field-contact" className={cn("flex gap-3", className)}>
      <a href={directionsHref} target="_blank" rel="noreferrer" aria-label={`Directions to ${street}`} className={LINK}>
        <Navigation className="size-6" aria-hidden />
        Directions
      </a>
      {callHref && (
        <a href={callHref} aria-label={`Call ${firstName}`} className={LINK}>
          <Phone className="size-6" aria-hidden />
          Call
        </a>
      )}
      {textHref && (
        <a href={textHref} aria-label={`Text ${firstName}`} className={LINK}>
          <MessageSquare className="size-6" aria-hidden />
          Text
        </a>
      )}
    </div>
  )
}
