"use client"

import { useMemo, useState } from "react"
import { Notice } from "@/components/blocks/Notice"
import { TextLink } from "@/components/blocks/TextLink"
import { checklistItems } from "@/components/blocks/Checklist"
import { SectionCard } from "@/components/blocks/SectionCard"
import { MessageTable } from "@/components/blocks/MessageTable"
import { NotesAndHistory, type NoteOutcome } from "@/components/blocks/NotesAndHistory"
import type { Person } from "@/lib/admin/types"
import type { TimelineLine } from "@/lib/events/timeline"
import type { PhotoItem } from "@/lib/photos/types"
import type { AddPhotoResult } from "@/lib/photos/upload"
import { formatPhone } from "@/lib/format/contact"
import { ChecklistRows, ContactActions, FieldChip, FieldHeader, FactList, GateCodeCallout, PhotoStrip, PinnedBar } from "@/components/blocks/field"
import { MessageDialog } from "../design/MessageDialog"
import { PageLines } from "../design/PageLines"
import { changeLines, linesRule, linesTotal, type LineChange, type PageLine } from "../design/record-page-model"
import type { VisitActions } from "../visit-actions-types"
import { visitBar } from "../visit-bar-model"
import { VisitFooter } from "../VisitFooter"
import { visitFooter } from "../visit-collect-model"
import { cardOf, rowState, yardFacts } from "./field-view"
import { confirmFactsOf, factsOfStop } from "./field-facts"
import { fieldBar } from "./field-bar"
import type { FieldStop } from "./field-model"
import { FieldShell } from "./FieldShell"
import { FieldOnMyWay } from "./FieldOnMyWay"
import { EditPropertyDialog } from "./EditPropertyDialog"

// "I'm here": one visit for the person at the curb (research, jobs 1 to 5; Storybook only). The street is the title; then the way in as one calm callout, Directions, Call and Send a message (the office's logged dialog), the
// customer and the job as the two links to their pages, what is included as the office's lines (add, edit or cancel one: the price is changed on the spot), the checklist, the photos, the yard's facts with Edit property, the messages and
// Notes and history. The pinned bar is the office's own footer (`visitBar` through `VisitFooter`): On my way, then Mark done; Move, Not done, Edit, Cancel visit, Undo done and Refund where the office has them. A visit done and unpaid
// says Collect, and Mark done opens "How is this paid?".

type Answer = { ok: true } | { ok: false; message: string }
type Phase = "before" | "sent" | "working"

export interface AtVisitScreenProps {
  stop: FieldStop
  /** the signed-in person's first name: who is coming, in On my way's text */
  who?: string
  /** the Mountain day the app is on; the stop's own day when left out */
  today?: string
  people?: Person[]
  /** the visit's story, newest first (its events and messages); the visit's own timeline when left out */
  history?: TimelineLine[]
  photos?: PhotoItem[]
  onMyWaySent?: boolean
  onBack?: () => void
  /** where Back goes, in that screen's name ("Schedule" in the app) */
  backLabel?: string
  /** the office's actions (the walk answers them in memory); without them the buttons only log */
  actions?: VisitActions
  /** `notify` false is "Start without notifying" */
  onMyWay?: (notify: boolean) => Promise<Answer>
  onMarkDone?: () => void
  /** Collect on a visit done and unpaid */
  onCollect?: () => void
  onAddPhoto?: (file: File) => Promise<AddPhotoResult>
  onNote?: (text: string) => Promise<Answer>
  /** the lines changed the price */
  onPrice?: (price: number) => void
  onOpenCustomer?: () => void
  onOpenJob?: () => void
  /** the Not done flow is the office's own dialog (`NotDoneDialog`, one model in `not-done-flow.ts`); false hides it */
  notDone?: boolean
  /** Not done's "Later" was written: the visit left the day for Unscheduled */
  onNotDoneLater?: () => void
  /** start in this phase (a story) */
  initialPhase?: Phase
}

