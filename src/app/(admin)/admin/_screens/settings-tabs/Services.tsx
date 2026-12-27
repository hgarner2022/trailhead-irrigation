"use client"

import { Grid } from "@/components/ui/grid"
import { useState, type ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { ConfirmDialog, type ConfirmOutcome } from "@/components/blocks/ConfirmDialog"
import { FormRow } from "@/components/blocks/FormRow"
import { SegmentedControl } from "@/components/blocks/SegmentedControl"
import { SelectField } from "@/components/blocks/SelectField"
import { SettingsFact, SettingsList } from "@/components/blocks/SettingsList"
import { describe as describeIncluded, metaLine } from "@/components/blocks/service-card-model"
import type { ServiceItem } from "@/lib/admin/types"
import { PRICE_UNITS, PRICE_UNIT_WORDS, type PriceUnit } from "@/lib/services"
import { canBeHourly, hasZoneRule, priceIsFixed, setServiceField, type ServiceField, type SettingsState } from "../settings-model"
import { checklistOf, setChecklist } from "../settings-checklist"
import { bandWords, groupServices, renameGroup, setGroupField, type ServiceGroup } from "../settings-services"
import { NO_PRICE, OFFERED_HINTS, OFFERED_STATUS, OFFERED_WORDS, PRICE_AT_VISIT, addService, customerLength, customerView, dropNewService, isNew, listOrder, nextNewKey, offeredChoices, offeredOf, priceLine, setOffered, summaryLine, type Offered } from "../settings-offered"
import { ChecklistEditor } from "./ChecklistEditor"
import { MonthDayField } from "./MonthDayField"
import { SeasonPassGroup } from "./SeasonPassGroup"
import { CommitInput, CommitTextarea, TAP_TARGET, type Apply } from "./fields"

// Settings, Services (redesigned Dec 26 2026, docs/plans/2026-12-26-settings-services-research.md; the owner: "I don't understand what active and online and all these
// things are"). The services are a short list, one line each (the price in words, the length, the dates, and where it is offered at the right), and ONE opens at a time.
// The open service's facts sit under plain headings: the name and what's included (with what's included, and what the booking form shows for it as edited), where it is
// offered (ONE choice for the three flags `active`, `bookable`, `quoteOnly`; `settings-offered.ts` has the table), the price, the minutes on the schedule, the dates it
// can be booked in, the crew's checklist, and Remove. Every field of the old row is here and each is written through the same reducers, so a Save sends what it always
// sent. A service the catalogue stores as zone bands is still one row (`groupServices`): its price reads "$145 up to 8 zones, then $10 a zone", one edit writes every
// band, and each band keeps its own minutes. "Add a service" puts a new one on the screen (saved with the rest through `services.create`). The Season Pass's three
// timing values are their own list under the services, in plain words. A tech reads it and changes nothing (the screen disables the fieldset).

/** Remove's host: the screen's action and whether other edits are waiting for Save. */
export interface ServicesRemove {
  run: (group: ServiceGroup) => Promise<ConfirmOutcome>
  unsaved: boolean
}

const REMOVE_WORDS = "If it has been on a job, a quote or a request, it is kept and set to Not offered, so past jobs and invoices still name it. If it has never been used, it is deleted."

/** "$145 up to 8 zones, then $10 a zone", "$145 an hour", "$145", "Quoted": the one price rule (`priceRuleWords`). */
export const priceWords = priceLine

/** A group of facts inside the open service: a plain heading over its rows. */
function Group({ title, line, children }: { title: string; line?: string; children: ReactNode }) {
  return (
    <fieldset data-slot="settings-group" className="min-w-0 space-y-3 border-t border-border pt-4 first:border-t-0 first:pt-0">
      <legend className="float-left w-full type-admin-section text-navy">{title}</legend>
      {line && <p className="clear-both type-admin-meta text-muted-foreground">{line}</p>}
      <Grid cols={{ lg: 2 }} gapX="xl" gapY="md" align="stretch" className="clear-both">{children}</Grid>
    </fieldset>
  )
}

/** What the booking form shows for the service as it is edited now. */
function CustomerView({ group, services }: { group: ServiceGroup; services: readonly ServiceItem[] }) {
  const offered = offeredOf(group.rows[0]!)
  const entry = customerView(group, services)
  let body: ReactNode
  if (offered === "office" || offered === "none") body = <p className="type-admin-body text-muted-foreground">Customers do not see this service online.</p>
  else if (!entry) body = <p className="type-admin-body text-muted-foreground">The booking form has no card for this service yet.</p>
  else if (offered === "quote")
    body = (
      <>
        <p className="type-admin-body font-medium text-foreground">{entry.name}</p>
        <p className="type-admin-body text-muted-foreground">Listed under “Need a quote? Request one”, with no price and no length.</p>
      </>
    )
  else {
    const { lead, items } = describeIncluded(entry.included)
    body = (
      <>
        <p className="type-admin-body font-medium text-foreground">{entry.name}</p>
        <p className="type-admin-body text-foreground">{metaLine(entry)}</p>
        {lead && <p className="type-admin-body text-muted-foreground">{lead}</p>}
        {items.length > 0 && (
          <ul className="list-disc pl-5 type-admin-body text-muted-foreground">
            {items.map((i) => (
              <li key={i}>{i}</li>
            ))}
          </ul>
        )}
      </>
    )
  }
  return (
    <div data-slot="customer-view" className="space-y-1 rounded-lg border border-border bg-stone/50 p-3 lg:col-span-2">
      <p className="type-admin-label text-foreground">On the booking form</p>
      {body}
    </div>
  )
}

function ServiceFacts({ group, state, apply, remove }: { group: ServiceGroup; state: SettingsState; apply: Apply; remove?: ServicesRemove }) {
  const first = group.rows[0]!
  const { name } = group
  const zones = hasZoneRule(first)
  const offered = offeredOf(first)
  const set = (field: ServiceField, value: string | number | boolean | null) => apply((s, a) => setGroupField(s, group, field, value, a))
  const quoted = !priceIsFixed(first)
  return (
    <div className="space-y-4">
      <Group title="Name and what's included">
        <FormRow label="Name" inline>
          <CommitInput label={`${name} name`} value={name} onCommit={(v) => apply((s, a) => renameGroup(s, group, v, a))} />
        </FormRow>
        <FormRow label="What's included" inline className="lg:col-span-2" hint="What the visit includes, with no price in it">
          <CommitTextarea label={`${name} what's included`} value={first.description ?? ""} onCommit={(v) => set("description", v)} />
        </FormRow>
        <CustomerView group={group} services={state.services} />
      </Group>

      <Group title="Where it is offered">
        <FormRow label="Offered" inline className="lg:col-span-2" hint={OFFERED_HINTS[offered]}>
          <SelectField density="compact" aria-label={`${name} where it is offered`} value={offered} onChange={(e) => apply((s, a) => setOffered(s, group, e.target.value as Offered, a))}>
            {offeredChoices(group, state.services).map((o) => (
              <option key={o} value={o}>
                {OFFERED_WORDS[o]}
              </option>
            ))}
          </SelectField>
        </FormRow>
      </Group>

      <Group title="Price">
        {quoted ? (
          <SettingsFact label="Price" className="lg:col-span-2">
            Quoted. Each job gets its own price.
          </SettingsFact>
        ) : (
          <>
            {canBeHourly(first) && (
              <FormRow label="Charged" inline htmlFor={`${group.id}-unit`}>
                <SegmentedControl label={`${name} Fixed or Hourly`} options={PRICE_UNITS.map((u) => ({ value: u, label: PRICE_UNIT_WORDS[u] }))} value={first.priceUnit ?? "fixed"} onChange={(v) => set("priceUnit", v as PriceUnit)} />
              </FormRow>
            )}
            <FormRow
              label={first.priceUnit === "hour" ? "Price an hour" : "Price"}
              inline
              hint={first.price === undefined ? `${NO_PRICE}. Customers see “${PRICE_AT_VISIT}”.` : first.priceUnit === "hour" ? "You add the hours and parts to the job" : zones ? "For the included zones" : undefined}
            >
              <CommitInput type="number" min={0} max={100000} label={`${name} price`} value={first.price ?? ""} className="w-28" onCommit={(v) => set("price", Number(v))} />
            </FormRow>
            {zones && (
              <>
                <FormRow label="Included zones" inline>
                  <CommitInput type="number" min={1} max={16} label={`${name} included zones`} value={first.includedZones ?? 1} className="w-28" onCommit={(v) => set("includedZones", Number(v))} />
                </FormRow>
                <FormRow label="Per extra zone" inline>
                  <CommitInput type="number" min={0} max={1000} label={`${name} per extra zone`} value={first.extraZonePrice ?? 0} className="w-28" onCommit={(v) => set("extraZonePrice", Number(v))} />
                </FormRow>
              </>
            )}
          </>
        )}
        <FormRow label="Taxable" inline hint="Sales tax is added only when Billing collects it">
          <Checkbox className={`mt-2.5 ${TAP_TARGET}`} aria-label={`${name} taxable`} checked={first.taxable ?? false} onCheckedChange={(v) => set("taxable", v === true)} />
        </FormRow>
      </Group>

      <Group title="Time on the schedule">
        <FormRow
          label="Minutes"
          inline
          className="lg:col-span-2"
          htmlFor={`${group.id}-minutes`}
          hint={`${group.banded ? "How long a visit takes on the schedule, for each size." : "How long a visit takes on the schedule."}${offered === "book" ? ` Customers see “${customerLength(first.slotMinutes)}”.` : ""}`}
        >
          <div className="flex flex-wrap gap-3">
            {group.rows.map((row, i) => (
              <div key={row.key} className="space-y-1">
                {group.banded && (
                  <span aria-hidden className="block type-admin-meta text-muted-foreground">
                    {bandWords(row).replace(/^./, (c) => c.toUpperCase())}
                  </span>
                )}
                <CommitInput id={i === 0 ? `${group.id}-minutes` : undefined} type="number" min={15} max={480} label={group.banded ? `${name} ${bandWords(row)} minutes` : `${name} minutes`} value={row.slotMinutes} className="w-24" onCommit={(v) => apply((s, a) => setServiceField(s, row.key, "slotMinutes", Number(v), a))} />
              </div>
            ))}
          </div>
        </FormRow>
      </Group>

      <Group title="When it can be booked" line="The dates repeat every year. Leave both open and it can be booked all year.">
        <FormRow label="First day" inline htmlFor={`${group.id}-from`}>
          <MonthDayField id={`${group.id}-from`} label={`${name} bookable from`} value={first.bookableFrom ?? null} onCommit={(v) => set("bookableFrom", v)} />
        </FormRow>
        <FormRow label="Last day" inline htmlFor={`${group.id}-to`}>
          <MonthDayField id={`${group.id}-to`} label={`${name} bookable to`} value={first.bookableTo ?? null} onCommit={(v) => set("bookableTo", v)} />
        </FormRow>
      </Group>

      <Group title="Crew checklist" line="What the crew ticks off on each visit. Changing it leaves past visits as they were.">
        <div className="lg:col-span-2">
          <ChecklistEditor name={name} items={checklistOf(group)} onChange={(items) => apply((s, a) => setChecklist(s, group, items, a))} />
        </div>
      </Group>

      <RemoveService group={group} apply={apply} remove={remove} />
    </div>
  )
}

/**
 * Remove, at the foot of the open service. A service added and not saved just leaves the screen. One with a row is removed at once through the host (`services.delete`
 * behind it): the API deletes a service nothing has used and keeps one that is on a job, a quote or a request as Not offered, and the bar says which happened. While
 * other edits wait for Save the button is off, because the page reads the services again afterwards. With no host (the catalog) it only switches the service off here.
 */
function RemoveService({ group, apply, remove }: { group: ServiceGroup; apply: Apply; remove?: ServicesRemove }) {
  const [asking, setAsking] = useState(false)
  const { name } = group
  const fresh = group.rows.every(isNew)
  const blocked = !fresh && Boolean(remove?.unsaved)
  return (
    <div className="space-y-1 border-t border-border pt-3">
      <Button type="button" variant="ghost" size="sm" className="-ml-2 text-destructive" disabled={blocked} onClick={() => setAsking(true)}>
        Remove service
      </Button>
      {blocked && <p className="type-admin-meta text-muted-foreground">Save or discard your changes first.</p>}
      <ConfirmDialog
        title={`Remove ${name}?`}
        message={fresh ? `${name} has not been saved yet. It leaves the list.` : REMOVE_WORDS}
        confirmLabel="Remove service"
        destructive
        open={asking}
        onOpenChange={setAsking}
        onConfirm={async () => {
          if (fresh) apply((s, a) => dropNewService(s, group, a))
          else if (remove) return remove.run(group)
          else apply((s, a) => setOffered(s, group, "none", a))
          return { ok: true }
        }}
      />
    </div>
  )
}

export function Services({ state, apply, remove, readOnly = false, defaultOpen }: { state: SettingsState; apply: Apply; remove?: ServicesRemove; /** a tech opens and reads every service and changes nothing */ readOnly?: boolean; /** the service open on first render (its first row's key); the catalog's */ defaultOpen?: string }) {
  const [openId, setOpenId] = useState<string | null>(defaultOpen ?? null)
  const groups = listOrder(groupServices(state.services))
  const add = () => {
    setOpenId(nextNewKey(state.services))
    apply(addService)
  }
  return (
    <div className="space-y-8">
      <SettingsList
        title="Services"
        description="What you sell: the price, how long a visit takes, and where customers can get it."
        action={
          <Button type="button" variant="outline" disabled={readOnly} onClick={add}>
            Add a service
          </Button>
        }
        openId={openId}
        onOpenChange={setOpenId}
        empty={{ title: "No services yet", line: "Add the first thing you sell." }}
        rows={groups.map((group) => {
          const offered = offeredOf(group.rows[0]!)
          return {
            id: group.id,
            title: group.name,
            subtitle: summaryLine(group),
            summary: OFFERED_STATUS[offered],
            quiet: offered === "none",
            single: true,
            children: (
              <fieldset disabled={readOnly} className="min-w-0">
                <ServiceFacts group={group} state={state} apply={apply} remove={remove} />
              </fieldset>
            ),
          }
        })}
      />
      <fieldset disabled={readOnly} className="min-w-0">
        <SeasonPassGroup state={state} apply={apply} />
      </fieldset>
    </div>
  )
}
