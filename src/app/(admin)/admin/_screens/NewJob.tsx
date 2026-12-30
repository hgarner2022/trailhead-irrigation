"use client"

import { useMemo, useState } from "react"
import { SelectField } from "@/components/blocks/SelectField"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { SERVICE_LIST } from "@/lib/services"
import type { AdminData, ServiceItem, Town } from "@/lib/admin/types"
import type { BestTimes } from "@/components/blocks/best-times"
import { CustomerPicker, LABEL, emptyChoice, type CustomerChoice, propertyOfChoice } from "./CustomerPicker"
import { NewJobPass, type NewPassInitial } from "./NewJobPass"
import { NewJobService, servicePriceLine } from "./NewJobService"
import { ChoiceRows } from "@/components/blocks/field"
import { serviceCost } from "@/lib/services"
import { money } from "@/lib/admin/format"
import { bandFor, defaultZones, serviceGroupId, serviceGroups, zoneCountOf } from "./new-job-model"
import type { VisitActions } from "./visit-actions-types"
import { useOpenRecord } from "./RecordHost"
import { NewJobQuote } from "./NewJobQuote"

// New job: one sheet for everything the office sells by phone or at the door. The customer, then "What are we doing?": the
// Season Pass first, then the active services, each with what the visit includes and its price from the rule under the
// select; the service is one entry however many zone bands the catalogue has (new-job-model.ts), and the zones box picks the band.
// A pass goes through `sellPass` (zones, days, how they pay); anything else through `createVisit` with the service's
// key. The customer block is shared (CustomerPicker.tsx). The services come from the screen's data (`data.services`, the
// active ones from `services.list`); the catalog's fixtures carry none and read the site's own list.

export { findCustomers } from "./CustomerPicker"

/** 48-point hit areas for the field app: padding on the admin's own controls, never bigger type. */
const FIELD_HIT = "[&_input:not([type=checkbox]):not([type=radio])]:min-h-(--control-lg) [&_select]:min-h-(--control-lg) [&_button]:min-h-(--control-lg) [&_summary]:min-h-(--control-lg) [&_label:has(input)]:min-h-(--control-lg)"

export const SEASON_PASS = "season-pass"
/** How long the new job's panel waits for the screen's data to hold the job before it opens anyway. */
const PASS_LINE = "The spring turn-on and the fall blowout at standard per-zone rates, invoiced after each visit. The July inspection is an add-on."

export interface NewJobInitial {
  /** "season-pass" or a service key */
  choice?: string
  customer?: CustomerChoice
  pass?: NewPassInitial
}

export interface NewJobProps {
  data: AdminData
  /** ISO datetime; the day starts here and decides which pass visits are on sale */
  today: string
  open: boolean
  onOpenChange: (open: boolean) => void
  /** the customer already chosen, when it opens from a customer */
  customerId?: string
  /** list a customer's properties when they have several (`CustomerPicker`). PROTOTYPE: no live screen passes it */
  chooseProperty?: boolean
  actions?: VisitActions
  /** what the sheet opens with; the catalog's filled-in stories */
  initial?: NewJobInitial
  /** after Add job: the screen opens the record it shows; without it the new job's panel opens in place of the sheet */
  onCreated?: (made: { visitId: string; jobId: string }) => void
  /** offers "New quote" (Hannah, Nov 22 2026: a quote is its own record and a job is made when it is approved); left out, it is on when `actions.createQuote` is there (the live admin) */
  quotes?: boolean
  /** New quote: the sheet closes and the host opens its New quote sheet with the customer and the service chosen here; left out with `actions.createQuote`, the sheet opens its own New quote sheet
   * (the customer, chosen or typed in, carried in memory) and goes to the quote's page once it is made */
  onNewQuote?: (o: { customer: CustomerChoice; serviceName: string }) => void
  /** opened from a day on the Schedule (yyyy-mm-dd): the sheet says "Tuesday, Nov 24" at the top and the day is set */
  day?: string
  /** the best times for the chosen customer's town and the service's minutes, listed under the day; the live admin does not pass it yet (the walkthrough does) */
  bestTimes?: (town: Town, minutes: number, kind?: string) => BestTimes | null
  /** the field app (Dec 1 2026): the same sheet at phone size with 48-point controls, Who starting as the signed-in person and "Open job" in the confirmation */
  field?: { personId?: string; onOpenJob?: (jobId: string) => void }
}

/** "Tuesday, Nov 24" from "2026-11-24". */
export const sheetDay = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric", timeZone: "UTC" })

/** The active services the sheet offers: the screen's own, else the site's catalogue. */
const offered = (data: AdminData): readonly ServiceItem[] => (data.services ?? (SERVICE_LIST as readonly ServiceItem[])).filter((s) => s.active !== false)

