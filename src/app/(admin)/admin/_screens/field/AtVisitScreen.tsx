"use client"

import { useState } from "react"
import { Notice } from "@/components/blocks/Notice"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { FormRow } from "@/components/blocks/FormRow"
import { checklistItems } from "@/components/blocks/Checklist"
import { NOT_DONE_LABEL, NOT_DONE_REASONS, type NotDoneReason } from "@/lib/admin/visit-defaults"
import type { PhotoItem } from "@/lib/photos/types"
import type { AddPhotoResult } from "@/lib/photos/upload"
import { FIELD_PRIMARY, ActionBar, ChecklistRows, ContactActions, FieldChip, FieldHeader, FieldSection, FieldSheet, FactList, GateCodeCallout, PhotoStrip, ProblemSheet } from "@/components/blocks/field"
import { cardOf, rowState, yardFacts } from "./field-view"
import type { FieldStop } from "./field-model"
import { FieldShell } from "./FieldShell"

// "I'm here": one visit for the person at the curb (research, jobs 1 to 5; Storybook only). The street is the title, the customer and the service the line under it; then the way in as one calm callout, Directions, Call and Text as a
// quiet row, what is included, the checklist (a repair's own steps), the photos as a strip, the yard's other facts and notes. The one action is the sticky bar and it walks the visit: On my way, Arrived, Mark done. Not done opens the
// reasons in a sheet. A visit already done has no bar, only its state.

type Answer = { ok: true } | { ok: false; message: string }
type Phase = "before" | "sent" | "working"

export interface AtVisitScreenProps {
  stop: FieldStop
  photos?: PhotoItem[]
  onMyWaySent?: boolean
  onBack?: () => void
  onMyWay?: () => Promise<Answer>
  onMarkDone?: () => void
  onNotDone?: (reason: NotDoneReason, note?: string) => Promise<Answer>
  onAddPhoto?: (file: File) => Promise<AddPhotoResult>
  onNote?: (text: string) => Promise<Answer>
  /** start in this phase (a story) */
  initialPhase?: Phase
  /** open with the Not done sheet showing (a story) */
  initialNotDone?: boolean
  /** open with the note box showing (a story) */
  initialNote?: boolean
}

const ok = async (): Promise<Answer> => ({ ok: true })
const REASONS = NOT_DONE_REASONS.map((value) => ({ value, label: NOT_DONE_LABEL[value] }))

