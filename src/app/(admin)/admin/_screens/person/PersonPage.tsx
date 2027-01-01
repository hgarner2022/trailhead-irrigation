"use client"

import { useState } from "react"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Grid, Stack } from "@/components/ui/grid"
import { ConfirmDialog } from "@/components/blocks/ConfirmDialog"
import { FormRow } from "@/components/blocks/FormRow"
import { SectionCard } from "@/components/blocks/SectionCard"
import { SelectField } from "@/components/blocks/SelectField"
import { TextLink } from "@/components/blocks/TextLink"
import { TimeField } from "@/components/blocks/TimeField"
import { TimeOffDialog, type TimeOffValue } from "@/components/blocks/TimeOffDialog"
import { TimeOffList } from "@/components/blocks/TimeOffList"
import { TimeOffRequests } from "@/components/blocks/TimeOffRequests"
import type { TimeOff } from "@/components/blocks/time-grid-model"
import type { TimeOffRequest } from "@/components/blocks/time-off-requests"
import { WEEKDAYS } from "@/lib/admin/calendar"
import { ROLES, ROLE_WORDS, hoursOf } from "@/lib/admin/people"
import type { CapacityKind, Person, PersonRole, Weekday } from "@/lib/admin/types"
import type { PlaceProvider } from "@/lib/places"
import type { PersonPhotoActions } from "../action-types"
import { KIND_PLURALS, MAX_CAPACITY } from "../settings-model"
import { removePerson, setCalendarLink, setCapacity, setHours, setPersonName, setPersonRole, setPersonText, setStartAddress, setTakesVisits, toggleWorkingDay } from "../settings-people"
import { StartPointField } from "../settings-tabs/StartPointField"
import { CommitInput, SecretInput, TAP_TARGET, type Apply } from "../settings-tabs/fields"
import { PersonHead } from "./PersonHead"

// ONE page per person, Jobber's way (docs/plans/2027-01-01-profile-and-company-settings-research.md): who they are at the top (their picture or initials), their
// own details, where their day starts, their time off, then what only an admin sets: role, takes visits, working days, hours, the most of each kind in a day,
// and under Advanced the Jobber user, the calendar link (a secret: typed masked, never shown again) and the schedule label. Two doors open it for an admin:
// a row of Settings, People, and the account menu's Profile (`own`: the words say "you"). The fields are Settings, People's own reducers, so every edit is a
// logged line the SaveBar writes; the photo and time off act at once. A tech's own page is `ProfileScreen` (they ask for time off and see none of the admin's part).

const DAY_WORDS: Record<Weekday, string> = { mon: "Mon", tue: "Tue", wed: "Wed", thu: "Thu", fri: "Fri", sat: "Sat", sun: "Sun" }
const PER_DAY: CapacityKind[] = ["turn-on", "inspection", "blowout", "repair"]

/** Time off per person (the live screen reads it from `AdminData.timeOff`): the list, one words line per block, and what Add and Remove do. */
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

export interface PersonPageProps {
  person: Person
  apply: Apply
  places: PlaceProvider
  timeOff?: PeopleTimeOff
  /** the signed-in admin's own page: the words say "you", and they cannot remove themselves here */
  own?: boolean
  /** their place on the Schedule, for the colour of their initials */
  colour?: number
  /** the photo buttons; left out for a person not saved yet */
  photo?: PersonPhotoActions
  /** the way back to the list ("‹ People") */
  onBack?: () => void
}

export const roleLine = (person: Pick<Person, "role" | "truck">) => `${ROLE_WORDS[person.role]}${person.truck ? ", takes visits" : ", takes no visits"}`

