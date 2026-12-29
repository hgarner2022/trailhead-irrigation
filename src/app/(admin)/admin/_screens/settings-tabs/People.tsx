"use client"

import { Grid } from "@/components/ui/grid"
import { useState } from "react"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { FormRow } from "@/components/blocks/FormRow"
import { SettingsList } from "@/components/blocks/SettingsList"
import { TimeField } from "@/components/blocks/TimeField"
import { TimeOffDialog, type TimeOffValue } from "@/components/blocks/TimeOffDialog"
import { TimeOffList } from "@/components/blocks/TimeOffList"
import type { TimeOff } from "@/components/blocks/time-grid-model"
import { TimeOffRequests } from "@/components/blocks/TimeOffRequests"
import type { TimeOffRequest } from "@/components/blocks/time-off-requests"
import { WEEKDAYS } from "@/lib/admin/calendar"
import { ROLES, ROLE_WORDS, hoursOf } from "@/lib/admin/people"
import type { CapacityKind, Person, PersonRole, Weekday } from "@/lib/admin/types"
import { KIND_PLURALS, MAX_CAPACITY, type SettingsState } from "../settings-model"
import { addPerson, removePerson, setCalendarLink, setCapacity, setHours, setPersonName, setPersonRole, setPersonText, setStartAddress, setTakesVisits, toggleWorkingDay } from "../settings-people"
import type { PlaceProvider } from "@/lib/places"
import { fixturePlaces } from "@/lib/places/fixture"
import { StartPointField } from "./StartPointField"
import { CommitInput, ConfirmButton, SecretInput, TAP_TARGET, type Apply } from "./fields"
import { SelectField } from "@/components/blocks/SelectField"

// People are rows of a SettingsList: who works here, how to reach them, what they are (owner, admin, tech), whether they take visits
// (a person who does is a row on the Schedule; one who does not, an office admin, is here and nowhere else), the days and hours they
// work and the most of each kind they take in a day. The Jobber user their visits go to while Jobber is the field display and the
// schedule label sit under Advanced, with their Jobber calendar link ("Calendar sync", Jobber's own name for it): its busy time blocks
// theirs, and it is a secret, so it is typed masked and never shown again. A person's season (the old "Season from" and "Season to") is not shown: the columns stay for the
// engine step. A tech reads it (the screen disables the fieldset) and changes nothing.

const DAY_WORDS: Record<Weekday, string> = { mon: "Mon", tue: "Tue", wed: "Wed", thu: "Thu", fri: "Fri", sat: "Sat", sun: "Sun" }
const PER_DAY: CapacityKind[] = ["turn-on", "inspection", "blowout", "repair"]
/** The native select, styled like `Input`. */

/** Time off per person (Settings, People; the live screen reads it from `AdminData.timeOff`): the list, one words line per block, and what Add and Remove do. */
export interface PeopleTimeOff {
  list: readonly TimeOff[]
  words: (o: TimeOff) => string
  today: string
  onAdd: (v: TimeOffValue) => void | Promise<void>
  onRemove: (id: string) => void | Promise<void>
  /** requests waiting on an admin, and what opens one */
  waiting?: readonly TimeOffRequest[]
  onReview?: (request: TimeOffRequest) => void
}

function TimeOffRow({ person, t }: { person: Person; t: PeopleTimeOff }) {
  const [open, setOpen] = useState(false)
  return (
    <FormRow className="lg:col-span-2" label="Time off" inline htmlFor={`${person.id}-time-off-add`} hint="Days off and hours blocked. The Schedule draws them and offers nothing in them.">
      <div className="flex flex-col items-start gap-1">
        <TimeOffRequests list={(t.waiting ?? []).filter((r) => r.personId === person.id)} audience="approver" unnamed onReview={t.onReview} />
        <TimeOffList person={person} list={t.list} words={t.words} onRemove={t.onRemove} none={(t.waiting ?? []).some((r) => r.personId === person.id) ? undefined : "None"} />
        <Button id={`${person.id}-time-off-add`} type="button" variant="outline" aria-label={`Add time off for ${person.name}`} onClick={() => setOpen(true)}>
          <Plus className="size-4" aria-hidden />
          Add time off
        </Button>
        {open && (
          <TimeOffDialog
            open
            hidePerson
            onOpenChange={setOpen}
            people={[{ id: person.id, name: person.name }]}
            initial={{ personId: person.id, allDay: true, from: t.today, to: t.today, startTime: "12:00", endTime: "14:00", note: "" }}
            onSave={t.onAdd}
          />
        )}
      </div>
    </FormRow>
  )
}