export function AtVisitScreen({ stop, photos = [], onMyWaySent = false, onBack, onMyWay = ok, onMarkDone, onNotDone = ok, onAddPhoto, onNote = ok, initialPhase, initialNotDone = false, initialNote = false }: AtVisitScreenProps) {
  const [phase, setPhase] = useState<Phase>(initialPhase ?? (onMyWaySent ? "sent" : "before"))
  const [asking, setAsking] = useState(false)
  const [notDone, setNotDone] = useState(initialNotDone)
  const [reason, setReason] = useState<string>("could-not-get-in")
  const [why, setWhy] = useState("")
  const [writing, setWriting] = useState(initialNote)
  const [note, setNote] = useState("")
  const [notes, setNotes] = useState<string[]>([])
  const [steps, setSteps] = useState(() => checklistItems(stop.checklist ?? [], 0, stop.id))
  const [added, setAdded] = useState(photos.map((p) => ({ id: p.id, url: p.url, alt: "Visit photo" })))
  const [error, setError] = useState("")
  const card = cardOf(stop)
  const way = [stop.yard?.mustBeHome ? "Must be home." : "", stop.yard?.accessNote ?? ""].filter(Boolean).join(" ")
  const facts = yardFacts(stop)
  const state = stop.done ? rowState(stop, false) : undefined
  const bar = stop.done ? undefined : phase === "before" ? { label: "On my way", onClick: () => setAsking(true) } : phase === "sent" ? { label: "Arrived", onClick: () => setPhase("working") } : { label: "Mark done", onClick: onMarkDone }
  const saveNote = async () => {
    const text = note.trim()
    if (!text) return
    const out = await onNote(text)
    if (!out.ok) return
    setNotes((n) => [...n, text])
    setNote("")
    setWriting(false)
  }
  return (
    <FieldShell
      header={<FieldHeader title={stop.street} line={`${stop.customer} · ${stop.service}`} back={onBack ? { label: "Today", onBack } : undefined} status={state ? <FieldChip tone={state.tone}>{state.label}</FieldChip> : <FieldChip tone="info">{phase === "working" ? "Active" : stop.window}</FieldChip>} />}
      bar={bar && <ActionBar primary={bar} secondary={{ label: "Not done", onClick: () => setNotDone(true) }} />}
    >
      <GateCodeCallout code={card.gateCode} note={way} />
      <ContactActions directionsHref={card.directionsHref} callHref={card.callHref} textHref={card.textHref} street={card.street} firstName={card.firstName} />
      {stop.included && (
        <FieldSection id="field-included" title="What's included">
          <p className="type-field-body">{stop.included}</p>
        </FieldSection>
      )}
      {steps.length > 0 && (
        <FieldSection id="field-steps" title={`Checklist · ${steps.filter((x) => x.done).length} of ${steps.length}`}>
          <ChecklistRows label="Checklist" items={steps} onChange={(id, done) => setSteps((all) => all.map((s) => (s.id === id ? { ...s, done } : s)))} />
        </FieldSection>
      )}
      <FieldSection id="field-photos" title="Photos">
        <PhotoStrip
          photos={added}
          error={error}
          onAdd={async (file) => {
            const out = onAddPhoto ? await onAddPhoto(file) : undefined
            if (out && !out.ok) return setError(out.message ?? "Upload failed. Try again.")
            setError("")
            setAdded((a) => [...a, { id: out?.ok ? out.photo.id : file.name, url: out?.ok ? out.photo.url : URL.createObjectURL(file), alt: "Visit photo" }])
          }}
        />
      </FieldSection>
      <FactList facts={facts} />
      <FieldSection id="field-note" title="Notes">
        {notes.map((n, i) => (
          <p key={i} className="rounded-lg border border-border bg-card px-4 py-3 type-field-body">
            {n}
          </p>
        ))}
        {writing ? (
          <>
            <FormRow label="Note">
              <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={4} className="type-field-body md:type-field-body" />
            </FormRow>
            <div className="grid grid-cols-2 gap-3">
              <Button size="field" variant="outline" onClick={() => (setWriting(false), setNote(""))}>
                Cancel
              </Button>
              <Button size="field" className={FIELD_PRIMARY} disabled={!note.trim()} onClick={saveNote}>
                Save
              </Button>
            </div>
          </>
        ) : (
          <Button size="field" variant="outline" className="w-full" onClick={() => setWriting(true)}>
            Add a note
          </Button>
        )}
      </FieldSection>
      <FieldSheet open={asking} onOpenChange={setAsking} title="On my way" description="Texts the customer that you are coming. You can send one per visit per day." primary={{ label: "Send text", onClick: async () => ((await onMyWay()).ok && (setPhase("sent"), setAsking(false))) }}>
        <span className="sr-only">Confirm</span>
      </FieldSheet>
      <FieldSheet
        open={notDone}
        onOpenChange={setNotDone}
        title="Not done"
        description="It goes back to Unscheduled, and the reason is kept."
        primary={{
          label: "Not done",
          disabled: reason === "other" && !why.trim(),
          onClick: async () => {
            const out = await onNotDone(reason as NotDoneReason, why.trim() || undefined)
            if (out.ok) setNotDone(false)
          },
        }}
      >
        <ProblemSheet reasons={REASONS} value={reason} onValue={setReason} note={why} onNote={setWhy} />
      </FieldSheet>
      {stop.done && !state && <Notice tone="success">Done</Notice>}
    </FieldShell>
  )
}