function TimeOffCard({ person, t }: { person: Person; t: PeopleTimeOff }) {
  const [open, setOpen] = useState(false)
  const waiting = (t.waiting ?? []).filter((r) => r.personId === person.id)
  return (
    <SectionCard
      title="Time off"
      id="person-time-off"
      action={
        <Button type="button" variant="outline" size="sm" aria-label={`Add time off for ${person.name}`} onClick={() => setOpen(true)}>
          <Plus className="size-4" aria-hidden />
          Add time off
        </Button>
      }
    >
      <div className="flex flex-col items-start gap-1">
        <p className="type-admin-meta text-muted-foreground">Days off and hours blocked. The Schedule draws them and offers nothing in them.</p>
        <TimeOffRequests list={waiting} audience="approver" unnamed onReview={t.onReview} />
        <TimeOffList person={person} list={t.list} words={t.words} onRemove={t.onRemove} none={waiting.length ? undefined : "None"} />
      </div>
      {open && (
        <TimeOffDialog open hidePerson onOpenChange={setOpen} people={[{ id: person.id, name: person.name }]} initial={{ personId: person.id, allDay: true, from: t.today, to: t.today, startTime: "12:00", endTime: "14:00", note: "" }} onSave={t.onAdd} />
      )}
    </SectionCard>
  )
}

function RemovePerson({ person, apply, onBack }: { person: Person; apply: Apply; onBack?: () => void }) {
  const [asking, setAsking] = useState(false)
  return (
    <div className="border-t border-border pt-3">
      <Button type="button" variant="ghost" size="sm" className="-ml-2 text-destructive" onClick={() => setAsking(true)}>
        Remove person
      </Button>
      <ConfirmDialog
        title={`Remove ${person.name}?`}
        message="They can no longer sign in and new visits are no longer offered to them. Visits already theirs keep their day until you move them."
        confirmLabel="Remove person"
        destructive
        open={asking}
        onOpenChange={setAsking}
        onConfirm={async () => {
          apply((s, a) => removePerson(s, person.id, a))
          onBack?.()
          return { ok: true }
        }}
      />
    </div>
  )
}

