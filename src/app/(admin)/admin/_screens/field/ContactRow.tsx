import type { ReactNode } from "react"
import { MessageSquare, Navigation, Phone, Truck as OnTheWayIcon } from "lucide-react"
import { telHref } from "@/components/blocks/CustomerCard"
import { cn } from "@/lib/utils"
import { directionsUrl, smsHref, type FieldStop } from "./field-model"

// The contact actions of a stop as ONE row (docs/audit/2026-11-30/field-app.md, rule 8, as Jobber puts them at the top of a visit): Directions,
// Call and Text, each a 64px tile with its icon over its word, and On my way as the fourth tile on the visit screen. A number the customer has
// not given leaves Call and Text out rather than greyed. Directions is a plain link to the phone's maps app (the Schedule peek's link); Call and
// Text are `tel:` and `sms:`. On my way is a button the screen confirms once (`onMyWay`); after it has gone it reads as done and does nothing.

const TILE = "flex h-16 min-w-0 flex-1 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-border bg-background font-medium text-navy outline-hidden hover:bg-stone focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"

function Tile({ href, onClick, icon, label, words, disabled, small }: { href?: string; onClick?: () => void; icon: ReactNode; label: string; words: string; disabled?: boolean; small: boolean }) {
  const text = <span className={small ? "text-sm" : "text-base"}>{words}</span>
  if (href)
    return (
      <a href={href} className={TILE} aria-label={label} {...(href.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})}>
        {icon}
        {text}
      </a>
    )
  return (
    <button type="button" className={cn(TILE, disabled && "cursor-default border-transparent bg-navy text-white hover:bg-navy")} aria-label={label} aria-disabled={disabled || undefined} onClick={disabled ? undefined : onClick}>
      {icon}
      {text}
    </button>
  )
}

export interface ContactRowProps {
  stop: Pick<FieldStop, "street" | "town" | "phone" | "firstName">
  /** the fourth tile, on the visit screen; left out on My day, where On my way is the card's primary */
  onMyWay?: () => void
  /** On my way has gone for this visit: the tile reads as done */
  onMyWaySent?: boolean
  className?: string
}

export function ContactRow({ stop, onMyWay, onMyWaySent, className }: ContactRowProps) {
  // four tiles fit 375 with 16px between them only with their word at 14px; three keep 16px words
  const four = Boolean(onMyWay)
  const icon = "size-6"
  return (
    <div data-slot="field-contact-row" className={cn("flex gap-4", className)}>
      <Tile href={directionsUrl(stop)} icon={<Navigation className={icon} aria-hidden />} label={`Directions to ${stop.street}`} words="Directions" small={four} />
      {stop.phone && <Tile href={telHref(stop.phone)} icon={<Phone className={icon} aria-hidden />} label={`Call ${stop.firstName}`} words="Call" small={four} />}
      {stop.phone && <Tile href={smsHref(stop.phone)} icon={<MessageSquare className={icon} aria-hidden />} label={`Text ${stop.firstName}`} words="Text" small={four} />}
      {onMyWay && <Tile onClick={onMyWay} icon={<OnTheWayIcon className={icon} aria-hidden />} label={onMyWaySent ? "On my way, sent" : "On my way"} words="On my way" disabled={onMyWaySent} small />}
    </div>
  )
}
