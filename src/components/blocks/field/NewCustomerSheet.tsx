"use client"

import { FormRow } from "@/components/blocks/FormRow"
import { Input } from "@/components/ui/input"

// New customer from the "+" (the research, 2.1: a new customer is a name, a mobile and the street; the type-ahead and the ZIP rule are the Places provider's). Three fields, 56 px, the right keyboard for each.

export interface NewCustomerValue {
  name: string
  mobile: string
  street: string
}

export function NewCustomerSheet({ value, onChange }: { value: NewCustomerValue; onChange: (next: NewCustomerValue) => void }) {
  const set = (k: keyof NewCustomerValue) => (e: React.ChangeEvent<HTMLInputElement>) => onChange({ ...value, [k]: e.target.value })
  return (
    <div data-slot="field-new-customer" className="flex flex-col gap-4">
      <FormRow label="Name">
        <Input value={value.name} onChange={set("name")} autoComplete="name" className="h-12 type-admin-body md:type-admin-body" />
      </FormRow>
      <FormRow label="Mobile">
        <Input value={value.mobile} onChange={set("mobile")} inputMode="tel" autoComplete="tel" className="h-12 type-admin-body md:type-admin-body" />
      </FormRow>
      <FormRow label="Street">
        <Input value={value.street} onChange={set("street")} autoComplete="street-address" className="h-12 type-admin-body md:type-admin-body" />
      </FormRow>
    </div>
  )
}
