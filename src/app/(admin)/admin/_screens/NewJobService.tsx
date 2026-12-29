"use client"

import { Grid } from "@/components/ui/grid"
import { dayOf } from "@/lib/admin/calendar"
import { SelectField } from "@/components/blocks/SelectField"
import { TIME_ZONE } from "@/lib/admin/format"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { channelOf, sentLine, type ContactChannel } from "@/lib/portal/channel-words"
import { useUndoToast } from "@/components/blocks/Toast"
import { DayField } from "@/components/blocks/DayField"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import type { AdminData, ServiceItem, Town } from "@/lib/admin/types"
import type { BestTimes } from "@/components/blocks/best-times"
import { routePeople } from "@/lib/admin/people"
import { priceRuleWords, serviceCost } from "@/lib/services"
import { LABEL, choiceReady, newCustomerFrom, propertyIdFor, propertyOfChoice, type CustomerChoice } from "./CustomerPicker"
import type { NewVisitInput, VisitActions } from "./visit-actions-types"
import { FORM_STATUS, useRunner } from "./use-runner"
import { JobTimes, useJobTimes } from "./NewJobTimes"
import { asksZones, defaultZones, zoneCountOf, type ServiceGroup } from "./new-job-model"

// The service half of New job: the day up front, on the one calendar (it may stay empty: the job waits on the Schedule's Unscheduled list and
// nothing is sent; a chosen day offers its start times, "Any time" first), then the minutes (the service's own), who, the price (the service's rule, editable) and the
// notes under "More details". Adding it makes the job and its first visit; with a day and a customer who can be texted,
// the date goes out. The service is one entry; `service` is the band the zones box lands on, and its key is what is sent.

/** What the service costs, from its rule (`priceRuleWords`): "$145", "$145 an hour", "$95 up to 6 zones, then $10 a zone", "Free", or "Quote on site". */
export function servicePriceLine(s: Pick<ServiceItem, "price" | "includedZones" | "extraZonePrice" | "priceUnit">): string {
  if (s.price === undefined) return "Quote on site"
  if (s.price === 0) return "Free"
  return priceRuleWords(s)!
}

/** "Booked Tue, Dec 8. Texted Amy." with a day; "Booked, no day yet." without one (nothing is sent). */
export function bookedLine(day: string, firstName?: string, channel: ContactChannel | null = "text"): string {
  if (!day) return "Booked, no day yet. Nothing was sent."
  const d = new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" })
  return `Booked ${d}.${firstName && channel ? ` ${sentLine(channel, firstName)}` : ""}`
}

interface Props {
  data: AdminData
  today: string
  choice: CustomerChoice
  /** the service as one entry, with its bands */
  group: ServiceGroup
  /** the band the zones land on */
  service: ServiceItem
  /** what is typed in the zones box (null until touched), kept by the sheet so the price line under the picker follows it */
  zones: string | null
  onZones: (zones: string) => void
  actions?: VisitActions
  /** the day the sheet was opened from, on the Schedule */
  initialDay?: string
  /** offers "New quote" (Hannah, Nov 22 2026: a quote is its own record, a job is made when it is approved) */
  quotes?: boolean
  /** New quote: the host opens the New quote sheet with this customer and this service */
  onNewQuote?: () => void
  onDone: (made: { id: string; jobId: string }) => void
  /** the person the job is given to until the form says otherwise (the field app: the signed-in tech) */
  defaultPersonId?: string
  /** the field app: 48-point buttons and "Open job" in the confirmation */
  field?: boolean
  /** "Open job" in the confirmation; without it the confirmation has Undo alone */
  onOpenJob?: (jobId: string) => void
  /** the ranked best times for this customer's town and the service's minutes, listed under the day (no title: its sort control and its rows); picking a row fills the Day, the time and Who. Absent, nothing is listed */
  bestTimes?: (town: Town, minutes: number, kind?: string) => BestTimes | null
}