const ok = async (): Promise<Answer> => ({ ok: true })

export function AtVisitScreen({ stop, who = "Ryan", today, people = [], history, photos = [], onMyWaySent = false, onBack, actions, onMyWay = ok, onMarkDone, onCollect, onAddPhoto, onNote = ok, onPrice, onOpenCustomer, onOpenJob, initialPhase, notDone: notDoneOn = true, onNotDoneLater, backLabel = "Today" }: AtVisitScreenProps) {
  const [phase, setPhase] = useState<Phase>(initialPhase ?? (onMyWaySent ? "sent" : "before"))
  const [asking, setAsking] = useState(false)
  const [messaging, setMessaging] = useState(false)
  const [property, setProperty] = useState(false)
  const [mine, setMine] = useState<TimelineLine[]>([])
  const [steps, setSteps] = useState(() => checklistItems(stop.checklist ?? [], 0, stop.id))
  const [added, setAdded] = useState(photos.map((p) => ({ id: p.id, url: p.url, alt: "Visit photo" })))
  const [error, setError] = useState("")
  const [lines, setLines] = useState<PageLine[]>(() => [{ id: `line-${stop.id}`, name: stop.service, description: stop.included, quantity: 1, unitPrice: stop.price }])
  const day = today ?? stop.day
  const facts = useMemo(() => factsOfStop({ ...stop, price: linesTotal(lines) }, day, lines), [stop, lines, day])
  // a tech does every action an admin does (docs/ROLES.md, Dec 1 2026), Refund included
  const plan = visitFooter(facts, "all")
  const whole = fieldBar(visitBar(facts, plan, "all", day), phase !== "before" || stop.done, notDoneOn)
  // the visit is its job's page in the field (a one-visit job): nothing links to the page it is on, so Open job is offered only when a host has another page for it
  const bar = onOpenJob ? whole : { ...whole, primary: whole.primary === "open-job" ? undefined : whole.primary, more: whole.more.filter((id) => id !== "open-job"), secondary: whole.secondary.filter((id) => id !== "open-job") }
  const card = cardOf(stop)
  const way = [stop.yard?.mustBeHome ? "Must be home." : "", stop.yard?.accessNote ?? ""].filter(Boolean).join(" ")
  const state = stop.done ? rowState(stop, false) : undefined
  const paid = facts.visit.payments?.reduce((sum, p) => sum + p.amount, 0) ?? 0
  const rule = linesRule({ isPass: stop.isPass, canceled: false, total: linesTotal(lines), owed: Math.max(0, linesTotal(lines) - paid) })
  const change = (c: LineChange) => {
    const next = changeLines(lines, c)
    setLines(next)
    onPrice?.(linesTotal(next))
  }
  const yard = yardFacts(stop)
  const jobName = stop.isPass ? `Season Pass ${stop.day.slice(0, 4)}` : stop.service
  const confirm = confirmFactsOf(stop, facts, who)
  const addNote = async (text: string): Promise<NoteOutcome> => {
    const out = await onNote(text)
    if (!out.ok) return out
    const line: TimelineLine = { id: `note-${mine.length + 1}`, at: new Date().toISOString(), actor: who, what: text, kind: "event", note: text }
    setMine((m) => [line, ...m])
    return { ok: true, line }
  }
  return (
    <FieldShell
      header={<FieldHeader title={stop.street} line={<>{onOpenCustomer ? <TextLink touch="inline" underline="hover" weight="medium" onClick={onOpenCustomer} className="-my-3.5 inline-flex min-h-12 items-center">{stop.customer}</TextLink> : stop.customer}{` · ${stop.isPass ? `${jobName} · ` : ""}${stop.service}`}</>} back={onBack ? { label: backLabel, onBack } : undefined} status={state ? <FieldChip tone={state.tone}>{state.label}</FieldChip> : <FieldChip tone="info">{phase !== "before" ? "Active" : stop.window}</FieldChip>} />}
      bar={
        (bar.primary || bar.secondary.length > 0 || bar.more.length > 0 || bar.destructive) && (
          <PinnedBar>
            <VisitFooter
              facts={facts}
              people={people}
              plan={plan}
              bar={bar}
              today={day}
              visitDay={stop.day}
              actions={actions}
              destructiveInMenu
              collecting={false}
              settled={false}
              onCollect={() => onCollect?.()}
              onMarkedDone={() => onMarkDone?.()}
              onLeaveCollect={() => undefined}
              onNotDoneLater={onNotDoneLater}
              intercept={{ "on-my-way": () => setAsking(true), text: () => setMessaging(true), ...(onOpenJob ? { "open-job": onOpenJob } : {}) }}
            />
          </PinnedBar>
        )
      }
    >
      <GateCodeCallout code={card.gateCode} note={way} />
      <ContactActions directionsHref={card.directionsHref} callHref={card.callHref} textHref={card.textHref} onText={() => setMessaging(true)} street={card.street} firstName={card.firstName} />
      <PageLines lines={lines} paid={paid} rule={rule} onChange={change} />
      {steps.length > 0 && (
        <SectionCard title={`Checklist · ${steps.filter((x) => x.done).length} of ${steps.length}`} id="field-steps" flush>
          <ChecklistRows bare label="Checklist" items={steps} onChange={(id, done) => setSteps((all) => all.map((s) => (s.id === id ? { ...s, done } : s)))} />
        </SectionCard>
      )}
      <SectionCard title="Photos" id="field-photos">
        <PhotoStrip
          className="[&>ul]:-mx-5 [&>ul]:px-5"
          photos={added}
          error={error}
          onAdd={async (file) => {
            const out = onAddPhoto ? await onAddPhoto(file) : undefined
            if (out && !out.ok) return setError(out.message ?? "Upload failed. Try again.")
            setError("")
            setAdded((a) => [...a, { id: out?.ok ? out.photo.id : file.name, url: out?.ok ? out.photo.url : URL.createObjectURL(file), alt: "Visit photo" }])
          }}
        />
      </SectionCard>
      {facts.messages.length > 0 && (
        <SectionCard title="Messages" id="messages-h">
          <MessageTable messages={facts.messages} to={{ sms: formatPhone(stop.phone ?? ""), email: facts.client?.email ?? "" }} toolbar={false} compact />
        </SectionCard>
      )}
      <SectionCard title="Notes and history" id="notes-h">
        <NotesAndHistory bare lines={[...mine, ...(history ?? facts.visit.timeline ?? [])]} onAddNote={addNote} now={new Date(`${day}T20:00:00Z`)} />
      </SectionCard>
      <SectionCard title="Property" id="field-property" flush action={<TextLink onClick={() => setProperty(true)} weight="medium" aria-label="Edit property" className="min-h-12">Edit</TextLink>}>
        {yard.length > 0 ? <FactList bare facts={yard} /> : <p className="px-5 py-4 type-admin-body text-muted-foreground">Not set</p>}
      </SectionCard>
      <FieldOnMyWay open={asking} onOpenChange={setAsking} facts={confirm} onConfirm={async (notify) => ((await onMyWay(notify)).ok && (setPhase("sent"), setAsking(false)), { ok: true as const })} />
      {messaging && <MessageDialog facts={confirm} onClose={() => setMessaging(false)} onSend={(m) => void actions?.sendText(facts.visit.clientId, stop.id, m.body)} />}
      {property && <EditPropertyDialog propertyId={`property-${facts.visit.clientId}`} yard={stop.yard ?? { mustBeHome: false }} actions={actions} onClose={() => setProperty(false)} />}
      {stop.done && !state && <Notice tone="success">Done</Notice>}
    </FieldShell>
  )
}
