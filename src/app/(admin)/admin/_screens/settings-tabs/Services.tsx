"use client"

import { Checkbox } from "@/components/ui/checkbox"
import { FormRow } from "@/components/blocks/FormRow"
import { SettingsList } from "@/components/blocks/SettingsList"
import { windowWords } from "@/lib/services-window"
import { PRICE_UNITS, PRICE_UNIT_WORDS, priceRuleWords, type PriceUnit } from "@/lib/services"
import { ONLINE_WORDS, canBeHourly, hasZoneRule, onlineOf, priceIsFixed, setServiceField, type Online, type ServiceField, type SettingsState } from "../settings-model"
import { bandWords, groupServices, renameGroup, setGroupField, type ServiceGroup } from "../settings-services"
import { ChecklistEditor } from "./ChecklistEditor"
import { checklistOf, setChecklist } from "../settings-checklist"
import { CommitInput, CommitTextarea, TAP_TARGET, type Apply } from "./fields"
import { MonthDayField } from "./MonthDayField"
import { setSeasonPass } from "../settings-season"
import { DEFAULT_SEASON_PASS } from "@/lib/settings/defaults"
import { seasonPassOf } from "@/lib/settings/season-windows"
import { SelectField } from "@/components/blocks/SelectField"
import { setClosedDays } from "../settings-change-online"
import { CHANGE_ONLINE_WORDS, MAX_CUTOFF_DAYS, MIN_CUTOFF_DAYS, cutoffDaysOf } from "@/lib/portal/change-day"

// The catalogue is rows of a SettingsList, one per service: what it is called, what the visit includes (the text the New job sheet and
// the pass page show, with no price in it), the price and the zone rule, the minutes the visit holds on the schedule, how it is offered
// online, the dates in the year a visit may fall in, whether it is taxed and whether it is on offer. A service the catalogue stores as
// zone bands is one row: its price cells read "$145 up to 8 zones, then $10 a zone" and one edit writes every band (each band keeps its own
// minutes). A band that does not follow the one zones rule stays its own row. Prices are whole dollars. A tech reads it and changes
// nothing (the screen disables the fieldset).


/** "$145 up to 8 zones, then $10 a zone", "$145 an hour", "$145", "Quoted": the one price rule (`priceRuleWords`). */
export function priceWords(g: ServiceGroup): string {
  const s = g.rows[0]!
  if (!priceIsFixed(s)) return "Quoted"
  return priceRuleWords(s) ?? "No price"
}

function ServiceFacts({ group, set, apply }: { group: ServiceGroup; set: (field: ServiceField, value: string | number | boolean | null) => void; apply: Apply }) {
  const first = group.rows[0]!
  const { name } = group
  const zones = hasZoneRule(first)
  return (
    <>
      <FormRow label="Name" inline>
        <CommitInput label={`${name} name`} value={name} onCommit={(v) => apply((s, a) => renameGroup(s, group, v, a))} />
      </FormRow>
      <FormRow label="Online" inline hint="A day to book, a quote, or not offered online">
        <SelectField density="compact" aria-label={`${name} online`} value={onlineOf(first)} onChange={(e) => set("online", e.target.value as Online)}>
          {(Object.keys(ONLINE_WORDS) as Online[]).map((o) => (
            <option key={o} value={o}>
              {ONLINE_WORDS[o]}
            </option>
          ))}
        </SelectField>
      </FormRow>
      <FormRow label="What's included" inline className="lg:col-span-2" hint="What the visit includes, with no price in it">
        <CommitTextarea label={`${name} what's included`} value={first.description ?? ""} onCommit={(v) => set("description", v)} />
      </FormRow>
      <FormRow label="Checklist" inline className="lg:col-span-2" hint="What the crew ticks off on each visit. Each visit gets its own copy, so changing it leaves past visits as they were">
        <ChecklistEditor name={name} items={checklistOf(group)} onChange={(items) => apply((s, a) => setChecklist(s, group, items, a))} />
      </FormRow>
      {priceIsFixed(first) && (
        <FormRow label="Price" inline hint={zones ? "For the included zones" : undefined}>
          <div className="flex flex-wrap items-center gap-3">
            <CommitInput type="number" min={0} max={100000} label={`${name} price`} value={first.price ?? 0} className="w-28" onCommit={(v) => set("price", Number(v))} />
            {/* Fixed or Hourly (the owner's words); a service priced by its zones is always Fixed */}
            {canBeHourly(first) && (
              <SelectField density="compact" aria-label={`${name} Fixed or Hourly`} className="w-32" value={first.priceUnit ?? "fixed"} onChange={(e) => set("priceUnit", e.target.value as PriceUnit)}>
                {PRICE_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {PRICE_UNIT_WORDS[u]}
                  </option>
                ))}
              </SelectField>
            )}
          </div>
        </FormRow>
      )}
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
      <FormRow label="Minutes" inline htmlFor={`${group.id}-minutes`} hint={group.banded ? "How long a visit holds the day, for each size" : "How long a visit holds the day"}>
        <div className="flex flex-wrap gap-3">
          {group.rows.map((row, i) => (
            <div key={row.key} className="space-y-1">
              {group.banded && (
                <span aria-hidden className="block type-admin-meta text-muted-foreground">
                  {bandWords(row).replace(/^./, (c) => c.toUpperCase())}
                </span>
              )}
              <CommitInput
                id={i === 0 ? `${group.id}-minutes` : undefined}
                type="number"
                min={15}
                max={480}
                label={group.banded ? `${name} ${bandWords(row)} minutes` : `${name} minutes`}
                value={row.slotMinutes}
                className="w-24"
                onCommit={(v) => apply((s, a) => setServiceField(s, row.key, "slotMinutes", Number(v), a))}
              />
            </div>
          ))}
        </div>
      </FormRow>
      <FormRow label="Bookable from" inline htmlFor={`${group.id}-from`} hint="Visits fall between these dates every year. Both open is all year; an end before the start wraps New Year.">
        <MonthDayField id={`${group.id}-from`} label={`${name} bookable from`} value={first.bookableFrom ?? null} onCommit={(v) => set("bookableFrom", v)} />
      </FormRow>
      <FormRow label="Bookable to" inline htmlFor={`${group.id}-to`}>
        <MonthDayField id={`${group.id}-to`} label={`${name} bookable to`} value={first.bookableTo ?? null} onCommit={(v) => set("bookableTo", v)} />
      </FormRow>
      <FormRow label="Taxable" inline>
        <Checkbox className={`mt-2.5 ${TAP_TARGET}`} aria-label={`${name} taxable`} checked={first.taxable ?? false} onCheckedChange={(v) => set("taxable", v === true)} />
      </FormRow>
      <FormRow label="Active" inline hint="Off, and it is offered nowhere">
        <Checkbox className={`mt-2.5 ${TAP_TARGET}`} aria-label={`${name} active`} checked={first.active ?? true} onCheckedChange={(v) => set("active", v === true)} />
      </FormRow>
    </>
  )
}

