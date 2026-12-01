"use client"

import { useState } from "react"
import { Checklist, checklistItems } from "@/components/blocks/Checklist"
import { ConfirmDialog } from "@/components/blocks/ConfirmDialog"
import { FormRow } from "@/components/blocks/FormRow"
import { Photos } from "@/components/blocks/Photos"
import { StatusPill } from "@/components/blocks/StatusPill"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import type { NotDoneReason } from "@/lib/admin/visit-defaults"
import type { PhotoItem } from "@/lib/photos/types"
import type { AddPhotoResult } from "@/lib/photos/upload"
import { AccessFacts } from "./AccessFacts"
import { ContactRow } from "./ContactRow"
import type { FieldStop } from "./field-model"
import { FieldShell } from "./FieldShell"
import { NotDoneDialog } from "./NotDoneDialog"

// "I'm here": one visit, for the tech at the curb (docs/audit/2026-11-30/field-app.md, sketch 2; Storybook only). The street is the title and the
// customer and service the line under it. Directions, Call, Text and On my way are one row at the top, the yard's access facts right under it, then
// what's included, the photos (Add photo opens the camera and is a full-width 56px button) and a note. The pinned bottom is Mark done, the one
// primary, with Not done beside it. A visit already done has no buttons at the bottom.

type Answer = { ok: true } | { ok: false; message: string }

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
  /** open with the Not done dialog showing (a story) */
  initialNotDone?: boolean
  /** open with the note box showing (a story) */
  initialNote?: boolean
}

const ok = async (): Promise<Answer> => ({ ok: true })

export function AtVisitScreen({ stop, photos = [], onMyWaySent = false, onBack, onMyWay = ok, onMarkDone, onNotDone = ok, onAddPhoto, onNote = ok, initialNotDone = false, initialNote = false }: AtVisitScreenProps) {
  const [asking, setAsking] = useState(false)
  const [sent, setSent] = useState(onMyWaySent)
  const [notDone, setNotDone] = useState(initialNotDone)
  const [writing, setWriting] = useState(initialNote)
  const [note, setNote] = useState("")
  const [notes, setNotes] = useState<string[]>([])
  const save = async () => {
    const text = note.trim()
    if (!text) return
    const out = await onNote(text)
    if (!out.ok) return
    setNotes((n) => [...n, text])
    setNote("")
    setWriting(false)
  }
  const footer = stop.done ? undefined : (
    <div className="grid grid-cols-[1fr_2fr] gap-4">
      <Button size="field-primary" variant="outline" className="w-full font-medium" onClick={() => setNotDone(true)}>
        Not done
      </Button>
      <Button size="field-primary" className="w-full" onClick={onMarkDone}>
        Mark done
      </Button>
    </div>
  )
  return (
    <FieldShell
      title={stop.street}
      line={`${stop.customer} · ${stop.service}`}
      back={onBack ? { label: "Today", onBack } : undefined}
      badge={stop.done ? <StatusPill status={stop.money === "not-yet" ? "done" : stop.money} size="lg" /> : <span className="text-lg font-semibold text-navy">{stop.window}</span>}
      footer={footer}
    >
      <ContactRow stop={stop} onMyWay={stop.done ? undefined : () => setAsking(true)} onMyWaySent={sent} />
      <AccessFacts stop={stop} />
      {stop.included && (
        <section aria-labelledby="field-included" className="flex flex-col gap-2">
          <h2 id="field-included" className="type-admin-card text-navy">
            What&apos;s included
          </h2>
          <p className="text-lg">{stop.included}</p>
        </section>
      )}
      {stop.checklist && stop.checklist.length > 0 && <Checklist items={checklistItems(stop.checklist, 0, stop.id)} />}
      <Photos photos={photos} onAdd={onAddPhoto} canShow={false} className="[&>button]:h-14 [&>button]:w-full [&>button]:text-base" />
      <section aria-labelledby="field-note" className="flex flex-col gap-3">
        <h2 id="field-note" className="type-admin-card text-navy">
          Notes
        </h2>
        {notes.map((n, i) => (
          <p key={i} className="rounded-lg border border-border bg-card px-4 py-3 text-lg">
            {n}
          </p>
        ))}
        {writing ? (
          <>
            <FormRow label="Note">
              <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={4} className="text-lg" />
            </FormRow>
            <div className="grid grid-cols-2 gap-4">
              <Button size="field" variant="outline" className="w-full" onClick={() => (setWriting(false), setNote(""))}>
                Cancel
              </Button>
              <Button size="field" variant="secondary" className="w-full" disabled={!note.trim()} onClick={save}>
                Save
              </Button>
            </div>
          </>
        ) : (
          <Button size="field" variant="outline" className="w-full" onClick={() => setWriting(true)}>
            Add a note
          </Button>
        )}
      </section>
      <ConfirmDialog
        slot="field-on-my-way"
        title="On my way"
        message="Texts the customer that you are coming. You can send one per visit per day."
        confirmLabel="Send text"
        open={asking}
        onOpenChange={setAsking}
        onConfirm={async () => {
          const out = await onMyWay()
          if (out.ok) setSent(true)
          return out
        }}
      />
      <NotDoneDialog open={notDone} onOpenChange={setNotDone} onConfirm={onNotDone} />
    </FieldShell>
  )
}
