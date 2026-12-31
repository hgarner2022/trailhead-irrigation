"use client"

import { Grid } from "@/components/ui/grid"
import { useState } from "react"
import { MessageSquare, Navigation, Phone } from "lucide-react"
import { Button } from "@/components/ui/button"
import { FieldSheet } from "./FieldSheet"
import { cn } from "@/lib/utils"

// Directions, Call and Text as three of the admin's outline buttons side by side (48 high, the icon beside its word). Never filled, so it is not mistaken for the screen's one primary.
// A number the customer has not given leaves Call and Text out. Text NEVER opens the phone's own Messages app: it opens the in-app thread (`onText`: logged, the office's Send a message).
// Directions and Call: in the real build (`live`) they are the phone's own hand-offs (the default maps app with directions to the address; the dialer). In Storybook they are not wired, so each opens a small stand-in sheet
// (prototype wording, not app UI) and never navigates away; `onDirections` / `onCall` replace the stand-in.

export interface ContactActionsProps {
  /** the real build's maps URL, used as a link only when `live` */
  directionsHref: string
  /** the `tel:` address; its presence means the customer gave a number */
  callHref?: string
  /** Text opens the in-app message thread (logged, the office's Send a message); without it the prototype shows its stand-in */
  onText?: () => void
  onDirections?: () => void
  onCall?: () => void
  /** the real build: Directions and Call are links the phone hands to its Maps app and dialer */
  live?: boolean
  street: string
  firstName: string
  /** the number as written, for the Call stand-in ("Calls (303) 555-0103") */
  phoneText?: string
  className?: string
}

type Note = { title: string; line: string }

export function ContactActions({ directionsHref, callHref, onText, onDirections, onCall, live = false, street, firstName, phoneText, className }: ContactActionsProps) {
  const [note, setNote] = useState<Note | null>(null)
  const phone = phoneText ?? callHref?.replace(/^tel:/, "") ?? ""
  const items = [
    { label: "Directions", name: `Directions to ${street}`, icon: Navigation, act: onDirections ?? (() => setNote({ title: street, line: "Prototype: the real app opens the phone's Maps app with directions to this address. Coming back lands on the same visit." })) },
    ...(callHref ? [{ label: "Call", name: `Call ${firstName}`, icon: Phone, act: onCall ?? (() => setNote({ title: `Calls ${phone}`, line: "Prototype: the real app opens the phone's dialer." })) }] : []),
    ...(callHref || onText ? [{ label: "Text", name: `Text ${firstName}`, icon: MessageSquare, act: onText ?? (() => setNote({ title: `Text ${firstName}`, line: "Prototype: the real app opens the message thread with this customer, in the app." })) }] : []),
  ]
  return (
    <>
      <Grid data-slot="field-contact" cols={{ base: items.length === 3 ? 3 : items.length === 2 ? 2 : 1 }} gap="sm" align="stretch" className={className}>
        {items.map(({ label, name, icon: Icon, act }) =>
          live && label !== "Text" ? (
            <Button key={label} asChild variant="outline" size="lg" className="px-2">
              <a href={label === "Directions" ? directionsHref : callHref} aria-label={name} {...(label === "Directions" ? { target: "_blank", rel: "noreferrer" } : {})}>
                <Icon className="size-4 shrink-0" aria-hidden />
                {label}
              </a>
            </Button>
          ) : (
            <Button key={label} type="button" variant="outline" size="lg" className="px-2" aria-label={name} onClick={act}>
              <Icon className="size-4 shrink-0" aria-hidden />
              {label}
            </Button>
          ),
        )}
      </Grid>
      <FieldSheet open={note !== null} onOpenChange={(o) => !o && setNote(null)} title={note?.title ?? ""} description={note?.line} cancel="Close">
        <p className="type-admin-meta text-muted-foreground">Storybook stand-in</p>
      </FieldSheet>
    </>
  )
}
