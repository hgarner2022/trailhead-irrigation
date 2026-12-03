"use client"

import { useEffect, useMemo, useState } from "react"
import { Notice } from "@/components/blocks/Notice"
import { TextLink } from "@/components/blocks/TextLink"
import { checklistItems } from "@/components/blocks/Checklist"
import { SectionCard } from "@/components/blocks/SectionCard"
import { money } from "@/lib/admin/format"
import { MessageTable } from "@/components/blocks/MessageTable"
import { NotesAndHistory, type NoteOutcome } from "@/components/blocks/NotesAndHistory"
import type { Person } from "@/lib/admin/types"
import type { TimelineLine } from "@/lib/events/timeline"
import type { PhotoItem } from "@/lib/photos/types"
import type { AddPhotoResult } from "@/lib/photos/upload"
import { formatPhone } from "@/lib/format/contact"
import { ChecklistRows, ContactActions, FieldChip, FieldHeader, GateCodeCallout, OfflineBanner, PhotoStrip, PinnedBar } from "@/components/blocks/field"
import { useUndoToast } from "@/components/blocks/UndoToast"
import { MessageDialog } from "../design/MessageDialog"
import { PageLines } from "../design/PageLines"
import { changeLines, linesRule, linesTotal, type LineChange, type PageLine } from "../design/record-page-model"
import type { VisitActions } from "../visit-actions-types"
import { visitBar } from "../visit-bar-model"
import { VisitFooter } from "../VisitFooter"
import { visitFooter } from "../visit-collect-model"
import { cardOf, rowState } from "./field-view"
import { confirmFactsOf, factsOfStop } from "./field-facts"
import { fieldBar } from "./field-bar"
import type { FieldStop } from "./field-model"
import { FieldShell } from "./FieldShell"
import { FieldNotDone } from "./FieldNotDone"
import { FieldMove } from "./FieldMove"
import { FoldCard, StopYard } from "./StopYard"
import { SellAtDoor } from "./SellAtDoor"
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
  /** Undo on the On my way line was pressed: the text is stopped */
  onMyWayUndo?: () => void
  /** no signal: the banner, and On my way waits to send (the chip says so; it never says sent before it is) */
  offline?: { waiting: number }
  /** Ryan: Move or reassign offers a person row first (Me, then each person) */
  canReassign?: boolean
  /** Text opens the customer's one thread (the Inbox's) instead of a dialog of its own */
  onOpenThread?: () => void
  /** whose stop this is when it is not the signed-in person's ("Aaron"): said under the title */
  ownedBy?: string
  /** selling at the door: the office's New job and New quote, prefilled with this customer */
  onNewJob?: () => void
  onNewQuote?: () => void
}

const ok = async (): Promise<Answer> => ({ ok: true })

