"use client"

import { useState, useTransition } from "react"
import { Button } from "@/components/ui/button"
import { Stack } from "@/components/ui/grid"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { SaveBar } from "@/components/blocks/SaveBar"
import { cn } from "@/lib/utils"
import { PageHeader } from "@/components/blocks/PageHeader"
import type { AdminData, ServiceItem } from "@/lib/admin/types"
import { DEFAULT_BILLING, DEFAULT_SEASON_PASS } from "@/lib/settings/defaults"
import { DEFAULT_CHANGE_ONLINE } from "@/lib/portal/change-day"
import { SERVICE_LIST } from "@/lib/services"
import { checklistFor } from "@/lib/checklists"
import type { Outcome, PersonPhotoActions, TimeOffActions } from "./action-types"
import { useTimeOffAnswer } from "./use-time-off-answer"
import { peopleTimeOffOf } from "./settings-time-off"
import { SAMPLE_KEYS, createKey, type Actor, type ApiKey, type ApiScope, type SettingsState } from "./settings-model"
import { Billing } from "./settings-tabs/Billing"
import { Company } from "./settings-tabs/Company"
import { ServiceArea } from "./settings-tabs/ServiceArea"
import { ApiKeys } from "./settings-tabs/ApiKeys"
import { messageProblems } from "./settings-messages"
import { Messages } from "./settings-tabs/Messages"
import { People, type PeopleTimeOff } from "./settings-tabs/People"
import { googlePlaces } from "@/lib/places/google"
import { fixturePlaces } from "@/lib/places/fixture"
import { peopleProblems } from "./settings-people"
import { Services, type ServicesRemove } from "./settings-tabs/Services"
import type { Apply } from "./settings-tabs/fields"
import { changeWords, pendingLines } from "./settings-tabs/change-words"
import { changesOfEntry, type ChangeEntry } from "./settings-tabs/change-entry"
import { groupServices } from "./settings-services"

// Where Ryan and Hannah set the rules the scheduler and the messages follow:
// the people, the services, billing, the customer messages, the API keys, the company's own details (Company settings, Dec 18 2026) and the ZIP codes served (Service area) (step 6 took the Areas and
// Capacity and windows tabs off the screen; their columns stay in the database until the engine step).
// The five entries are a list at the left (on a phone a list that drills into one entry, with a way
// back). Every edit goes through a reducer that also writes the change log; nothing saves while typing:
// the first change shows the SaveBar with the count of changed fields, Discard and Save. Client
// because the entry, the edits and the saved line are state; Save only logs in the prototype. The
// route's page.tsx supplies `data` and `today`; the log's times count up from `today` so a render
// is the same each time.

export type SettingsTab = "people" | "services" | "billing" | "messages" | "keys" | "company" | "serviceArea"

export interface SettingsScreenProps {
  data: AdminData
  /** ISO datetime the first new change is stamped with */
  today: string
  /** the tab open on first render; for the catalog, since the prototype has no URL state */
  defaultTab?: SettingsTab
  /** who the changes are logged as */
  who?: string
  /** the keys the API holds; the catalog's sample keys when absent */
  keys?: ApiKey[]
  /** a tech reads the settings and changes nothing: the fields are disabled and there is no Save */
  readOnly?: boolean
  /** Save and the key buttons; server actions in the app. Without them the screen only edits locally, as in the catalog. */
  actions?: SettingsActions
  /** People's Time off rows, when a host builds them itself (the prototype's walkthrough: the calendar's own store) */
  timeOff?: PeopleTimeOff
  /** the live time off: Add and Remove, server actions in the app. The rows come from `data.timeOff`. Without them (and without `timeOff`) People draws no Time off row. */
  timeOffActions?: TimeOffActions
  /** where People's Start point type-ahead asks: Google Places behind /api/places on the live page, the fixture addresses in the catalog */
  places?: "google" | "fixture"
  /** People: a person's page open on first render (their id); a link that arrives with `?person=`, a story */
  defaultPerson?: string
  /** the signed-in admin's own person id: their page says "you" */
  meId?: string
  /** the photo buttons on a person's page; server actions in the app */
  photoActions?: PersonPhotoActions
  /** the account menu's Profile for an admin: only this person's page (their own) under the title Profile, with the same Save; no list of entries */
  profileOf?: string
  /** Services: the service open on first render (its first row's key); for the catalog */
  defaultService?: string
}

