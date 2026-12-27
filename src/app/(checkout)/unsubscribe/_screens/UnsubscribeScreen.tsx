"use client"

import { useCompany } from "@/components/blocks/company-context"
import { saveFailedLine } from "@/lib/settings/company"
import Image from "next/image"
import { useState, useTransition } from "react"
import { Tick } from "@/components/blocks/Tick"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"

// The page behind the Unsubscribe link of a marketing email: one heading, one button, and a done state. Opening the link changes nothing (a mail scanner may open it); only the button records
// the opt-out. Words: "Tips and offers by email" and "Unsubscribe" are the account Details' own; "You are unsubscribed." is the inventory doc's; the second line is the Details switch's tooltip.

export const UNSUBSCRIBE_TITLE = "Unsubscribe from tips and offers by email"
export const UNSUBSCRIBE_DONE = "You are unsubscribed."
export const STILL_GET = "You'll still get receipts and visit reminders either way."
/** At the seed's company; the screen says `saveFailedLine` with the company's first name and phone (Settings, Company settings). */
export const UNSUBSCRIBE_FAILED = saveFailedLine()

export type UnsubscribeResult = { ok: true } | { ok: false; message: string }

export function UnsubscribeScreen({ onUnsubscribe }: { onUnsubscribe: () => Promise<UnsubscribeResult> | UnsubscribeResult }) {
  const [done, setDone] = useState(false)
  const [failed, setFailed] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const company = useCompany()
  const press = () =>
    start(async () => {
      setFailed(null)
      try {
        const out = await onUnsubscribe()
        if (out.ok) setDone(true)
        else setFailed(out.message)
      } catch {
        setFailed(saveFailedLine(company))
      }
    })
  return (
    <main data-slot="unsubscribe" className="flex min-h-dvh justify-center px-4 py-8 sm:py-12">
      <Card className="h-fit w-full max-w-(--page-form)">
        <CardContent className="space-y-5 p-5 pt-5 sm:p-8 sm:pt-8">
          <Image src="/images/logo-badge.png" alt="Trailhead Lawn & Irrigation" width={57} height={40} className="h-12 w-auto" priority />
          {done ? (
            <>
              <h1 className="type-title text-navy">{UNSUBSCRIBE_DONE}</h1>
              <p role="status" className="type-body flex items-center gap-2 text-positive-deep">
                <Tick className="size-5 text-current" />
                {STILL_GET}
              </p>
            </>
          ) : (
            <>
              <h1 className="type-title text-navy">{UNSUBSCRIBE_TITLE}</h1>
              <p className="type-body text-muted-foreground">{STILL_GET}</p>
              <Button type="button" size="lg" className="w-full" disabled={pending} onClick={press}>
                {pending ? "Saving" : "Unsubscribe"}
              </Button>
              {failed && (
                <p role="alert" className="type-body text-destructive">
                  {failed}
                </p>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </main>
  )
}