export function AtVisitScreen({ stop, who = "Ryan", today, people = [], history, photos = [], onMyWaySent = false, onBack, actions, onMyWay = ok, onMarkDone, onCollect, onAddPhoto, onNote = ok, onPrice, onOpenCustomer, onOpenJob, initialPhase, notDone: notDoneOn = true, onNotDoneLater, backLabel = "Today", onMyWayUndo, ownedBy, onNewJob, onNewQuote, onOpenThread, canReassign, offline }: AtVisitScreenProps) {
  const [phase, setPhase] = useState<Phase>(initialPhase ?? (onMyWaySent ? "sent" : "before"))
  const [notDoneOpen, setNotDoneOpen] = useState(false)
  const [moveOpen, setMoveOpen] = useState(false)
  const toast = useUndoToast()
  // Undo on the On my way line (or anything that takes the text back) puts the stop back before it started
  useEffect(() => void (!onMyWaySent && !initialPhase && setPhase((p) => (p === "sent" ? "before" : p))), [onMyWaySent, initialPhase])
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
    const jobName = stop.isPass ? `Season Pass ${stop.day.slice(0, 4)}` : stop.service
  const confirm = confirmFactsOf(stop, facts, who)
  // On my way acts at once: the text goes, the line at the bottom offers Undo for ten seconds and the screen is already the stop (decided Dec 2 2026)
  const sendNow = async (notify: boolean) => {
    const out = await onMyWay(notify)
    if (!out.ok) return setError(out.message)
    setPhase("sent")
    toast(!notify ? "Started, no text sent. " : offline ? `Texting ${stop.firstName}. ` : `Texted ${stop.firstName}. `, async () => (setPhase("before"), onMyWayUndo?.()))
  }
  const extraMore = [...(phase === "before" && !stop.done ? [{ label: "Start without notifying", onClick: () => void sendNow(false) }] : []), ...(onOpenCustomer ? [{ label: "Open customer", onClick: onOpenCustomer }] : [])]
  const addNote = async (text: string): Promise<NoteOutcome> => {
    const out = await onNote(text)
    if (!out.ok) return out
    const line: TimelineLine = { id: `note-${mine.length + 1}`, at: new Date().toISOString(), actor: who, what: text, kind: "event", note: text }
    setMine((m) => [line, ...m])
    return { ok: true, line }
  }
  return (
    <FieldShell
      banner={offline && <OfflineBanner waiting={offline.waiting} />}
      header={<FieldHeader title={stop.street} line={<>{ownedBy && <strong className="font-semibold text-foreground">{`${ownedBy} · `}</strong>}{`${stop.customer} · ${stop.isPass ? `${jobName} · ` : ""}${stop.service}`}</>} back={onBack ? { label: backLabel, onBack } : undefined} status={<span className="flex items-center gap-2"><span className="type-admin-meta text-muted-foreground">{stop.window}</span>{state ? <FieldChip tone={state.tone}>{state.label}</FieldChip> : <FieldChip tone="info">{phase !== "before" ? "Active" : stop.day === day ? "Today" : "Scheduled"}</FieldChip>}</span>} />}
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
              immediateDone
              phoneSecondary
              extraMore={extraMore}
              intercept={{ "on-my-way": () => void sendNow(true), "not-done": () => setNotDoneOpen(true), move: () => setMoveOpen(true), place: () => setMoveOpen(true), text: () => (onOpenThread ? onOpenThread() : setMessaging(true)), ...(onOpenJob ? { "open-job": onOpenJob } : {}) }}
            />
          </PinnedBar>
        )
      }
    >
      <GateCodeCallout code={card.gateCode} note={way} />
      <ContactActions directionsHref={card.directionsHref} callHref={card.callHref} onText={() => (onOpenThread ? onOpenThread() : setMessaging(true))} street={card.street} firstName={card.firstName} />
      {stop.included && <p data-slot="field-included" className="type-admin-meta text-muted-foreground">{stop.included}</p>}
      <StopYard stop={stop} last={stop.lastVisit} action={<TextLink onClick={() => setProperty(true)} weight="medium" aria-label="Edit property" className="min-h-12">Edit</TextLink>} />
      {steps.length > 0 && (
        <SectionCard title={`Checklist · ${steps.filter((x) => x.done).length} of ${steps.length}`} id="field-steps" flush>
          <ChecklistRows bare label="Checklist" items={steps} onChange={(id, done) => setSteps((all) => all.map((s) => (s.id === id ? { ...s, done } : s)))} />
        </SectionCard>
      )}
      <FoldCard title="Photos" count={added.length > 0 ? String(added.length) : undefined}>
        <PhotoStrip
          className="[&>ul]:-mx-4 [&>ul]:px-4"
          photos={added}
          error={error}
          onAdd={async (file) => {
            const out = onAddPhoto ? await onAddPhoto(file) : undefined
            if (out && !out.ok) return setError(out.message ?? "Upload failed. Try again.")
            setError("")
            setAdded((a) => [...a, { id: out?.ok ? out.photo.id : file.name, url: out?.ok ? out.photo.url : URL.createObjectURL(file), alt: "Visit photo" }])
          }}
        />
      </FoldCard>
      <SellAtDoor onNewJob={onNewJob} onNewQuote={onNewQuote} />
      <FoldCard title="What's included" count={money(linesTotal(lines))}>
        <PageLines lines={lines} paid={paid} rule={rule} onChange={change} />
      </FoldCard>
      <FoldCard title="Note and history">
        <NotesAndHistory bare lines={[...mine, ...(history ?? facts.visit.timeline ?? [])]} onAddNote={addNote} now={new Date(`${day}T20:00:00Z`)} />
      </FoldCard>
      {facts.messages.length > 0 && (
        <FoldCard title="Messages" count={String(facts.messages.length)}>
          <MessageTable messages={facts.messages} to={{ sms: formatPhone(stop.phone ?? ""), email: facts.client?.email ?? "" }} toolbar={false} compact />
        </FoldCard>
      )}
      <FieldMove visit={facts.visit} today={day} actions={actions} people={canReassign ? people : undefined} open={moveOpen} onOpenChange={setMoveOpen} onMoved={() => onNotDoneLater?.()} />
      <FieldNotDone visit={facts.visit} today={day} actions={actions} open={notDoneOpen} onOpenChange={setNotDoneOpen} onLeft={onNotDoneLater} />
      {messaging && <MessageDialog facts={confirm} onClose={() => setMessaging(false)} onSend={(m) => void actions?.sendText(facts.visit.clientId, stop.id, m.body)} />}
      {property && <EditPropertyDialog propertyId={`property-${facts.visit.clientId}`} yard={stop.yard ?? { mustBeHome: false }} actions={actions} onClose={() => setProperty(false)} />}
      {stop.done && !state && <Notice tone="success">Done</Notice>}
    </FieldShell>
  )
}
