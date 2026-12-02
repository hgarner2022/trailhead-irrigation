import { MessageSquare, Navigation, Phone } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

// Directions, Call and Text as three of the admin's outline buttons side by side (48 high, the icon beside its word): plain links in the phone's own apps. Never filled, so it is not mistaken for the screen's one primary.
// A number the customer has not given leaves Call and Text out.

export interface ContactActionsProps {
  directionsHref: string
  callHref?: string
  textHref?: string
  /** Text opens the office's Send a message dialog (logged, previewed) instead of the phone's own messages app */
  onText?: () => void
  street: string
  firstName: string
  className?: string
}

export function ContactActions({ directionsHref, callHref, textHref, onText, street, firstName, className }: ContactActionsProps) {
  const items = [
    { href: directionsHref, label: "Directions", name: `Directions to ${street}`, icon: Navigation, blank: true },
    ...(callHref ? [{ href: callHref, label: "Call", name: `Call ${firstName}`, icon: Phone, blank: false }] : []),
    ...(textHref || onText ? [{ href: textHref, label: "Text", name: `Text ${firstName}`, icon: MessageSquare, blank: false }] : []),
  ]
  return (
    <div data-slot="field-contact" className={cn("grid gap-2", items.length === 3 ? "grid-cols-3" : items.length === 2 ? "grid-cols-2" : "grid-cols-1", className)}>
      {items.map(({ href, label, name, icon: Icon, blank }) =>
        label === "Text" && onText ? (
          <Button key={label} type="button" variant="outline" size="field" className="px-2" aria-label={name} onClick={onText}>
            <Icon className="size-4" aria-hidden />
            {label}
          </Button>
        ) : (
          <Button key={label} asChild variant="outline" size="field" className="px-2">
            <a href={href} aria-label={name} {...(blank ? { target: "_blank", rel: "noreferrer" } : {})}>
              <Icon className="size-4" aria-hidden />
              {label}
            </a>
          </Button>
        ),
      )}
    </div>
  )
}
