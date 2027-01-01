"use client"

import { useState } from "react"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { FormRow } from "@/components/blocks/FormRow"
import { PageHeader } from "@/components/blocks/PageHeader"
import { SaveBar } from "@/components/blocks/SaveBar"
import { SectionCard } from "@/components/blocks/SectionCard"
import { TimeOffDialog, type TimeOffValue } from "@/components/blocks/TimeOffDialog"
import { TimeOffRequests } from "@/components/blocks/TimeOffRequests"
import { ToastProvider, useToast } from "@/components/blocks/Toast"
import type { TimeOffRequest } from "@/components/blocks/time-off-requests"
import { fixturePlaces } from "@/lib/places/fixture"
import type { PlaceProvider } from "@/lib/places"
import { ROLE_WORDS } from "@/lib/admin/people"
import type { PersonPhotoActions } from "../../action-types"
import { PersonHead } from "../../person/PersonHead"
import { StartPointField } from "../../settings-tabs/StartPointField"

// PROTOTYPE (Storybook only, nothing wired; docs/plans/2026-12-28-personal-settings-time-off-research.md). Profile: the signed-in person's own page,
// opened from the account menu's Profile row, for an admin and a tech alike. Theirs to change: name, phone, start point, time off. Role, Takes visits,
// working days, hours and the rest stay in Settings, People (Hannah, Dec 28 2026: "Only Ryan"). A tech's email is how they sign in, so they read it and
// an admin changes it. A tech's time off is a REQUEST an admin answers (Pending, Approved, Declined); pending blocks nothing on the Schedule. An
// admin's own time off is added at once, as today. Details and the start point save through the SaveBar, as Settings does; time off acts at once.
//
// Jan 1 2027 (docs/plans/2027-01-01-profile-and-company-settings-research.md): the page opens with who they are (`PersonHead`: their picture or initials, name
// and role line) and the photo acts at once. Live, this is a TECH's own page; an admin's Profile is the person page Settings, People opens (`PersonPage`).

export interface ProfilePerson {
  id: string
  name: string
  email: string
  phone: string
  startAddress: string
  role: "admin" | "tech"
  /** their picture's address; their initials without one */
  photo?: string | null
  /** on the Schedule, for the line under their name */
  takesVisits?: boolean
}

export interface ProfileScreenProps {
  me: ProfilePerson
  /** this person's time off: requests and what is approved */
  requests: readonly TimeOffRequest[]
  /** YYYY-MM-DD, the day a new request starts from */
  today: string
  places?: PlaceProvider
  /** the request dialog starts open (a story) */
  defaultAsking?: boolean
  /** the live page's writes; left out, the screen keeps its own copy (the prototype) */
  actions?: ProfileActions
}

export interface ProfileActions {
  /** only the fields that changed */
  save: (fields: Partial<Pick<ProfilePerson, "name" | "phone" | "email" | "startAddress">>) => Promise<{ ok: true } | { ok: false; message: string }>
  ask: (value: TimeOffValue) => Promise<{ ok: true } | { ok: false; message: string }>
  withdraw: (id: string) => Promise<{ ok: true } | { ok: false; message: string }>
  /** the photo buttons at the top of the page; it acts at once, as photos do */
  photo?: PersonPhotoActions
}

const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3))
const FIELDS = ["name", "phone", "email", "startAddress"] as const
const FIELDS_CHANGED = (a: ProfilePerson, b: ProfilePerson) => FIELDS.some((f) => a[f] !== b[f]) || a.photo !== b.photo
const FIELD_WORDS: Record<(typeof FIELDS)[number], string> = { name: "Name", phone: "Phone", email: "Email", startAddress: "Start point" }

export function ProfileScreen(props: ProfileScreenProps) {
  return (
    <ToastProvider>
      <Profile {...props} />
    </ToastProvider>
  )
}