export function NewJobService({ data, today, choice, group, service, zones, onZones, actions, initialDay, quotes, onNewQuote, onDone, bestTimes, defaultPersonId = "", field, onOpenJob }: Props) {
  const toast = useUndoToast()
  const todayDay = dayOf(today, TIME_ZONE)
  // No day until one is chosen: a job taken by phone can be given its day later, and a day filled in by default booked today by accident.
  const [day, setDay] = useState(initialDay ?? "")
  const [time, setTime] = useState("")
  const [minutes, setMinutes] = useState<string | null>(null)
  const [personId, setPersonId] = useState(defaultPersonId)
  const [price, setPrice] = useState<string | null>(null)
  const [notes, setNotes] = useState("")
  const { pending, error, run } = useRunner()
  // A service with bands or a per-zone rule asks for the zones: they pick the band and the prefilled price follows them; the zones go no further than this box.
  const banded = asksZones(group)
  // the phone starts the zones from the customer's property when it has a count (the office's box starts from the service's default, as it always did)
  const property = propertyOfChoice(choice, data.clients)
  const propertyZones = field ? property?.zones : undefined
  const shownZones = zones ?? String(propertyZones ?? defaultZones(group))
  const zoneCount = zoneCountOf(shownZones, group)
  const ruled = banded ? serviceCost(service, zoneCount) : service.price
  const shownPrice = price ?? (ruled !== undefined ? String(ruled) : "")
  const shownMinutes = minutes ?? String(service.slotMinutes)
  const people = routePeople(data.settings.people)
  const ready = choiceReady(choice, data.clients)
  // the pinned primary names the customer ("Book and text Andrea")
  const first = (choice.isNew ? choice.person.firstName.trim() : data.clients.find((c) => c.id === choice.chosen)?.firstName) ?? ""
  // The catalogue decides (Hannah, Nov 20 2026): a service with no price is quoted first, so "New quote" is the only button (no job exists until the quote is approved, Nov 22 2026);
  // a priced service leads with Add job and offers New quote beside it.
  const quoteFirst = Boolean(quotes) && service.price === undefined
  // the phone shows the recommended day as one card with "Other days" behind a press (heuristic review, problem 24); the office keeps the calendar open
  const [otherDays, setOtherDays] = useState(false)
  const client = choice.isNew ? undefined : data.clients.find((c) => c.id === choice.chosen)
  const t = useJobTimes({
    actions, bestTimes, ready: ready && !quoteFirst, propertyId: property?.id, town: choice.isNew ? choice.person.town : (property?.town ?? client?.town),
    serviceKey: service.key, kind: service.kind, slotMinutes: service.slotMinutes, zones: banded ? zoneCount : undefined, minutes, shownMinutes, day, time, personId, firstPersonId: people[0]?.id,
    set: (p) => (setDay(p.day), setTime(p.time), p.personId !== undefined && setPersonId(p.personId)),
  })
  const live = t.live

  // A place that breaks a rule is refused until the office says so (`visits.create` answers a 409 with the problems, and nothing is made): a ticked "Book it anyway" says it at once, and otherwise the
  // server's words are shown and the next press for the same place books it, as Move does. Another customer, day, time, person or length asks again.
  const place = [choice.isNew ? choice.person.town : choice.chosen, property?.id, service.key, day, time, personId, shownMinutes].join("|")
  const [warned, setWarned] = useState<string | null>(null)

  const submit = () => {
    const accessLine = choice.isNew && choice.person.access.trim() ? `Access: ${choice.person.access.trim()}` : ""
    const text = [notes.trim(), accessLine].filter(Boolean).join("\n")
    const input: NewVisitInput = {
      ...(choice.isNew ? { newCustomer: newCustomerFrom(choice.person) } : { customerId: choice.chosen, ...propertyIdFor(choice, data.clients) }),
      serviceKey: service.key,
      ...(day ? { scheduledOn: day } : {}),
      ...(day && time ? { startTime: time } : {}),
      durationMinutes: Number(shownMinutes),
      ...(personId ? { personId } : {}),
      ...(shownPrice ? { price: Number(shownPrice) } : {}),
      ...(text ? { notes: text } : {}),
      ...(warned === place || t.forced ? { confirm: true } : {}),
    }
    if (!actions) return console.info("new job", input)
    run(
      async () => {
        const out = await actions.createVisit(input)
        const asks = !out.ok && "conflicts" in out && Boolean(out.conflicts?.length)
        setWarned(asks ? place : null)
        return asks ? { ok: false, message: `${out.message} Book it anyway?` } : out
      },
      (made) => {
        onDone(made)
        const who = choice.isNew ? choice.person.firstName.trim() : data.clients.find((c) => c.id === choice.chosen)?.firstName
        toast(bookedLine(day, who, channelOf(choice.isNew ? choice.person : (data.clients.find((c) => c.id === choice.chosen) ?? {}))), () => actions.cancel(made.id), onOpenJob ? [{ label: "Open job", onClick: () => onOpenJob(made.jobId) }] : undefined)
      },
    )
  }

  return (
    <>
      {field && day && !otherDays ? (
        <div data-slot="recommended-day" className="flex flex-col gap-2">
          <p className={LABEL}>Day</p>
          <p className="rounded-lg border border-navy bg-navy/[0.07] px-4 py-3 type-admin-label text-navy">{dayWords(day, time)}</p>
          <Button type="button" variant="outline" size="lg" className="w-full text-navy" onClick={() => setOtherDays(true)}>
            Other days
          </Button>
        </div>
      ) : (
        <DayField label="Day" hint="Optional." value={day} start={time} onChange={(d, at) => t.unpick(d, live ? "" : at)} from={todayDay} timed={!live} clearable />
      )}

      <JobTimes t={t} day={day} time={time} ready={ready} quoteFirst={quoteFirst} show={!field || otherDays || !day} />

      {banded && (
        <div>
          <label htmlFor="nj-zones" className={LABEL}>
            Zones
          </label>
          <Input id="nj-zones" type="number" min={1} max={16} inputMode="numeric" value={shownZones} onChange={(e) => onZones(e.target.value)} className="min-h-(--control-touch)" />
        </div>
      )}

      <details className="rounded-lg border border-border p-3">
        <summary className="min-h-(--control-touch) cursor-pointer py-2 type-ui-small font-medium">More details</summary>
        <Grid cols={{ base: 2 }} gap="snug" align="stretch" className="mt-2">
          <div>
            <label htmlFor="nj-minutes" className={LABEL}>
              Minutes
            </label>
            <Input id="nj-minutes" inputMode="numeric" value={shownMinutes} onChange={(e) => setMinutes(e.target.value.replace(/\D/g, ""))} className="min-h-(--control-touch)" />
          </div>
          <div>
            <label htmlFor="nj-person" className={LABEL}>
              Who
            </label>
            <SelectField id="nj-person" value={personId} onChange={(e) => setPersonId(e.target.value)}>
              <option value="">First on the schedule</option>
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </SelectField>
          </div>
          <div>
            <label htmlFor="nj-price" className={LABEL}>
              Price
            </label>
            <Input id="nj-price" inputMode="numeric" value={shownPrice} placeholder="$0" onChange={(e) => setPrice(e.target.value.replace(/\D/g, ""))} className="min-h-(--control-touch)" />
          </div>
          <div className="col-span-2">
            <label htmlFor="nj-notes" className={LABEL}>
              Notes
            </label>
            <Textarea id="nj-notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} />
          </div>
        </Grid>
      </details>

      <div>
        {!field && (
          <div data-slot="new-job-actions" className="flex flex-wrap gap-2">
            {!quoteFirst && (
              <Button type="button" disabled={pending || !ready || t.needsTick} onClick={() => submit()}>
                Add job
              </Button>
            )}
            {quotes && (
              <Button type="button" variant={quoteFirst ? "default" : "outline"} disabled={pending || !ready} onClick={() => onNewQuote?.()}>
                New quote
              </Button>
            )}
          </div>
        )}
        <p role="alert" className={`${FORM_STATUS} ${field ? "" : "mt-2 "}text-destructive`}>
          {warned && warned !== place ? null : error}
        </p>
        <p className={`${field ? "" : "mt-2 "}type-ui-small text-muted-foreground`}>
          {quoteFirst
            ? "Needs a price before it can be scheduled. The job is made when the quote is approved."
            : day
              ? "With a day, the customer is told the date by text, or by email with no mobile number."
              : "No day yet, nothing is sent. The job waits on the Schedule's Unscheduled list."}
        </p>
      </div>
      {field && <div data-slot="new-job-actions" className="sticky bottom-0 -mx-4 flex flex-col gap-2 border-t border-border bg-background px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
        {!quoteFirst && (
          <Button type="button" size={field ? "lg" : undefined} className={field ? "min-h-(--control-lg) w-full" : ""} disabled={pending || !ready || t.needsTick} onClick={() => submit()}>
            {field && first ? (day ? `Book and text ${first}` : `Book ${first}, no day yet`) : "Add job"}
          </Button>
        )}
        {quotes && (
          <Button type="button" size={field ? "lg" : undefined} variant={quoteFirst ? "default" : "outline"} className={field ? "min-h-(--control-lg) w-full" : ""} disabled={pending || !ready} onClick={() => onNewQuote?.()}>
            New quote
          </Button>
        )}
      </div>}
    </>
  )
}

const timeWords = (t: string) => {
  const [h, m] = t.split(":").map(Number)
  return `${(h! % 12) || 12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h! < 12 ? "am" : "pm"}`
}
/** "Fri, Nov 13, 9 am": the recommended day as the phone says it. */
const dayWords = (day: string, time: string) => `${new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" })}${time ? `, ${timeWords(time)}` : ", any time"}`
