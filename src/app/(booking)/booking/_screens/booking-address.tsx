"use client"

import { useId } from "react"
import { useCompany } from "@/components/blocks/company-context"
import { KnownAddress } from "@/components/blocks/KnownAddress"
import { OnFileMark } from "@/components/blocks/OnFileMark"
import { optionClass, optionDetailClass } from "@/components/blocks/option-styles"
import { AddressStep, type AddressStepProps } from "@/app/(checkout)/season-pass/checkout/_screens/checkout-address"
import type { PropertyOnFile } from "@/lib/booking/account-on-file"
import { ADDRESS_ON_FILE_WORDS } from "@/lib/booking/known-address"
import { cn } from "@/lib/utils"

// The Address step. For any visitor it is the address box, with the On file line under an address we know and Ryan's number under one we do not serve. A signed-in customer first sees the properties their
// account holds as choices (native radios in the form's one option style, AccessChoice's pattern), the first already chosen, and "Use a different address", which opens the same box under the choices.
// Which one is chosen is read from the place itself, so Back and the review's Change come back to it. Pure props, client component.

export interface BookingAddressProps extends AddressStepProps {
  /** the signed-in customer's properties; empty for any other visitor */
  properties: readonly PropertyOnFile[]
  /** "Use a different address": the box opens empty */
  onOther: () => void
  /** the address in the box is a property we hold */
  known: boolean
  /** the address is outside the service area */
  outside: boolean
}

const ROW = "flex min-h-18 items-center justify-between gap-3 px-4 py-3 text-left"

export function BookingAddress({ properties, onOther, known, outside, ...step }: BookingAddressProps) {
  const id = useId()
  const company = useCompany()
  const { state, onPick } = step
  const chosen = properties.find((p) => p.place.id === state.place?.id) ?? null
  const box = (
    <>
      <AddressStep {...step} />
      {known && <KnownAddress />}
      {outside && (
        <p data-slot="address-help" className="mt-4 type-body text-muted-foreground">
          {`Not sure? Call ${company.contactName} at `}
          <a href={company.phoneTel} className="inline-flex min-h-(--control-touch) items-center font-semibold text-primary-deep underline underline-offset-2">
            {company.phoneDisplay}
          </a>
          .
        </p>
      )}
    </>
  )
  if (properties.length === 0) return box
  return (
    <>
      <fieldset data-slot="address-choice" className="min-w-0">
        <legend className="sr-only">Address</legend>
        <div className="grid gap-3">
          {properties.map((p) => {
            const on = p === chosen
            return (
              <label key={p.place.id} className="relative block">
                <input type="radio" name={`${id}-address`} value={p.place.id} checked={on} onChange={() => onPick(p.place)} className="peer sr-only" />
                <span className={cn(optionClass({ selected: on, focus: "peer" }), ROW)}>
                  <span className="min-w-0">
                    <span className="block type-option">{p.place.line1}</span>
                    <span className={cn("mt-1 block type-meta", optionDetailClass(on))}>{p.town}</span>
                  </span>
                  <OnFileMark className="shrink-0" />
                </span>
              </label>
            )
          })}
          <label className="relative block">
            <input type="radio" name={`${id}-address`} value="other" checked={chosen === null} onChange={onOther} className="peer sr-only" />
            <span className={cn(optionClass({ selected: chosen === null, focus: "peer" }), ROW)}>
              <span className="type-option">{ADDRESS_ON_FILE_WORDS.other}</span>
            </span>
          </label>
        </div>
      </fieldset>
      {chosen === null && <div className="mt-6">{box}</div>}
    </>
  )
}
