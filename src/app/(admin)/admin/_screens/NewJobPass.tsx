"use client"

import { Grid } from "@/components/ui/grid"
import { seasonTiming, type SeasonTiming } from "@/lib/settings/season-windows"
import { SelectField } from "@/components/blocks/SelectField"
import { dayOf } from "@/lib/admin/calendar"
import { TIME_ZONE } from "@/lib/admin/format"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { DayField } from "@/components/blocks/DayField"
import { useToast } from "@/components/blocks/Toast"
import { MAX_ZONES, MIN_ZONES, SEASON_PASS_VISITS, passVisitsFrom, visitPrice, visitsOnSale, type SeasonPassVisit } from "@/lib/season-pass"
import type { AdminData } from "@/lib/admin/types"
import { LABEL, choiceReady, newCustomerFrom, propertyIdFor, propertyOfChoice, type CustomerChoice } from "./CustomerPicker"
import type { NewPassInput, VisitActions } from "./visit-actions-types"
import { FORM_STATUS, useRunner } from "./use-runner"

// The pass half of New job (docs/plans/2026-11-16-office-sells-a-pass.md): zones and the July add-on with the prices under
// them, a day per visit (blank is Unscheduled), how the money comes, the terms box, Sell pass. The pass is active when the
// call returns; the sheet closes and the toast says the pass number. The customer block above it is the sheet's.

const NAMES: Record<SeasonPassVisit["key"], string> = { "turn-on": "Spring turn-on", inspection: "Mid-season inspection", blowout: "Fall blowout" }
const ZONE_CHOICES = Array.from({ length: MAX_ZONES - MIN_ZONES + 1 }, (_, i) => MIN_ZONES + i)
export type PaysBy = NewPassInput["paysBy"]
const PAYS_BY: { value: PaysBy; label: string }[] = [
  { value: "card-link", label: "Card on file, we email a link to add it" },
  { value: "at-visit", label: "At each visit, check, Venmo or cash" },
]

/** "Visa ending 4242 is on file and is charged after each visit": what Pays by says for a customer who already has a card (no choice to make). */
export function cardOnFileLine(card: { brand?: string; last4: string }): string {
  const brand = card.brand ? card.brand.charAt(0).toUpperCase() + card.brand.slice(1) : "Card"
  return `${brand} ending ${card.last4} is on file and is charged after each visit`
}

/** "Spring turn-on $145 · Fall blowout $95 · invoiced after each visit", with the July inspection between them when it is ticked. */
export function priceLine(zones: number, inspection: boolean, today: string, visits: readonly SeasonPassVisit[] = SEASON_PASS_VISITS, timing?: SeasonTiming): string {
  return [...visitsOnSale(inspection, today, visits, timing).map((v) => `${NAMES[v.key]} $${visitPrice(v, zones)}`), "invoiced after each visit"].join(" · ")
}

export interface NewPassInitial {
  zones?: number
  inspection?: boolean
  days?: NewPassInput["days"]
  paysBy?: PaysBy
  termsAccepted?: boolean
}

interface Props {
  data: AdminData
  today: string
  choice: CustomerChoice
  actions?: VisitActions
  initial?: NewPassInitial
  onDone: () => void
  field?: boolean
}

