"use client"

import { useState } from "react"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Stack } from "@/components/ui/grid"
import { ChangeLog } from "@/components/blocks/ChangeLog"
import { DataGrid } from "@/components/blocks/DataGrid"
import type { GridCardSlots } from "@/components/blocks/DataGridCard"
import type { GridColumnDef } from "@/components/blocks/data-grid-table"
import { PersonAvatar } from "@/components/blocks/PersonAvatar"
import { SectionHeading } from "@/components/blocks/SectionHeading"
import { WEEKDAYS } from "@/lib/admin/calendar"
import { ROLE_WORDS, hoursOf, routePeople } from "@/lib/admin/people"
import type { Person } from "@/lib/admin/types"
import { clock12 } from "@/lib/booking/day-time"
import type { PlaceProvider } from "@/lib/places"
import { fixturePlaces } from "@/lib/places/fixture"
import type { PersonPhotoActions } from "../action-types"
import { PersonPage, type PeopleTimeOff } from "../person/PersonPage"
import type { SettingsState } from "../settings-model"
import { addPerson } from "../settings-people"
import type { Apply } from "./fields"

export type { PeopleTimeOff }

// Settings, People is a LIST, Jobber's Manage Team (docs/plans/2027-01-01-profile-and-company-settings-research.md): one row per person with their picture, and a
// row opens that person's page (`PersonPage`) in place, with "‹ People" back. Which person is open is state, as the open entry of Settings is. Add person
// puts a new person on the list and opens their page; Save makes them. A person who takes visits is a row on the Schedule and their initials wear their
// Schedule colour; one who does not (an office admin) is here and nowhere else. The edits are the same reducers and the same SaveBar as before.

const DAY_WORDS = { mon: "Mon", tue: "Tue", wed: "Wed", thu: "Thu", fri: "Fri", sat: "Sat", sun: "Sun" } as const
const days = (p: Person) => WEEKDAYS.filter((d) => p.workingDays.includes(d)).map((d) => DAY_WORDS[d]).join(", ") || "None"
const hours = (p: Person) => `${clock12(hoursOf(p).start)} to ${clock12(hoursOf(p).end)}`

type Row = Person & { colour?: number }

const COLUMNS: GridColumnDef<Row>[] = [
  {
    id: "name",
    accessorKey: "name",
    header: "Name",
    cell: ({ row }) => (
      <span className="inline-flex items-center gap-3 whitespace-nowrap">
        <PersonAvatar size="sm" name={row.original.name} photo={row.original.photo} colour={row.original.colour} />
        {row.original.name}
      </span>
    ),
  },
  { id: "role", accessorFn: (p) => ROLE_WORDS[p.role], header: "Role" },
  { id: "visits", accessorFn: (p) => (p.truck ? "Yes" : "No"), header: "Takes visits" },
  { id: "days", accessorFn: days, header: "Working days", enableSorting: false },
  { id: "hours", accessorFn: hours, header: "Hours", enableSorting: false },
  { id: "phone", accessorFn: (p) => p.phone ?? "", header: "Phone", enableSorting: false, cell: ({ row }) => <span className="whitespace-nowrap">{row.original.phone ?? ""}</span> },
]
const CARD: GridCardSlots = { title: "name", line: ["role", "phone"], when: ["days"] }
const rowId = (p: Row) => p.id

export interface PeopleProps {
  state: SettingsState
  apply: Apply
  timeOff?: PeopleTimeOff
  places?: PlaceProvider
  /** a person's page open on first render (their id): a link that arrives with one, a story */
  defaultOpen?: string
  /** the signed-in admin's own id: their page says "you" */
  meId?: string
  /** the photo buttons, for the people the server holds (`savedIds`) */
  photo?: PersonPhotoActions
  savedIds?: ReadonlySet<string>
  /** only the open person's page, with no list to go back to (the account menu's Profile) */
  only?: boolean
}

export function People({ state, apply, timeOff, places = fixturePlaces, defaultOpen, meId, photo, savedIds, only = false }: PeopleProps) {
  const { people } = state.settings
  const [openId, setOpenId] = useState<string | null>(defaultOpen ?? null)
  // Add person: the new person is the last of the list once the reducer has run; their page opens then.
  const [adding, setAdding] = useState<number | null>(null)
  if (adding !== null && people.length > adding) {
    setAdding(null)
    setOpenId(people[people.length - 1]!.id)
  }
  const onRoute = routePeople(people)
  const colourOf = (p: Person) => (p.truck ? onRoute.findIndex((x) => x.id === p.id) : undefined)
  const open = people.find((p) => p.id === openId)
  if (open)
    return <PersonPage key={open.id} person={open} apply={apply} places={places} timeOff={timeOff} own={open.id === meId} colour={colourOf(open)} photo={!savedIds || savedIds.has(open.id) ? photo : undefined} onBack={only ? undefined : () => setOpenId(null)} />
  return (
    <Stack gap="md" data-slot="people-list" role="region" aria-labelledby="people-list-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <Stack gap="xs" className="min-w-0">
          <SectionHeading level={2} id="people-list-title">
            People
          </SectionHeading>
          <p className="type-admin-meta text-muted-foreground">Who works here and how they are scheduled.</p>
        </Stack>
        <Button variant="outline" onClick={() => (setAdding(people.length), apply((s, a) => addPerson(s, a)))}>
          <Plus className="size-4" aria-hidden />
          Add person
        </Button>
      </div>
      <DataGrid
        columns={COLUMNS}
        data={people.map((p) => ({ ...p, colour: colourOf(p) }))}
        getRowId={rowId}
        toolbar={false}
        rowOpens
        onOpen={(p) => setOpenId(p.id)}
        card={CARD}
        emptyTitle="No people yet"
        emptyLine="Add a person who takes visits and the scheduler has someone to give visits to."
      />
      {state.changes.length > 0 && (
        <Stack gap="sm" role="region" aria-labelledby="settings-changes" className="pt-2">
          <SectionHeading id="settings-changes">Changes</SectionHeading>
          <ChangeLog changes={state.changes} />
        </Stack>
      )}
    </Stack>
  )
}
