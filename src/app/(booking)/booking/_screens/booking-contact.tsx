"use client"

import { textLinkClass } from "@/components/blocks/TextLink"
import { Grid } from "@/components/ui/grid"
import { useId, useState } from "react"
import { ContactPreference, type ContactChannel } from "@/components/blocks/ContactPreference"
import { FormRow } from "@/components/blocks/FormRow"
import { Input } from "@/components/ui/input"
import { emailSuggestion } from "@/lib/email-check"
import { cn } from "@/lib/utils"
import type { CheckoutFields } from "@/app/(checkout)/season-pass/checkout/_screens/checkout-state"
import { contactProblem } from "./booking-form-model"
export { TermsLine } from "@/app/(checkout)/season-pass/checkout/_screens/checkout-consent"

// The contact step: first and last name, email, phone (labels above, one column, a problem written as help under the field once the customer leaves it or presses Continue), then how we
// reach them (text, email or both, asked once here and read everywhere after). Agreement to the terms is pressing Continue, said by one line above the button bar (`TermsLine`, shared
// with the Season Pass checkout), with no checkbox for a one-off visit or a Season Pass (Hannah, Nov 23 and 25 2026, kept Nov 30 2026). Pure props, client component.

const LINK = textLinkClass({ touch: "inline", weight: "medium" })
const FIELD = "h-12 rounded-lg bg-background px-4 type-body shadow-sm"

const FIELDS = [
  { key: "firstName", label: "First name", type: "text", autoComplete: "given-name", inputMode: undefined, half: true },
  { key: "lastName", label: "Last name", type: "text", autoComplete: "family-name", inputMode: undefined, half: true },
  { key: "email", label: "Email", type: "email", autoComplete: "email", inputMode: "email", half: false },
  { key: "phone", label: "Phone", type: "tel", autoComplete: "tel", inputMode: "tel", half: false },
] as const

export interface BookingContactProps {
  fields: CheckoutFields
  set: <K extends keyof CheckoutFields>(field: K, value: CheckoutFields[K]) => void
  channel: ContactChannel
  onChannel: (c: ContactChannel) => void
  attempted: boolean
  /** the first name on file, only once the typed email is the one on file for the address (never before): the form says "Welcome back, Andrea." under the email */
  welcome?: string | null
}

export function BookingContact({ fields, set, channel, onChannel, attempted, welcome = null }: BookingContactProps) {
  const id = useId()
  const [touched, setTouched] = useState<Set<string>>(() => new Set())
  return (
    <div data-slot="booking-contact" className="space-y-8">
      <Grid cols={{ base: 2 }} gapX="snug" gapY="lg" align="stretch">
        {FIELDS.map((field, i) => {
          const problem = contactProblem(field.key, fields[field.key])
          const shown = problem !== null && (attempted || touched.has(field.key))
          const slip = field.key === "email" && !shown ? emailSuggestion(fields.email) : null
          return (
            <div key={field.key} className={cn(!field.half && "col-span-2")}>
              <FormRow label={field.label} error={shown ? (problem ?? undefined) : undefined}>
                <Input
                  name={field.key}
                  type={field.type}
                  autoComplete={field.autoComplete}
                  inputMode={field.inputMode}
                  data-autofocus={i === 0 || undefined}
                  value={fields[field.key]}
                  onChange={(e) => set(field.key, e.target.value)}
                  onBlur={() => setTouched((prev) => new Set(prev).add(field.key))}
                  className={cn(FIELD, shown && "border-destructive")}
                />
              </FormRow>
              {field.key === "email" && welcome && !slip && (
                <p data-slot="welcome-back" className="mt-1 type-meta text-foreground">
                  {`Welcome back, ${welcome}.`}
                </p>
              )}
              {slip && (
                <p data-slot="email-slip" className="mt-1 type-meta text-muted-foreground">
                  Did you mean{" "}
                  <button type="button" onClick={() => set("email", slip)} className={cn(LINK, "inline-flex min-h-(--control-touch) cursor-pointer items-center")}>
                    {slip}
                  </button>
                  ?
                </p>
              )}
            </div>
          )
        })}
      </Grid>
      <ContactPreference value={channel} onChange={onChannel} name={`${id}-preference`} />
    </div>
  )
}
