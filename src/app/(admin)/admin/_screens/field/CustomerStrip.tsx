"use client"

import { useLayoutEffect, useState, type RefObject } from "react"
import { createPortal } from "react-dom"
import { ContactActions } from "@/components/blocks/field"
import { customerPage } from "../design/walkthrough/data"

// A customer's page on a phone starts with who and how to reach them (problem 14 of the Dec 2 2026 review): Call, Text and Directions come right UNDER the page's title and state, above its facts. The office page is not changed:
// the strip is portalled into a holder placed after the page's own header. Text opens the customer's one thread. A customer with no number leaves Call and Text out.
export function CustomerStrip({ customerId, within, onText }: { customerId: string; within: RefObject<HTMLElement | null>; onText?: () => void }) {
  const [holder, setHolder] = useState<HTMLElement | null>(null)
  useLayoutEffect(() => {
    const h1 = within.current?.querySelector("h1")
    const header = (h1?.closest("header") ?? h1?.parentElement?.parentElement) as HTMLElement | null | undefined
    if (!header) return
    const el = document.createElement("div")
    el.dataset.slot = "field-customer-strip"
    el.className = "pt-3 md:hidden"
    header.after(el)
    setHolder(el)
    return () => el.remove()
  }, [within, customerId])
  const page = customerPage(customerId)
  if (!page || !holder) return null
  const phone = page.contact.phone
  return createPortal(<ContactActions firstName={page.firstName} street={page.address[0]} directionsHref={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(page.address.join(", "))}`} {...(phone.text ? { callHref: phone.href } : {})} {...(phone.text && onText ? { onText } : {})} />, holder)
}