export function NewJobPass({ data, today, choice, actions, initial = {}, onDone, field }: Props) {
  // A sale has no Undo (cancelling a pass is its own dialog), so its result is the plain toast: bottom centre, gone after four seconds (docs/DESIGN.md "Toast").
  const toast = useToast()
  const todayDay = dayOf(today, TIME_ZONE)
  // The zones start at what the chosen customer's property says it has; whatever the office picks wins over that.
  const [picked, setZones] = useState<number | undefined>(initial.zones)
  const propertyZones = propertyOfChoice(choice, data.clients)?.zones
  const zones = picked ?? (propertyZones ? Math.min(MAX_ZONES, Math.max(MIN_ZONES, propertyZones)) : 8)
  const [inspection, setInspection] = useState(initial.inspection ?? false)
  const [days, setDays] = useState<NewPassInput["days"]>(initial.days ?? {})
  // A customer who already has a card is charged on it after each visit: no way of paying to choose, and the sale refuses "at each visit".
  const card = choice.isNew ? undefined : data.clients.find((c) => c.id === choice.chosen)?.card
  const [chosenPaysBy, setPaysBy] = useState<PaysBy>(initial.paysBy ?? "card-link")
  const paysBy: PaysBy = card ? "card-link" : chosenPaysBy
  const [terms, setTerms] = useState(initial.termsAccepted ?? false)
  const { pending, error, run } = useRunner()
  // Priced from the service rows Settings edits, the ones passes.sell writes the lines from.
  const rates = passVisitsFrom((data.services ?? []).filter((s) => s.active !== false))
  // Which visits are still on sale is the same dates' answer `passes.sell` gives.
  const timing = seasonTiming({ services: data.services, windows: data.settings.windows, seasonPass: data.settings.seasonPass })
  const onSale = visitsOnSale(inspection, todayDay, rates, timing)
  const ready = choiceReady(choice, data.clients, true) && terms

  const submit = () => {
    const accessNote = choice.isNew && choice.person.access.trim() ? choice.person.access.trim() : ""
    const chosen = data.clients.find((c) => c.id === choice.chosen)
    const input: NewPassInput = {
      ...(choice.isNew ? { newCustomer: { ...newCustomerFrom(choice.person), ...(accessNote ? { accessNote } : {}) } } : { customerId: choice.chosen, ...propertyIdFor(choice, data.clients), ...(chosen?.email ? {} : { email: choice.email.trim() }) }),
      zones,
      inspection,
      days: Object.fromEntries(Object.entries(days).filter(([, day]) => day)),
      paysBy,
      termsAccepted: true,
    }
    if (!actions) return console.info("sell pass", input)
    run(
      () => actions.sellPass(input),
      (sold) => {
        onDone()
        toast(`Pass ${sold.number} sold. ${sold.firstName} gets the confirmation by email.`)
      },
    )
  }

  return (
    <>
      <fieldset>
        <legend className={LABEL}>Zones and the mid-season inspection</legend>
        <Grid cols={{ base: 2 }} gap="snug" align="stretch">
          <SelectField aria-label="Zones" value={zones} onChange={(e) => setZones(Number(e.target.value))}>
            {ZONE_CHOICES.map((z) => (
              <option key={z} value={z}>
                {`${z} zones`}
              </option>
            ))}
          </SelectField>
          <label className="flex min-h-(--control-touch) cursor-pointer items-center gap-2 rounded-lg border border-input px-3 type-ui-small has-[:checked]:border-primary has-[:checked]:bg-primary/10">
            <input type="checkbox" checked={inspection} onChange={(e) => setInspection(e.target.checked)} className="size-4 accent-primary" />
            Mid-season inspection
          </label>
        </Grid>
        <p data-slot="pass-prices" className="mt-2 type-ui-small text-muted-foreground">
          {priceLine(zones, inspection, todayDay, rates, timing)}
        </p>
      </fieldset>

      <fieldset>
        <legend className={LABEL}>Days</legend>
        {/* one under another: an opened calendar takes the whole width */}
        <div className="space-y-3">
          {onSale.map((v) => (
            <DayField key={v.key} label={NAMES[v.key]} value={days[v.key] ?? ""} onChange={(d) => setDays({ ...days, [v.key]: d })} from={todayDay} clearable empty="Unscheduled" />
          ))}
        </div>
        <p className="mt-1 type-ui-small text-muted-foreground">If the day you pick is full, the visit goes on the next open day. The confirmation shows the day.</p>
      </fieldset>

      <fieldset>
        <legend className={LABEL}>Pays by</legend>
        {card ? (
          <p data-slot="card-on-file" className="type-ui-small">
            {cardOnFileLine(card)}
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            {PAYS_BY.map((p) => (
              <label key={p.value} className="flex min-h-(--control-touch) cursor-pointer items-center gap-2 rounded-lg border border-input px-3 type-ui-small has-[:checked]:border-primary has-[:checked]:bg-primary/10">
                <input type="radio" name="nj-pays-by" value={p.value} checked={paysBy === p.value} onChange={() => setPaysBy(p.value)} className="size-4 accent-primary" />
                {p.label}
              </label>
            ))}
          </div>
        )}
      </fieldset>

      <label className="flex min-h-(--control-touch) cursor-pointer items-center gap-2 type-ui-small font-medium">
        <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} className="size-4 accent-primary" required />
        Terms read and accepted
      </label>

      <div>
        {!field && (
          <Button type="button" disabled={pending || !ready} onClick={submit}>
            Sell pass
          </Button>
        )}
        <p role="alert" className={`${FORM_STATUS} ${field ? "" : "mt-2 "}text-destructive`}>
          {error}
        </p>
        <p className={`${field ? "" : "mt-2 "}type-ui-small text-muted-foreground`}>The pass is active at once. The customer gets the confirmation with the pass card, the days and, with a card, the link to add it. It needs an email.</p>
      </div>
      {field && (
        <div className="sticky bottom-0 -mx-4 border-t border-border bg-background px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
          <Button type="button" size="lg" disabled={pending || !ready} onClick={submit}>
            Sell pass
          </Button>
        </div>
      )}
    </>
  )
}
