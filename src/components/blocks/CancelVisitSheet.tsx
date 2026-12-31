"use client"

import { textRyanBody, textRyanHref } from "@/lib/portal/words"
import { useCompany } from "./company-context"
import { textName } from "@/lib/settings/company"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { DIALOG_TITLE } from "./dialog-styles"
import { cn } from "@/lib/utils"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { ADD_IT_BACK, CANCEL_CHANGED_MIND, CANCELED_DONE } from "@/lib/portal/words"
import type { SheetResult } from "./RescheduleSheet"

// Cancel visit: one confirm step that states the consequence before the tap (docs/plans/2026-11-18-customer-portal-v2-design.md, section 4), an optional line
// for Ryan only, one red button and "Keep my visit" as the way back. After it: "Canceled. We sent you a note. Changed your mind? Text Ryan to add it back." `onCancel` is the
// server action (`visits.cancelSelf`); `{ ok: false, message }` keeps the sheet open with the handler's own words. Until our own booking is live the done step
// says "Text Ryan to add it back" (architecture section 8, question 1), with Text Ryan opening the customer's messages; once it is, it says Book a visit.

export interface CancelVisitSheetProps {
  /** "Spring turn-on" */
  service: string
  /** "Wednesday, April 28", or "No day yet" */
  dayWords: string
  /** what is and is not charged, from `cancelConsequence` */
  consequence: string
  /** the `sms:` link for "Text Ryan to add it back"; or give `textAbout` and the link is built here with the number customers text and the company's first name */
  textHref?: string
  /** who, where and what the text names (`textRyanBody`), for a screen with no company in hand */
  textAbout?: Parameters<typeof textRyanBody>[0]
  onCancel?: (reason: string) => SheetResult | Promise<SheetResult>
  className?: string
}

const FAILED = "We couldn't cancel that."

export function CancelVisitSheet({ service, dayWords, consequence, textHref: given, textAbout, onCancel, className }: CancelVisitSheetProps) {
  const company = useCompany()
  const textHref = given ?? (textAbout ? textRyanHref(textRyanBody(textAbout, company), company) : company.phoneSms)
  const [reason, setReason] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const router = useRouter()

  const confirm = async () => {
    setError(null)
    setBusy(true)
    try {
      const result = await onCancel?.(reason.trim())
      if (result && result.ok === false) return setError(result.message ?? FAILED)
      setDone(true)
    } catch {
      setError(FAILED)
    } finally {
      setBusy(false)
    }
  }

  return (
    // Once it said Canceled, closing it refreshes the page so the visit reads Canceled behind it.
    <Dialog onOpenChange={(open) => { if (!open && done) router.refresh() }}>
      {/* the touch height reaches over the lines around the link and adds no gap */}
      <DialogTrigger asChild>
        <Button variant="link" className={cn("-my-2 h-auto px-0 py-2 text-destructive", className)}>
          Cancel visit
        </Button>
      </DialogTrigger>
      <DialogContent data-slot="cancel-visit-sheet" data-done={done}>
        {done ? (
          <>
            <DialogHeader>
              <DialogTitle className={DIALOG_TITLE}>{CANCELED_DONE}</DialogTitle>
              <DialogDescription className="type-ui-body">
                {`${CANCEL_CHANGED_MIND} `}
                <a href={textHref} className="font-semibold text-primary-deep underline underline-offset-2">
                  {textName(company)}
                </a>
                {` ${ADD_IT_BACK}`}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline">Done</Button>
              </DialogClose>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className={DIALOG_TITLE}>{`Cancel your ${service.toLowerCase()}?`}</DialogTitle>
              <DialogDescription className="type-ui-body">{dayWords}</DialogDescription>
            </DialogHeader>
            <p className="type-ui-body text-foreground">{consequence}</p>
            <label className="block space-y-1 type-body text-foreground">
              <span>Tell Ryan why</span>
              <Textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} rows={2} aria-describedby="cancel-why-hint" />
            </label>
            <p id="cancel-why-hint" className="-mt-2 type-meta text-muted-foreground">Optional.</p>
            {error && (
              <p role="alert" className="type-ui-small text-destructive">
                {error === FAILED ? `${error} Try again, or text ${company.contactName}.` : error}
              </p>
            )}
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline">Keep my visit</Button>
              </DialogClose>
              <Button onClick={confirm} disabled={busy} variant="destructive">
                Cancel visit
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