function Profile({ me, requests: initial, today, places = fixturePlaces, defaultAsking = false, actions }: ProfileScreenProps) {
  const tech = me.role === "tech"
  const toast = useToast()
  const [saved, setSaved] = useState(me)
  const [draft, setDraft] = useState(me)
  const [message, setMessage] = useState("")
  const [held, setRequests] = useState(initial)
  // live, the page reads them again after every write
  const requests = actions ? initial : held
  const [seen, setSeen] = useState(me)
  const [failed, setFailed] = useState(false)
  // live, what the server holds after a save replaces what the screen holds
  if (actions && FIELDS_CHANGED(me, seen)) {
    setSeen(me)
    setSaved(me)
    setDraft(me)
  }
  const [asking, setAsking] = useState(defaultAsking)
  const changed = FIELDS.filter((f) => draft[f].trim() !== saved[f].trim())
  const problems = draft.name.trim() ? [] : ["Name cannot be empty."]
  const set = (field: (typeof FIELDS)[number], value: string) => {
    setMessage("")
    setDraft((d) => ({ ...d, [field]: value }))
  }
  const add = async (v: TimeOffValue) => {
    if (actions) {
      const out = await actions.ask(v)
      return toast(!out.ok ? out.message : tech ? "Request sent" : "Time off added")
    }
    const request: TimeOffRequest = {
      id: `req-${requests.length + 1}-${v.from}`,
      personId: me.id,
      personName: me.name,
      from: v.from,
      to: v.to || v.from,
      start: v.allDay ? null : minutes(v.startTime),
      end: v.allDay ? null : minutes(v.endTime),
      note: v.note.trim(),
      state: tech ? "pending" : "approved",
    }
    setRequests((list) => [...list, request])
    toast(tech ? "Request sent" : "Time off added")
  }
  const remove = async (r: TimeOffRequest) => {
    if (actions) {
      const out = await actions.withdraw(r.id)
      return toast(!out.ok ? out.message : r.state === "pending" ? "Request withdrawn" : "Time off removed")
    }
    setRequests((list) => list.filter((x) => x.id !== r.id))
    toast(r.state === "pending" ? "Request withdrawn" : "Time off removed")
  }
  return (
    <div data-slot="profile-screen" className="space-y-6">
      <PageHeader title="Profile" />
      <div className="flex max-w-3xl flex-col gap-4">
        <PersonHead personId={me.id} name={saved.name} line={`${ROLE_WORDS[me.role]}${me.takesVisits === undefined ? "" : me.takesVisits ? ", takes visits" : ", takes no visits"}`} photo={me.photo} actions={actions?.photo} />
        <SectionCard title="Your details" id="profile-details">
          <div className="flex flex-col gap-4">
            <FormRow label="Name" inline htmlFor="profile-name">
              <Input id="profile-name" value={draft.name} onChange={(e) => set("name", e.target.value)} autoComplete="name" className="max-w-md" />
            </FormRow>
            <FormRow label="Phone" inline htmlFor="profile-phone">
              <Input id="profile-phone" type="tel" value={draft.phone} onChange={(e) => set("phone", e.target.value)} autoComplete="tel" className="max-w-md" />
            </FormRow>
            <FormRow label="Email" inline htmlFor="profile-email" hint={tech ? "How you sign in. An admin changes it." : "How you sign in"}>
              <Input id="profile-email" type="email" value={draft.email} onChange={(e) => set("email", e.target.value)} readOnly={tech} aria-readonly={tech} autoComplete="email" className={tech ? "max-w-md bg-stone text-muted-foreground" : "max-w-md"} />
            </FormRow>
          </div>
        </SectionCard>
        <SectionCard title="Start point" id="profile-start">
          <FormRow label="Start point" hideLabel hint="Where your day starts. The Schedule counts the drive from here.">
            <StartPointField name={draft.name || "Your"} value={draft.startAddress} provider={places} onCommit={(v) => set("startAddress", v)} />
          </FormRow>
        </SectionCard>
        <SectionCard
          title="Time off"
          id="profile-time-off"
          action={
            <Button type="button" variant="outline" size="sm" onClick={() => setAsking(true)}>
              <Plus className="size-4" aria-hidden />
              {tech ? "Request time off" : "Add time off"}
            </Button>
          }
        >
          <div className="flex flex-col gap-2">
            {tech && <p className="type-admin-meta text-muted-foreground">A request goes to an admin. Nothing is blocked on the Schedule until it is approved.</p>}
            <TimeOffRequests list={requests} audience="mine" onRemove={remove} none="None" />
          </div>
        </SectionCard>
      </div>
      {asking && (
        <TimeOffDialog
          open
          hidePerson
          onOpenChange={setAsking}
          people={[{ id: me.id, name: me.name }]}
          initial={{ personId: me.id, allDay: true, from: today, to: today, startTime: "12:00", endTime: "14:00", note: "" }}
          saveLabel={tech ? "Request time off" : "Add time off"}
          title={tech ? "Request time off" : "Time off"}
          noteHint={tech ? null : "Staff only"}
          onSave={add}
        />
      )}
      <SaveBar
        count={changed.length}
        lines={changed.map((f) => `${FIELD_WORDS[f]} from ${saved[f] || "None"} to ${draft[f].trim() || "None"}`)}
        problems={changed.length ? problems : []}
        message={message}
        failed={failed}
        onDiscard={() => {
          setDraft(saved)
          setFailed(false)
          setMessage("")
        }}
        onSave={async () => {
          if (actions) {
            const out = await actions.save(Object.fromEntries(changed.map((f) => [f, draft[f]])))
            setFailed(!out.ok)
            if (!out.ok) return setMessage(out.message)
          }
          setSaved(draft)
          setMessage("Saved just now")
        }}
      />
    </div>
  )
}