/** The hint under Start point: what it is for, and while a new address waits for its lookup (after Save) or was not found, that Erie still stands in. */
const startHint = (person: Person) =>
  person.startAddress && !person.startPointFound ? "Found after Save. Until then, the Schedule counts their drive from Erie." : "Where their day starts. The Schedule counts the drive from here; with none, from Erie."

function PersonFacts({ person, apply, timeOff, places }: { person: Person; apply: Apply; timeOff?: PeopleTimeOff; places: PlaceProvider }) {
  const { name } = person
  const hours = hoursOf(person)
  return (
    <>
      <FormRow label="Name" inline>
        <CommitInput label={`${name} name`} value={name} onCommit={(v) => apply((s, a) => setPersonName(s, person.id, v, a))} />
      </FormRow>
      <FormRow label="Email" inline hint="How they sign in">
        <CommitInput label={`${name} email`} value={person.email ?? ""} onCommit={(v) => apply((s, a) => setPersonText(s, person.id, "email", v, a))} />
      </FormRow>
      <FormRow label="Phone" inline>
        <CommitInput label={`${name} phone`} value={person.phone ?? ""} onCommit={(v) => apply((s, a) => setPersonText(s, person.id, "phone", v, a))} />
      </FormRow>
      <FormRow label="Role" inline>
        <SelectField density="compact" aria-label={`${name} role`} value={person.role} onChange={(e) => apply((s, a) => setPersonRole(s, person.id, e.target.value as PersonRole, a))}>
          {ROLES.map((role) => (
            <option key={role} value={role}>
              {ROLE_WORDS[role]}
            </option>
          ))}
        </SelectField>
      </FormRow>
      <FormRow label="Takes visits" inline hint="On the Schedule">
        <Checkbox className={`mt-2.5 ${TAP_TARGET}`} aria-label={`${name} takes visits`} checked={Boolean(person.truck)} onCheckedChange={(v) => apply((s, a) => setTakesVisits(s, person.id, v === true, a))} />
      </FormRow>
      <FormRow label="Working days" inline htmlFor={`${person.id}-mon`}>
        <div className="flex flex-wrap gap-x-3 gap-y-1 pt-1">
          {WEEKDAYS.map((day) => (
            <div key={day} className="flex flex-col items-center gap-1.5">
              <Checkbox id={`${person.id}-${day}`} className={TAP_TARGET} aria-label={`${DAY_WORDS[day]} for ${name}`} checked={person.workingDays.includes(day)} onCheckedChange={() => apply((s, a) => toggleWorkingDay(s, person.id, day, a))} />
              <span aria-hidden className="type-admin-meta font-normal text-muted-foreground">
                {DAY_WORDS[day]}
              </span>
            </div>
          ))}
        </div>
      </FormRow>
      <FormRow label="Hours" inline className="lg:col-span-2" htmlFor={`${person.id}-hours-start`} hint={timeOff ? "The weekly rule. A day off or a dentist visit goes under Time off." : "The weekly rule."}>
        <div className="flex items-center gap-2">
          <TimeField id={`${person.id}-hours-start`} label={`${name} day starts`} value={hours.start} onChange={(v) => apply((s, a) => setHours(s, person.id, "hoursStart", v, a))} />
          <span className="type-admin-body text-muted-foreground">to</span>
          <TimeField label={`${name} day ends`} value={hours.end} onChange={(v) => apply((s, a) => setHours(s, person.id, "hoursEnd", v, a))} />
        </div>
      </FormRow>
      <FormRow label="Start point" inline className="lg:col-span-2" hint={startHint(person)}>
        <StartPointField name={name} value={person.startAddress ?? ""} provider={places} onCommit={(v) => apply((s, a) => setStartAddress(s, person.id, v, a))} />
      </FormRow>
      {timeOff && <TimeOffRow person={person} t={timeOff} />}
      <FormRow label="Most per day, by kind" inline className="lg:col-span-2" htmlFor={`${person.id}-most-turn-on`} hint="The most of each kind in one day. 0 means this person takes none of that kind.">
        <Grid cols={{ base: 2, sm: 4 }} gap="snug" align="stretch" className="max-w-md">
          {PER_DAY.map((kind) => (
            <div key={kind} className="min-w-0 space-y-1">
              <span aria-hidden className="block type-admin-meta text-muted-foreground">
                {KIND_PLURALS[kind].replace(/^./, (c) => c.toUpperCase())}
              </span>
              <CommitInput
                id={kind === "turn-on" ? `${person.id}-most-turn-on` : undefined}
                type="number"
                min={0}
                max={MAX_CAPACITY}
                label={`${name} most ${KIND_PLURALS[kind]} per day`}
                value={person.capacityByKind[kind]}
                onCommit={(v) => apply((s, a) => setCapacity(s, person.id, kind, Number(v), a))}
              />
            </div>
          ))}
        </Grid>
      </FormRow>
      <details className="lg:col-span-2">
        <summary className="min-h-(--control-touch) cursor-pointer type-admin-label text-foreground md:min-h-0">Advanced</summary>
        <Grid cols={{ lg: 2 }} gapX="xl" gapY="md" align="stretch" className="mt-3">
          <FormRow label="Jobber user" inline hint="Where their visits go while Jobber is the field display">
            <CommitInput label={`${name} Jobber user`} value={person.jobberUserId ?? ""} onCommit={(v) => apply((s, a) => setPersonText(s, person.id, "jobberUserId", v, a))} />
          </FormRow>
          <FormRow label="Calendar sync" inline>
            <SecretInput label={`${name} calendar sync`} saved={person.calendarFeedUrl === undefined ? person.hasCalendarFeed === true : person.calendarFeedUrl !== ""} onCommit={(v) => apply((s, a) => setCalendarLink(s, person.id, v, a))} />
          </FormRow>
          <FormRow label="Schedule label" inline hint="What names their row on the Schedule. Blank, and they take no visits.">
            <CommitInput label={`${name} schedule label`} value={person.truck ?? ""} onCommit={(v) => apply((s, a) => setPersonText(s, person.id, "truck", v, a))} />
          </FormRow>
        </Grid>
      </details>
    </>
  )
}