export interface SettingsActions {
  /** `seen` is what the page was read with, so Save writes only what this screen changed and never an old value over somebody else's change */
  save: (settings: AdminData["settings"], services?: ServiceItem[], seen?: { settings: AdminData["settings"]; services?: ServiceItem[] }) => Promise<Outcome>
  createKey: (name: string, scopes: ApiScope[]) => Promise<Outcome<{ key: string }>>
  revokeKey: (keyId: string) => Promise<Outcome>
  /** Remove a service, at once (not part of Save): the rows of one service by id. The API deletes one nothing has used and keeps a used one as Not offered; `deleted` says which. */
  removeService?: (ids: string[]) => Promise<Outcome<{ deleted: boolean }>>
}

const TABS: { value: SettingsTab; label: string }[] = [
  { value: "people", label: "People" },
  { value: "services", label: "Services" },
  { value: "billing", label: "Billing" },
  { value: "messages", label: "Messages" },
  { value: "keys", label: "API keys" },
  { value: "company", label: "Company settings" },
  { value: "serviceArea", label: "Service area" },
]

export function SettingsScreen({ data, today, defaultTab, who = "Hannah", keys, readOnly = false, actions, timeOff: given, timeOffActions, places = "fixture", defaultService, defaultPerson, meId, photoActions, profileOf }: SettingsScreenProps) {
  // The fixtures carry no billing settings: they read the defaults, as an organization that never saved the tab does.
  const fresh = (): SettingsState => ({ settings: { ...data.settings, billing: data.settings.billing ?? DEFAULT_BILLING, seasonPass: data.settings.seasonPass ?? DEFAULT_SEASON_PASS, changeOnline: data.settings.changeOnline ?? DEFAULT_CHANGE_ONLINE }, changes: data.settingsChanges, keys: keys ?? SAMPLE_KEYS,
    // the live data carries each service's checklist (the saved template, else the default); the catalogue's fixtures carry the default
    services: (data.services ?? SERVICE_LIST).map((s) => ({ ...s, checklist: s.checklist ?? checklistFor(s) })) })
  const [state, setState] = useState<SettingsState>(fresh)
  // How many log lines were there when the screen last matched the server: the lines after them are the unsaved changes.
  const [baseline, setBaseline] = useState(data.settingsChanges.length)
  const [seen, setSeen] = useState({ settings: data.settings, keys, services: data.services })
  // What Save last wrote, until the page is read again: the next Save is compared with it, so an edit put back after a Save is still written when the refresh is slow.
  const [written, setWritten] = useState<{ settings: AdminData["settings"]; services?: ServiceItem[] } | null>(null)
  const [pending, start] = useTransition()
  const [message, setMessage] = useState("")
  const [failed, setFailed] = useState(false)
  // null: on a phone the list of entries; from a laptop up the first entry is open either way.
  const [tab, setTab] = useState<SettingsTab | null>(defaultTab ?? (defaultPerson ? "people" : null))
  // A refreshed page replaces what the screen holds, except edits waiting for Save (time off, a key and a refused Save refresh it too). Nothing is taken in while a Save is on its way.
  if (!pending && (data.settings !== seen.settings || keys !== seen.keys || data.services !== seen.services)) {
    setSeen({ settings: data.settings, keys, services: data.services })
    const edits = state.changes.slice(baseline).filter((c) => c.field !== "API keys")
    const base = written ?? { settings: seen.settings, services: seen.services }
    // A Save that stopped halfway may already have made a row the screen still holds as new: keeping it would make it twice, so the server's page wins.
    const isNewTo = (rows: readonly { id?: string }[], id: string | undefined) => !id || !rows.some((r) => r.id === id)
    const madeHalfway =
      (data.settings.people.some((p) => isNewTo(base.settings.people, p.id)) && state.settings.people.some((p) => isNewTo(base.settings.people, p.id))) ||
      ((data.services ?? []).some((x) => isNewTo(base.services ?? [], x.id)) && state.services.some((x) => isNewTo(base.services ?? [], x.id)))
    if (edits.length && !madeHalfway) {
      setWritten(base)
      setState({ ...state, keys: fresh().keys, changes: [...data.settingsChanges, ...edits] })
    } else {
      setWritten(null) // the next Save compares with the new page
      setState(fresh())
    }
    setBaseline(data.settingsChanges.length)
  }
  const actorFor = (s: SettingsState): Actor => ({ who, at: new Date(Date.parse(today) + s.changes.length * 1000).toISOString() })

  const apply: Apply = (change) => {
    setMessage("")
    setState((s) => change(s, actorFor(s)))
  }
  const onCreate = (name: string, scopes: ApiScope[]): string | null | Promise<string | null> => {
    if (actions)
      return actions.createKey(name, scopes).then((out) => {
        if (out.ok) return out.data.key
        setFailed(true)
        setMessage(out.message)
        return null
      })
    const made = createKey(state, name, scopes, actorFor(state))
    if (!made) return null
    setState(made.state)
    return made.secret
  }
  const onRevoke = (keyId: string) => {
    if (!actions) return
    start(async () => {
      const out = await actions.revokeKey(keyId)
      if (out.ok) return
      setFailed(true)
      setMessage(out.message)
      setState(fresh())
    })
  }
  // Keys are created and revoked at once, not by Save, so their log lines are never "unsaved".
  const waiting = state.changes.slice(baseline).filter((c) => c.field !== "API keys")
  const lines = pendingLines(waiting)
  const unsaved = lines.length
  // The log holds what is saved, in words; the edits Save has not written yet are listed in the SaveBar instead.
  const savedChanges = state.changes.filter((c, i) => i < baseline || c.field === "API keys")
  // Each entry lists its own changes and no other entry's (`entryOfChange` reads the line; the row has no column for it).
  const names = { people: state.settings.people.map((p) => p.name), services: [...state.services.map((s) => s.name), ...groupServices(state.services).map((g) => g.name)] }
  const shownFor = (entry: ChangeEntry): SettingsState => ({ ...state, changes: changesOfEntry(savedChanges, entry, names).map(changeWords) })
  const problems = [...peopleProblems(state.settings), ...messageProblems(state.settings)]
  const discard = () => {
    setState(fresh())
    setBaseline(data.settingsChanges.length)
    setMessage("")
  }
  const save = () => {
    if (!actions) {
      console.info("save settings", state.settings)
      setBaseline(state.changes.length)
      setFailed(false)
      return setMessage("Saved just now")
    }
    start(async () => {
      const sent = { settings: state.settings, services: state.services }
      const out = await actions.save(sent.settings, sent.services, written ?? { settings: seen.settings, services: seen.services })
      setFailed(!out.ok)
      if (out.ok) {
        setBaseline(state.changes.length)
        setWritten(sent)
      }
      setMessage(out.ok ? "Saved just now" : out.message)
    })
  }
  // Time off acts at once, like a key (it is not part of Save): Add and Remove call the actions, the page refreshes with what the API holds, and a refusal, or the visits already
  // inside the time off ("2 visits are inside this time. They stay where they are."), shows in the bar.
  const requests = useTimeOffAnswer(timeOffActions?.answer)
  const timeOff = given ?? (timeOffActions ? peopleTimeOffOf(data, today, timeOffActions, requests.review, (bad, words) => (setFailed(bad), setMessage(words))) : undefined)
  // Remove a service acts at once, like a key: the page then reads the services again, and the bar says whether it was deleted or kept as Not offered.
  const removeService: ServicesRemove | undefined = actions?.removeService
    ? {
        unsaved: unsaved > 0,
        run: async (group) => {
          const out = await actions.removeService!(group.rows.map((r) => r.id).filter((id): id is string => Boolean(id)))
          setFailed(!out.ok)
          if (!out.ok) return { ok: false, message: out.message }
          setMessage(out.data.deleted ? `${group.name} deleted.` : `${group.name} has been used, so it is kept and set to Not offered.`)
          return { ok: true }
        },
      }
    : undefined
  const savedIds = new Set(data.settings.people.map((p) => p.id))
  const people = <People key={profileOf ?? "list"} state={shownFor("people")} apply={apply} timeOff={timeOff} places={places === "google" ? googlePlaces : fixturePlaces} defaultOpen={profileOf ?? defaultPerson} meId={profileOf ?? meId} photo={photoActions} savedIds={savedIds} only={Boolean(profileOf)} />
  const bar = !readOnly && <SaveBar count={unsaved} lines={lines} problems={problems} pending={pending} message={message} failed={failed} onSave={save} onDiscard={discard} />
  if (profileOf)
    return (
      <Stack data-slot="profile-screen">
        <PageHeader title="Profile" />
        {requests.dialog}
        {people}
        {bar}
      </Stack>
    )
  const open = tab ?? "people"
  const label = TABS.find((x) => x.value === open)!.label

  return (
    <div data-slot="settings-screen" className="space-y-6">
      {requests.dialog}
      <PageHeader title="Settings" context={readOnly ? "You can read the settings. A manager changes them." : "Applies to new openings only. Booked visits don't move."} />
      <Tabs value={open} onValueChange={(v) => setTab(v as SettingsTab)} orientation="vertical" className="flex-col gap-6 md:flex-row md:items-start md:gap-8">
        <TabsList
          variant="line"
          aria-label="Settings sections"
          className={cn("w-full gap-0 rounded-lg border border-border bg-card p-0 md:sticky md:top-20 md:w-52 md:shrink-0 md:border-0 md:bg-transparent", tab !== null && "max-md:hidden")}
        >
          {TABS.map((x) => (
            <TabsTrigger
              key={x.value}
              value={x.value}
              // Radix fires onValueChange only for a new value; on a phone the already-selected first entry must still drill in.
              onClick={() => setTab(x.value)}
              className="h-14 flex-none justify-between rounded-none border-b border-border px-4 type-ui-body last:border-b-0 data-[state=active]:font-semibold md:h-10 md:justify-start md:rounded-lg md:border-0 md:px-3 md:type-ui-small md:data-[state=active]:bg-stone"
            >
              {x.label}
              <ChevronRight className="size-4 text-muted-foreground md:hidden" aria-hidden />
            </TabsTrigger>
          ))}
        </TabsList>
        <div className={cn("min-w-0 flex-1 space-y-4", tab === null && "max-md:hidden")}>
          <Button variant="ghost" size="sm" className="-ml-2 md:hidden" onClick={() => setTab(null)} aria-label={`Back to Settings from ${label}`}>
            <ChevronLeft className="size-4" aria-hidden />
            Settings
          </Button>
          <TabsContent value="people">
            <fieldset disabled={readOnly} className="min-w-0">
              {people}
            </fieldset>
          </TabsContent>
          <TabsContent value="services">
            {/* no disabled fieldset here: a tech still opens a service to read it; the entry disables its own controls */}
            <Services state={shownFor("services")} apply={apply} remove={removeService} readOnly={readOnly} defaultOpen={defaultService} />
          </TabsContent>
          <TabsContent value="billing">
            <fieldset disabled={readOnly} className="min-w-0">
              <Billing state={shownFor("billing")} apply={apply} />
            </fieldset>
          </TabsContent>
          <TabsContent value="messages">
            <fieldset disabled={readOnly} className="min-w-0">
              <Messages state={shownFor("messages")} apply={apply} data={{ ...data, settings: state.settings }} />
            </fieldset>
          </TabsContent>
          <TabsContent value="company">
            <fieldset disabled={readOnly} className="min-w-0">
              <Company state={shownFor("company")} apply={apply} />
            </fieldset>
          </TabsContent>
          <TabsContent value="serviceArea">
            <fieldset disabled={readOnly} className="min-w-0">
              <ServiceArea state={shownFor("serviceArea")} apply={apply} />
            </fieldset>
          </TabsContent>
          <TabsContent value="keys">
            <fieldset disabled={readOnly} className="min-w-0">
              <ApiKeys state={shownFor("keys")} apply={apply} onCreate={onCreate} onRevoke={onRevoke} />
            </fieldset>
          </TabsContent>
          {bar}
        </div>
      </Tabs>
    </div>
  )
}
