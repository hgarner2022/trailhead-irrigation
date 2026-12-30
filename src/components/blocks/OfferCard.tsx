import { ArrowRight, Tag } from "lucide-react"
import { cn } from "@/lib/utils"
import { ServiceIcon, type ServiceIconName } from "@/components/ui/ServiceIcon"

// One service a customer can book, on an account Home with nothing coming up (docs/DESIGN.md, Patterns, "Home when nothing is booked"). THE WHOLE CARD IS THE LINK, to the
// service's own page: the drawn icon in its tile (the booking form's ServiceCard tile, drawn once and never again), the service's name, one line of what the visit includes (at most three lines, clamped)
// and its price rule, all read from the catalogue by the screen, and a plain arrow at the right that says it goes somewhere. White and raised on a soft shadow; under a pointer
// it lifts and its edge darkens, and the arrow moves a little; nothing moves under prefers-reduced-motion. No button inside it: the page's one filled Book a visit sits under the
// list. Type by role only. Pure props, server-safe.

export interface OfferCardProps {
  /** "Spring turn-on" */
  name: string
  /** one sentence of what the visit includes, the catalogue's own */
  line: string
  /** "$145 up to 8 zones, then $10 a zone" */
  price: string
  /** the service's page */
  href: string
  icon: ServiceIconName
  /** its place in the list: staggers the icon's first drawing */
  index?: number
  className?: string
}

export function OfferCard({ name, line, price, href, icon, index = 0, className }: OfferCardProps) {
  return (
    <a
      href={href}
      data-slot="offer-card"
      className={cn(
        "group flex h-full items-start gap-4 rounded-lg border border-border bg-background p-4 shadow-sm",
        "hover:border-navy/40 hover:shadow-md motion-safe:transition motion-safe:duration-150 motion-safe:hover:-translate-y-0.5 motion-safe:active:translate-y-0",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        className,
      )}
    >
      <span className="flex size-14 shrink-0 items-center justify-center rounded-lg bg-stone">
        <ServiceIcon name={icon} delay={index * 40} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="type-option text-balance text-navy">{name}</span>
        {line && <span className="type-body line-clamp-3 text-foreground">{line}</span>}
        {price && (
          <span className="type-label mt-1 inline-flex items-center gap-2 tabular-nums text-navy">
            <Tag aria-hidden className="size-4 shrink-0 text-muted-foreground" />
            {price}
          </span>
        )}
      </span>
      <ArrowRight aria-hidden className="mt-1 size-5 shrink-0 text-navy/60 motion-safe:transition-transform motion-safe:duration-150 motion-safe:group-hover:translate-x-1" />
    </a>
  )
}
