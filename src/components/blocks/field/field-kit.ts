// The field tier's shared pieces (docs/DESIGN.md, "Field app"): the one column, the focus ring and the tone of a chip. Only blocks/field and the field screens import it.
export const FIELD_COLUMN = "mx-auto w-full max-w-lg px-4"
export const FIELD_FOCUS = "outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"

export type FieldTone = "quiet" | "info" | "good" | "warn" | "bad"

/** A tint, the ink that reads on it (4.5:1 or better, the StatusPill's own pairs) and a dot, so state is never colour alone. */
export const TONE: Record<FieldTone, string> = {
  quiet: "bg-stone text-foreground",
  info: "bg-navy/10 text-navy",
  good: "bg-positive/10 text-positive-deep",
  warn: "bg-warning/14 text-warning-ink",
  bad: "bg-destructive/10 text-destructive",
}

/** What the screens hand a block about one stop: only the words and the yard, no model types. */
export interface StopCardData {
  id: string
  street: string
  town: string
  customer: string
  firstName: string
  service: string
  /** "10 am to 12 pm" or "Any time" */
  window: string
  phone?: string
  gateCode?: string
  accessNote?: string
  mustBeHome?: boolean
  directionsHref: string
  callHref?: string
  textHref?: string
}

/** The field's filled button: navy, white on it is 11:1 (the brand orange is 5:1 and stays on the web). Added to a `Button` beside its size. */
export const FIELD_PRIMARY = "bg-navy text-white hover:bg-navy-light"