export function NewJob({ data, today, open, onOpenChange, customerId, actions, initial = {}, onCreated, day, quotes, onNewQuote, bestTimes, field, chooseProperty }: NewJobProps) {
  const host = useOpenRecord()
  const [choice, setChoice] = useState<CustomerChoice>(initial.customer ?? emptyChoice(customerId))
  const startWith = initial.choice === SEASON_PASS ? SEASON_PASS : initial.choice ? serviceGroupId(initial.choice) : ""
  const [what, setWhat] = useState(startWith)
  const [zones, setZones] = useState<string | null>(null)
  const groups = useMemo(() => serviceGroups(offered(data)), [data])
  const group = groups.find((g) => g.id === what)
  // The zones box picks the band; the sheet keeps the exact band row so `createVisit` gets its key.
  const service = group ? bandFor(group, zoneCountOf(zones ?? String(propertyOfChoice(choice, data.clients)?.zones ?? ""), group)) : undefined
  const isPass = what === SEASON_PASS
  // the live admin: New quote opens the reviewed New quote sheet here, with what this sheet had (never through the address: a typed customer is personal data)
  const ownQuote = !onNewQuote && actions?.createQuote ? actions.createQuote : undefined
  const quotesOn = quotes ?? Boolean(ownQuote)
  const [quoteFrom, setQuoteFrom] = useState<{ customer: CustomerChoice; serviceName: string } | null>(null)
  // Closing the sheet, by Close, Escape or Add job, forgets the chosen service as the customer is forgotten: the next New job starts blank.
  const change = (next: boolean) => {
    if (!next) {
      setWhat(startWith)
      setZones(null)
    }
    onOpenChange(next)
  }
  const done = () => change(false)

  // The new job is a page of its own: Add job goes straight there (the page reads the job fresh, so there is nothing to wait for).
  const openWhenKnown = (jobId: string) => host?.open("job", jobId)

  return (
    <>
    <Sheet open={open && !quoteFrom} onOpenChange={change}>
      <SheetContent side="right" className={cn("w-full gap-0 sm:max-w-md", field && FIELD_HIT)} data-slot="new-job" data-density={field ? "field" : undefined}>
        <SheetHeader className="border-b border-border">
          <SheetTitle className="type-admin-title text-navy">New job</SheetTitle>
          {day && (
            <p data-slot="new-job-day" className="type-ui-small font-medium text-foreground">
              {sheetDay(day)}
            </p>
          )}
          <SheetDescription>Work taken by phone or at the door. It needs a customer and what we are doing.</SheetDescription>
        </SheetHeader>
        <div className={cn("flex flex-1 flex-col gap-5 overflow-y-auto p-4", field && "pb-0")}>
          <CustomerPicker data={data} customerId={customerId} value={choice} onChange={(next) => (chooseProperty && next.propertyId !== choice.propertyId && setZones(null), setChoice(next))} chooseProperty={chooseProperty} emailRequired={isPass} idPrefix="nj" />

          <div>
            {field ? (
              // the phone: the services are rows with their prices (docs/plans/2026-12-02-field-heuristic-review.md problem 24), the Season Pass first
              <>
              <p className={LABEL}>What are we doing?</p>
              <ChoiceRows
                legend="What are we doing?"
                value={what}
                onChange={(v) => (setWhat(v), setZones(null))}
                options={[{ value: SEASON_PASS, label: "Season Pass" }, ...groups.map((g) => ({ value: g.id, label: g.name, detail: g.bands[0]!.price === undefined ? "Quote" : money(serviceCost(bandFor(g, defaultZones(g)), defaultZones(g)) ?? 0) }))]}
              />
              </>
            ) : (
              <>
            <label htmlFor="nj-what" className={LABEL}>
              What are we doing?
            </label>
            <SelectField id="nj-what" value={what} onChange={(e) => {
                setWhat(e.target.value)
                setZones(null)
              }}>
              <option value="" disabled>
                Choose one
              </option>
              <option value={SEASON_PASS}>Season Pass</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </SelectField>
              </>
            )}
            {isPass && (
              <p data-slot="job-about" className="mt-2 type-ui-small text-muted-foreground">
                {PASS_LINE}
              </p>
            )}
            {service && (
              <div data-slot="job-about" className="mt-2 type-ui-small text-muted-foreground">
                {service.description && !field && <p>{service.description}</p>}
                <p className="mt-1 font-medium text-foreground">{servicePriceLine(service)}</p>
              </div>
            )}
          </div>

          {isPass && <NewJobPass data={data} today={today} choice={choice} actions={actions} initial={initial.pass} onDone={done} field={Boolean(field)} />}
          {group && service && (
            <NewJobService
              key={group.id}
              group={group}
              zones={zones}
              onZones={setZones}
              data={data}
              today={today}
              choice={choice}
              service={service}
              actions={actions}
              initialDay={day}
              quotes={quotesOn}
              field={Boolean(field)}
              defaultPersonId={field?.personId}
              onOpenJob={field?.onOpenJob}
              bestTimes={bestTimes}
              onNewQuote={() => {
                const from = { customer: choice, serviceName: service.name }
                // the live admin keeps this sheet mounted (hidden) while the New quote sheet is up, so a host that unmounts a closed sheet does not lose the customer
                if (ownQuote) return setQuoteFrom(from)
                done()
                onNewQuote?.(from)
              }}
              onDone={(made) => {
                done()
                if (onCreated) onCreated({ visitId: made.id, jobId: made.jobId })
                else openWhenKnown(made.jobId)
              }}
            />
          )}
        </div>
      </SheetContent>
    </Sheet>
    {ownQuote && quoteFrom && <NewJobQuote data={data} from={quoteFrom} createQuote={ownQuote} onClose={() => (setQuoteFrom(null), done())} />}
    </>
  )
}

/** The header's and the customer panel's button: opens the sheet. */
export function NewJobButton({ data, today, actions, customerId, onCreated, day, label = "New job", variant = "default" }: Omit<NewJobProps, "open" | "onOpenChange" | "initial"> & { label?: string; variant?: "default" | "outline" }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button type="button" variant={variant} onClick={() => setOpen(true)}>
        {label}
      </Button>
      <NewJob data={data} today={today} open={open} onOpenChange={setOpen} customerId={customerId} actions={actions} onCreated={onCreated} day={day} />
    </>
  )
}
