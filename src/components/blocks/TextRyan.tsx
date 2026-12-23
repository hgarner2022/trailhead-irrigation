"use client"

import { MessageSquareText, Phone } from "lucide-react"
import { Button } from "@/components/ui/button"
import { callName, textName } from "@/lib/settings/company"
import { TEXT_RYAN_WHY, textRyanHref } from "@/lib/portal/words"
import { useCompany } from "./company-context"
import { cn } from "@/lib/utils"

// The way to a person when a visit is inside 24 hours, or when none of the offered days fits (docs/plans/2026-11-18-customer-portal-v2-design.md, section 4): Text Ryan
// opens the customer's own messages with the visit named in it (no ids; the text lands in the two-way thread by phone number), Call Ryan dials, and one line says why
// a change this close goes through him. Both are 44px targets (size="touch"). Text Ryan goes to the
// number Trailhead texts from (`Company.textPhone`), Call Ryan to the company's phone; both and the first name come from `useCompany`.

export interface TextRyanProps {
  /** the `sms:` link with the prefilled body; or give `message` and the link is built here with the number customers text */
  textHref?: string
  /** the words after "Hi Ryan, " in the text the button opens ("my invoice link did not open."), for a screen that has no company in hand */
  message?: string
  /** show the line that says why; left off where the screen already said it */
  why?: boolean
  /** both buttons outline, for a screen whose one filled button is something else (the error screen's Try again) */
  quiet?: boolean
  className?: string
}

export function TextRyan({ textHref, message, why = true, quiet = false, className }: TextRyanProps) {
  const company = useCompany()
  const href = textHref ?? textRyanHref(`Hi ${company.contactName}, ${message ?? ""}`.trim(), company)
  return (
    <div data-slot="text-ryan" className={cn("space-y-3", className)}>
      <div className="flex flex-wrap gap-3">
        <Button asChild size="touch" variant={quiet ? "outline" : "default"}>
          <a href={href}>
            <MessageSquareText aria-hidden className="size-4" />
            {textName(company)}
          </a>
        </Button>
        <Button asChild size="touch" variant="outline">
          <a href={company.phoneTel}>
            <Phone aria-hidden className="size-4" />
            {callName(company)}
          </a>
        </Button>
      </div>
      {why && <p className="type-body text-muted-foreground">{TEXT_RYAN_WHY}</p>}
    </div>
  )
}

/** "Text Ryan" with the company's first name, for a link a server component draws itself. */
export function TextName() {
  return <>{textName(useCompany())}</>
}

/** The company's contact first name ("Ryan", Settings, Company settings), for a sentence a server component writes. */
export function ContactName() {
  return <>{useCompany().contactName}</>
}