/** How the Season Pass books a visit, read by the booking form, Add inspection and the scheduler (`seasonTiming`); the season's dates are each service's own bookable dates above. */
function SeasonPassTiming({ state, apply }: { state: SettingsState; apply: Apply }) {
  const v = seasonPassOf(state.settings.seasonPass ?? DEFAULT_SEASON_PASS)
  return (
    <>
      <FormRow label="Pick a day within" inline htmlFor="season-pass-days" hint="A visit whose window is open now or opens within this many days takes an exact day. Any other takes a timing preference.">
        <div className="flex items-center gap-2">
          <CommitInput id="season-pass-days" type="number" min={1} max={60} label="Pick a day when a visit is within this many days" className="w-28" value={v.exactWithinDays} onCommit={(n) => apply((s, a) => setSeasonPass(s, "exactWithinDays", Number(n), a))} />
          <span className="type-admin-body text-muted-foreground">days</span>
        </div>
      </FormRow>
      <FormRow label="Our recommended from" inline htmlFor="season-pass-from" hint="The turn-on's recommended days. The days before are Early season, the days after Late season.">
        <MonthDayField id="season-pass-from" label="Turn-on recommended from" value={v.recommendedFrom} onCommit={(d) => apply((s, a) => setSeasonPass(s, "recommendedFrom", d, a))} />
      </FormRow>
      <FormRow label="Our recommended to" inline htmlFor="season-pass-to">
        <MonthDayField id="season-pass-to" label="Turn-on recommended to" value={v.recommendedTo} onCommit={(d) => apply((s, a) => setSeasonPass(s, "recommendedTo", d, a))} />
      </FormRow>
    </>
  )
}

/** "Customer can change online until 11:59 pm, 2 days before the visit": the visit panel's own words for the saved closed days (1 closes the day before). */
export const changeOnlineWords = (closedDays: number) => `Customer can change online until 11:59 pm, ${closedDays + 1} days before the visit`

/** How long before a visit the customer may still change or cancel it online, read by the account, the texts, the visit panel and the Schedule (`cutoffDaysOf`, `loadCutoffDays`). */
function ChangesOnline({ closedDays, apply }: { closedDays: number; apply: Apply }) {
  return (
    <FormRow label={CHANGE_ONLINE_WORDS.closedDays} inline htmlFor="change-online-days" hint={`The visit reads "Closed, texts only" on these days. 1 is the day before the visit.`}>
      <CommitInput id="change-online-days" type="number" min={MIN_CUTOFF_DAYS} max={MAX_CUTOFF_DAYS} label={CHANGE_ONLINE_WORDS.closedDays} className="w-28" value={closedDays} onCommit={(n) => apply((s, a) => setClosedDays(s, Number(n), a))} />
    </FormRow>
  )
}

export function Services({ state, apply }: { state: SettingsState; apply: Apply }) {
  const groups = groupServices(state.services)
  const closedDays = cutoffDaysOf(state.settings)
  return (
    <SettingsList
      title="Services"
      changes={state.changes}
      description="What each visit includes, costs and holds on the schedule. A service with zone bands is one row; an edit changes every band."
      empty={{ title: "No services yet", line: "Services come from the catalogue the site sells; none have been loaded." }}
      rows={[...groups.map((group) => ({
        id: group.id,
        title: group.name,
        subtitle: `${priceWords(group)}. ${windowWords(group.rows[0]!)}${(group.rows[0]!.active ?? true) ? "" : ". Not active"}`,
        children: <ServiceFacts group={group} apply={apply} set={(field, value) => apply((s, a) => setGroupField(s, group, field, value, a))} />,
      })),
        { id: "season-pass-timing", title: "Season Pass timing", subtitle: "When a pass visit takes a day and when a preference", children: <SeasonPassTiming state={state} apply={apply} /> },
        { id: "change-online", title: "Changes online", subtitle: changeOnlineWords(closedDays), children: <ChangesOnline closedDays={closedDays} apply={apply} /> },
      ]}
    />
  )
}
