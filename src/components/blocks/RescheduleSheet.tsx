"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { DIALOG_TITLE } from "./dialog-styles"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { DAY_FAILED, longDay } from "@/lib/portal/words"
import { DayCalendar } from "./DayCalendar"
import { TextRyan } from "./TextRyan"
import { useCompany } from "./company-context"
import { textName } from "@/lib/settings/company"
import { clock12, dayAtTime, startDay, type DayTimeOffer, type DayTimePick } from "@/lib/booking/day-time"
import { timeLaterLine, type ContactChannel } from "@/lib/portal/channel-words"

// Reschedule (or Pick a day; the button and the sheet's title read alike, "Pick another day and time" when it picks a time): the open days on the one calendar (`DayCalendar`), the soonest preselected and marked, the visit's own day marked "Your day", one button that names the day,
// and "None of these? Text Ryan" (docs/plans/2026-11-18-customer-portal-v2-design.md, section 4; "the calendar is everywhere", Nov 23 2026). It never offers a typed day; the server accepts only a day it
// offered. The sheet scrolls inside: the title and the button stay in view on a phone. The answer
// stays in the sheet: "Moved to Thursday, April 30. We sent you the new day." `onPick` is the server action; `{ ok: false, message }` keeps the sheet
// open with the handler's own words. With no day open it says so and offers Text Ryan.

/** What a server action answers: `ok: false` keeps the sheet open with the message. */
export type SheetResult = { ok: boolean; message?: string } | void

export interface RescheduleSheetProps {
  /** "Spring turn-on" */
  service: string
  /** "480 Briggs St" */
  address: string
  /** the day the visit has now; absent for a visit with no day yet ("Pick a day") */
  currentDay?: string | null
  /** the days `visits.areaDays` offers, in time order */
  days: string[]
  /** the `sms:` link for "None of these? Text Ryan" */
  textHref: string
  onPick?: (day: string) => SheetResult | Promise<SheetResult>
  /** with slots: the open days with their start times, and the action that takes the day and the start. The sheet then asks for a day and a time, as booking does. */
  offers?: readonly DayTimeOffer[]
  onPickTime?: (pick: { day: string; start: string }) => SheetResult | Promise<SheetResult>
  /** called when a time is tapped, so the server holds it while the sheet is open; its answer is not shown (the pick itself checks the time is still open) */
  onHold?: (pick: { day: string; start: string }) => unknown
  /** the start the visit has now, "10:30", so the heading can say what is being moved */
  currentStart?: string | null
  /** the trigger as an outline, for a screen whose one filled button is something else (Home with an invoice to pay) */
  quiet?: boolean
  /** how the day messages reach the customer, so "We'll text you the time the day before." names it; unknown says "send" */
  channel?: ContactChannel | null
  className?: string
}

