"use client"

import { type ReactNode } from "react"
import { type CheckoutFields } from "@/lib/pass/checkout-state"

// The body of each checkout step: the one input under the question, and the
// helper line under that. The shell (CheckoutFlow) owns the question, the
// progress line, the buttons and the keys; these only read and set fields.
// `data-autofocus` marks the element the shell focuses when the step opens.
// The address step lives in checkout-address.tsx, the add-on step in checkout-inspection.tsx and the timing step in checkout-timing.tsx.

export interface StepProps {
  state: CheckoutFields
  set: <K extends keyof CheckoutFields>(field: K, value: CheckoutFields[K]) => void
}

export function Helper({ children }: { children: ReactNode }) {
  return <p className="mt-6 type-body text-muted-foreground">{children}</p>
}