export function People({ state, apply, timeOff, places = fixturePlaces }: { state: SettingsState; apply: Apply; timeOff?: PeopleTimeOff; places?: PlaceProvider }) {
  const { people } = state.settings
  return (
    <SettingsList
      title="People"
      changes={state.changes}
      description="Who works here and how they are scheduled. A second person on the Schedule is a new row: a name, an email, Takes visits, days and hours."
      action={
        <Button variant="outline" onClick={() => apply((s, a) => addPerson(s, a))}>
          <Plus className="size-4" aria-hidden />
          Add person
        </Button>
      }
      empty={{ title: "No people yet", line: "Add a person who takes visits and the scheduler has someone to give visits to." }}
      rows={people.map((person) => ({
        id: person.id,
        title: person.name,
        subtitle: `${ROLE_WORDS[person.role]}${person.truck ? ", takes visits" : ", takes no visits"}`,
        aside: (
          <ConfirmButton
            label={`Remove ${person.name}`}
            title={`Remove ${person.name}?`}
            description="They can no longer sign in and new visits are no longer offered to them. Visits already theirs keep their day until you move them."
            confirm="Remove person"
            onConfirm={() => apply((s, a) => removePerson(s, person.id, a))}
          />
        ),
        children: <PersonFacts person={person} apply={apply} timeOff={timeOff} places={places} />,
      }))}
    />
  )
}
