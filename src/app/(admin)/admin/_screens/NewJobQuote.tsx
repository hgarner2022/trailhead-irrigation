"use client"

import { useRef } from "react"
import { useRouter } from "next/navigation"
import { useToast } from "@/components/blocks/Toast"
import type { AdminData } from "@/lib/admin/types"
import type { CustomerChoice } from "./CustomerPicker"
import { fullName, newCustomerFrom, propertyIdFor } from "./CustomerPicker"
import { NewQuoteSheet } from "./design/quotes/NewQuoteSheet"
import { pickOf, serviceKeyOf, type ServicePick } from "./design/requests/request-catalogue"
import type { ChosenService } from "./design/requests/RequestDialogs"
import type { NewQuoteInput, VisitActions } from "./visit-actions-types"

// New job's "New quote" in the live admin (the reviewed prototype's walk: New job's New quote closes the sheet and opens the New quote sheet with the customer and the service it already had).
// The customer chosen or typed in New job is carried here in memory, never in the address; the sheet makes one Draft quote through `actions.createQuote` (`customers.create` first for a customer
// typed in, then `quotes.create`, as the Quotes list's New quote does) and Ryan lands on the quote's page. Nothing is sent.

/** What `createQuote` is asked for a customer and a service chosen in a New quote sheet. */
export function quoteInputOf(choice: CustomerChoice, service: Pick<ChosenService, "name">, pick: ServicePick, clients: AdminData["clients"]): NewQuoteInput {
  const key = serviceKeyOf(pick)
  return { ...(choice.isNew ? { newCustomer: newCustomerFrom(choice.person) } : { customerId: choice.chosen, ...propertyIdFor(choice, clients) }), serviceName: service.name, ...(key ? { serviceKey: key } : {}) }
}

/** "Rosa Delgado": who the toast names once the quote is made. */
export function quoteFor(choice: CustomerChoice, data: AdminData): string {
  if (choice.isNew) return `${choice.person.firstName.trim()} ${choice.person.lastName.trim()}`
  const client = data.clients.find((c) => c.id === choice.chosen)
  return client ? fullName(client) : "the customer"
}

export interface NewJobQuoteProps {
  data: AdminData
  /** what New job had: the customer (chosen, or typed in) and the service's name */
  from: { customer: CustomerChoice; serviceName: string }
  createQuote: NonNullable<VisitActions["createQuote"]>
  onClose: () => void
}

export function NewJobQuote({ data, from, createQuote, onClose }: NewJobQuoteProps) {
  const router = useRouter()
  const toast = useToast()
  // once the quote is made Ryan is on his way to its page: the sheet closing must not do anything else
  const made = useRef(false)
  return (
    <NewQuoteSheet
      data={data}
      open
      initial={{ customer: from.customer, pick: pickOf(from.serviceName) }}
      onOpenChange={(open) => !open && !made.current && onClose()}
      onCreate={async ({ choice, service, pick }) => {
        const out = await createQuote(quoteInputOf(choice, service, pick, data.clients))
        if (!out.ok) return { ok: false as const, message: out.message }
        made.current = true
        router.push(`/admin/quotes/${encodeURIComponent(out.data.id)}?new=1`)
        toast(`Quote created for ${quoteFor(choice, data)}`)
        return { ok: true as const }
      }}
    />
  )
}