export function PersonPage({ person, apply, places, timeOff, own = false, colour, photo, onBack }: PersonPageProps) {
  const { name, id } = person
  const hours = hoursOf(person)
  const startHint =
    person.startAddress && !person.startPointFound
      ? `Found after Save. Until then, the Schedule counts ${own ? "your" : "their"} drive from Erie.`
      : own
        ? "Where your day starts. The Schedule counts the drive from here."
        : "Where their day starts. The Schedule counts the drive from here; with none, from Erie."
  return (
    <div data-slot="person-page" className="flex max-w-3xl flex-col gap-4">
      {onBack && (
        <TextLink onClick={onBack} className="-ml-1 flex w-fit gap-0 px-1 type-admin-body">
          <span aria-hidden>‹&nbsp;</span>
          People
        </TextLink>
      )}
      <PersonHead personId={id} name={name} line={roleLine(person)} photo={person.photo} colour={colour} actions={photo} />
      <SectionCard title={own ? "Your details" : "Details"} id="person-details">
        <div className="flex flex-col gap-4">
          <FormRow label="Name" inline>
            <CommitInput className="max-w-md" label={`${name} name`} value={name} onCommit={(v) => apply((s, a) => setPersonName(s, id, v, a))} />
          </FormRow>
          <FormRow label="Phone" inline>
            <CommitInput className="max-w-md" label={`${name} phone`} value={person.phone ?? ""} onCommit={(v) => apply((s, a) => setPersonText(s, id, "phone", v, a))} />
          </FormRow>
          <FormRow label="Email" inline hint={own ? "How you sign in" : "How they sign in"}>
            <CommitInput className="max-w-md" label={`${name} email`} value={person.email ?? ""} onCommit={(v) => apply((s, a) => setPersonText(s, id, "email", v, a))} />
          </FormRow>
        </div>
      </SectionCard>
      <SectionCard title="Start point" id="person-start">
        <FormRow label="Start point" hideLabel hint={startHint}>
          <StartPointField name={name} value={person.startAddress ?? ""} provider={places} onCommit={(v) => apply((s, a) => setStartAddress(s, id, v, a))} />
        </FormRow>
      </SectionCard>
      {timeOff && <TimeOffCard person={person} t={timeOff} />}
      <SectionCard title="Role and schedule" id="person-schedule">
        <div className="flex flex-col gap-4">
          <FormRow label="Role" inline>
            <SelectField density="compact" className="max-w-md" aria-label={`${name} role`} value={person.role} onChange={(e) => apply((s, a) => setPersonRole(s, id, e.target.value as PersonRole, a))}>
              {ROLES.map((role) => (
                <option key={role} value={role}>
                  {ROLE_WORDS[role]}
                </option>
              ))}
            </SelectField>
          </FormRow>
          <FormRow label="Takes visits" inline hint="On the Schedule">
            <Checkbox className={`mt-2.5 ${TAP_TARGET}`} aria-label={`${name} takes visits`} checked={Boolean(person.truck)} onCheckedChange={(v) => apply((s, a) => setTakesVisits(s, id, v === true, a))} />
          </FormRow>
          <FormRow label="Working days" inline htmlFor={`${id}-mon`}>
            <div className="flex flex-wrap gap-x-3 gap-y-1 pt-1">
              {WEEKDAYS.map((day) => (
                <div key={day} className="flex flex-col items-center gap-1.5">
                  <Checkbox id={`${id}-${day}`} className={TAP_TARGET} aria-label={`${DAY_WORDS[day]} for ${name}`} checked={person.workingDays.includes(day)} onCheckedChange={() => apply((s, a) => toggleWorkingDay(s, id, day, a))} />
                  <span aria-hidden className="type-admin-meta font-normal text-muted-foreground">
                    {DAY_WORDS[day]}
                  </span>
                </div>
              ))}
            </div>
          </FormRow>
          <FormRow label="Hours" inline htmlFor={`${id}-hours-start`} hint={timeOff ? "The weekly rule. A day off or a dentist visit goes under Time off." : "The weekly rule."}>
            <div className="flex items-center gap-2">
              <TimeField id={`${id}-hours-start`} label={`${name} day starts`} value={hours.start} onChange={(v) => apply((s, a) => setHours(s, id, "hoursStart", v, a))} />
              <span className="type-admin-body text-muted-foreground">to</span>
              <TimeField label={`${name} day ends`} value={hours.end} onChange={(v) => apply((s, a) => setHours(s, id, "hoursEnd", v, a))} />
            </div>
          </FormRow>
          <FormRow label="Most per day, by kind" inline htmlFor={`${id}-most-turn-on`} hint="The most of each kind in one day. 0 means this person takes none of that kind.">
            <Grid cols={{ base: 2, sm: 4 }} gap="snug" align="stretch" className="max-w-md">
              {PER_DAY.map((kind) => (
                <Stack key={kind} gap="xs" className="min-w-0">
                  <span aria-hidden className="block type-admin-meta text-muted-foreground">
                    {KIND_PLURALS[kind].replace(/^./, (c) => c.toUpperCase())}
                  </span>
                  <CommitInput id={kind === "turn-on" ? `${id}-most-turn-on` : undefined} type="number" min={0} max={MAX_CAPACITY} label={`${name} most ${KIND_PLURALS[kind]} per day`} value={person.capacityByKind[kind]} onCommit={(v) => apply((s, a) => setCapacity(s, id, kind, Number(v), a))} />
                </Stack>
              ))}
            </Grid>
          </FormRow>
          <details>
            <summary className="min-h-(--control-touch) cursor-pointer type-admin-label text-foreground md:min-h-0">Advanced</summary>
            <div className="mt-3 flex flex-col gap-4">
              <FormRow label="Jobber user" inline hint="Where their visits go while Jobber is the field display">
                <CommitInput className="max-w-md" label={`${name} Jobber user`} value={person.jobberUserId ?? ""} onCommit={(v) => apply((s, a) => setPersonText(s, id, "jobberUserId", v, a))} />
              </FormRow>
              <FormRow label="Calendar sync" inline>
                <SecretInput label={`${name} calendar sync`} saved={person.calendarFeedUrl === undefined ? person.hasCalendarFeed === true : person.calendarFeedUrl !== ""} onCommit={(v) => apply((s, a) => setCalendarLink(s, id, v, a))} />
              </FormRow>
              <FormRow label="Schedule label" inline hint="What names their row on the Schedule. Blank, and they take no visits.">
                <CommitInput className="max-w-md" label={`${name} schedule label`} value={person.truck ?? ""} onCommit={(v) => apply((s, a) => setPersonText(s, id, "truck", v, a))} />
              </FormRow>
            </div>
          </details>
          {!own && <RemovePerson person={person} apply={apply} onBack={onBack} />}
        </div>
      </SectionCard>
    </div>
  )
}