export function RescheduleSheet({ service, address, currentDay, days, textHref, onPick, offers, onPickTime, onHold, currentStart, className, quiet = false, channel }: RescheduleSheetProps) {
  const company = useCompany()
  const timed = offers !== undefined
  // a day-only sheet offers its days as open days with no times to choose among
  const calendar = useMemo<readonly DayTimeOffer[]>(() => offers ?? days.map((day) => ({ day, times: [] })), [offers, days])
  const [slot, setSlot] = useState<DayTimePick>({ day: timed ? startDay(calendar) : ([...days].sort()[0] ?? null), start: null })
  const chosen = slot.day
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)
  // read once: after the move `currentDay` is set, but a visit that had no day is "booked", not "moved"
  const [moving] = useState(Boolean(currentDay))
  const router = useRouter()
  // a refused time is gone from the offers the page reloads (below), so a pick that is no longer offered is cleared and the customer taps another
  useEffect(() => {
    if (!timed || !slot.start) return
    if (calendar.find((o) => o.day === slot.day)?.times.some((x) => x.start === slot.start)) return
    setSlot({ day: calendar.some((o) => o.day === slot.day && o.times.length > 0) ? slot.day : startDay(calendar), start: null })
  }, [calendar, timed, slot])
  const choose = (next: DayTimePick) => {
    setSlot(next)
    if (timed && next.day && next.start && (next.day !== slot.day || next.start !== slot.start)) void Promise.resolve(onHold?.({ day: next.day, start: next.start })).catch(() => {})
  }
  const title = `${moving ? "Pick another day" : "Pick a day"}${timed ? " and time" : ""}`

  // true only on the visit's own day, and only while its start is among that day's open times
  const ownTimeOffered = Boolean(timed && currentStart && currentDay && chosen === currentDay && calendar.find((o) => o.day === currentDay)?.times.some((x) => x.start === currentStart))

  const submit = async () => {
    if (timed ? !(slot.day && slot.start) : !chosen) return
    setError(null)
    setBusy(true)
    try {
      const result = timed ? await onPickTime?.({ day: slot.day!, start: slot.start! }) : await onPick?.(chosen!)
      if (result && result.ok === false) {
        // a time taken a moment ago: reload the page's offers so the sheet shows what is open now
        if (timed) router.refresh()
        return setError(result.message ?? DAY_FAILED)
      }
      setDone(timed ? dayAtTime(slot.day!, slot.start!) : longDay(chosen!))
    } catch {
      setError(DAY_FAILED)
    } finally {
      setBusy(false)
    }
  }

  return (
    // Once it said Moved, closing it refreshes the page so the new day shows behind it.
    <Dialog onOpenChange={(open) => { if (!open && done) router.refresh() }}>
      <DialogTrigger asChild>
        <Button className={className} variant={quiet ? "outline" : "default"}>{title}</Button>
      </DialogTrigger>
      <DialogContent data-slot="reschedule-sheet" data-done={done !== null} className="flex max-h-[92svh] flex-col gap-0 overflow-hidden p-0">
        {done ? (
          <div className="grid gap-4 p-6">
            <DialogHeader>
              <DialogTitle className={DIALOG_TITLE}>{moving ? `Moved to ${done}.` : `You're booked for ${done}.`}</DialogTitle>
              <DialogDescription className="text-base">{timed ? "We sent you the new time." : moving ? "We sent you the new day." : `We sent you the day. ${timeLaterLine(channel)}`}</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <DialogClose asChild>
                <Button size="touch" variant="outline">Done</Button>
              </DialogClose>
            </DialogFooter>
          </div>
        ) : (
          <>
            <DialogHeader className="px-4 pt-6 pb-4 pr-12 sm:px-6">
              <DialogTitle className={DIALOG_TITLE}>{title}</DialogTitle>
              <DialogDescription className="text-base">{`${service}, ${address}`}</DialogDescription>
            </DialogHeader>
            {calendar.length === 0 || (timed && !calendar.some((o) => o.times.length > 0)) ? (
              <div className="space-y-3 px-4 pb-6 sm:px-6">
                <p data-slot="no-open-days" className="text-base text-foreground">
                  {`No open days left. ${textName(company)}.`}
                </p>
                <TextRyan textHref={textHref} why={false} />
              </div>
            ) : (
              <>
                <div data-slot="sheet-body" className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 pb-4 sm:px-6">
                  <DayCalendar
                    offers={calendar}
                    value={slot}
                    onChange={choose}
                    legend="Open days"
                    headingLevel={2}
                    density="sheet"
                    timed={timed}
                    markBest={timed}
                    current={currentDay ?? null}
                    timesHint={ownTimeOffered && currentStart ? `Your own time, ${clock12(currentStart)}, is offered again.` : undefined}
                  />
                  <p className="text-base text-muted-foreground">
                    {"None of these? "}
                    <a href={textHref} className="-my-3 inline-block py-3 font-semibold text-primary-deep underline underline-offset-2">
                      {textName(company)}
                    </a>
                  </p>
                  {error && (
                    <p role="alert" className="text-sm text-destructive">
                      {error === DAY_FAILED ? `${error} Try again, or text ${company.contactName}.` : error}
                    </p>
                  )}
                </div>
                <DialogFooter className="gap-2 border-t border-border px-4 py-4 sm:flex-wrap sm:px-6">
                  <DialogClose asChild>
                    <Button size="touch" variant="outline">{moving && currentDay ? `Keep ${longDay(currentDay)}` : "Not now"}</Button>
                  </DialogClose>
                  <Button size="touch" onClick={submit} disabled={busy || (timed ? !slot.start : !chosen)}>
                    {timed ? (slot.day && slot.start ? `${moving ? "Move it to" : "Book"} ${dayAtTime(slot.day, slot.start)}` : "Tap a time") : chosen ? (moving ? `Move it to ${longDayShort(chosen)}` : `Book ${longDayShort(chosen)}`) : "Pick a day"}
                  </Button>
                </DialogFooter>
              </>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

/** "Thursday, Apr 30" for the button: the weekday in full, then the short date. */
const longDayShort = (day: string) => longDay(day).replace(/^(\w+), (\w+) (\d+)$/, (_m, w: string, month: string, d: string) => `${w}, ${month.slice(0, 3)} ${d}`)
