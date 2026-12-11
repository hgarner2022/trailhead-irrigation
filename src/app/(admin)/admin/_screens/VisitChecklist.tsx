"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { Checklist, type ChecklistItem } from "@/components/blocks/Checklist"
import { SectionCard } from "@/components/blocks/SectionCard"
import { SectionHeading } from "@/components/blocks/SectionHeading"
import { Button } from "@/components/ui/button"
import type { ChecklistRow } from "@/lib/checklist/types"
import { PHOTO_WORDS } from "@/lib/photos/rules"
import { addPhotoFlow, type AddPhotoResult } from "@/lib/photos/upload"
import type { ChecklistActions } from "./action-types"

/** How long a note waits after the last keystroke before it is saved. */
export const NOTE_SAVE_MS = 600

// The live visit checklist: the crew's `Checklist` card driven by the API. It reads the items when it mounts (the first read makes the visit's own copy
// of its service's checklist; the page's `AdminData` never carries them), ticks at once and puts the box back with the API's words when the press is
// refused, saves a note about 600 ms after the last keystroke, and sends a per-item photo straight to the private store with the visit's own upload
// flow, then tells the API which item it is for. Nothing here texts anyone. Drawn on the job page and in the visit panel, for staff.

interface Local {
  /** the note as typed, ahead of the save */
  note?: string
  uploading?: boolean
  problem?: string
}

export interface VisitChecklistProps {
  visitId: string
  actions?: ChecklistActions
  /** in a panel that is already a card: the title is a quiet heading */
  bare?: boolean
  /** a technician: nothing is drawn when the service has no checklist, since the sentence sends you to Settings, which a technician cannot open */
  tech?: boolean
  /** the upload itself; swapped in tests and stories */
  send?: (file: File, visitId: string) => Promise<string>
  /** the address of a photo; swapped in stories, which have no server */
  photoUrl?: (id: string) => string
  className?: string
}

/** One visit's checklist; another visit starts over (the key), so nothing of the last one shows. */
export function VisitChecklist(props: VisitChecklistProps) {
  return <VisitChecklistFor key={props.visitId} {...props} />
}

function VisitChecklistFor({ visitId, actions, bare, tech = false, send, photoUrl, className }: VisitChecklistProps) {
  const [rows, setRows] = useState<ChecklistRow[] | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const [local, setLocal] = useState<Record<string, Local>>({})
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>())
  const latest = useRef({ actions, rows })
  // kept current after every render, first of the effects so the others read the newest
  useEffect(() => {
    latest.current = { actions, rows }
  })

  const patchLocal = useCallback((id: string, patch: Local) => setLocal((l) => ({ ...l, [id]: { ...l[id], ...patch } })), [])

  // the actions come from the server and are a new object on every refresh of the page: the card is read again for another visit only
  const load = useCallback(() => {
    const ask = latest.current.actions
    if (!ask) return
    void ask.list(visitId).then((out) => {
      if (out.ok) {
        setFailed(null)
        setRows(out.data)
      } else setFailed(out.message)
    })
  }, [visitId])

  useEffect(() => {
    load()
  }, [load])

  // leaving the page sends the note that was still waiting
  useEffect(() => {
    const pending = timers.current
    return () => {
      for (const [id, timer] of pending) {
        clearTimeout(timer)
        const note = latest.current.rows?.find((r) => r.id === id)?.note ?? null
        void latest.current.actions?.update(id, { note })
      }
      pending.clear()
    }
  }, [])

  if (!actions) return null
  if (failed && !rows) {
    // the API's own words, with a way to ask again
    const body = (
      <div className="flex flex-col items-start gap-2">
        <p role="alert" className="type-admin-body text-destructive">{failed}</p>
        <Button type="button" size="touch" variant="outline" onClick={load}>Try again</Button>
      </div>
    )
    if (bare)
      return (
        <div data-slot="checklist" className={className}>
          <SectionHeading>Checklist</SectionHeading>
          {body}
        </div>
      )
    return <SectionCard title="Checklist" id="checklist-h" className={className}>{body}</SectionCard>
  }
  if (!rows) return null

  const tick = async (id: string, done: boolean) => {
    const was = rows.find((r) => r.id === id)
    if (!was) return
    patchLocal(id, { problem: undefined })
    setRows((rs) => rs && rs.map((r) => (r.id === id ? { ...r, done, doneBy: done ? r.doneBy : null } : r)))
    const out = await actions.update(id, { done })
    if (out.ok) setRows((rs) => rs && rs.map((r) => (r.id === id ? { ...r, done: out.data.done, doneBy: out.data.doneBy, doneAt: out.data.doneAt } : r)))
    else {
      setRows((rs) => rs && rs.map((r) => (r.id === id ? was : r)))
      patchLocal(id, { problem: out.message })
    }
  }

  const write = (id: string, note: string) => {
    // the box shows what is typed now; the API hears it once typing stops
    setRows((rs) => rs && rs.map((r) => (r.id === id ? { ...r, note } : r)))
    patchLocal(id, { problem: undefined })
    const timers_ = timers.current
    clearTimeout(timers_.get(id))
    timers_.set(
      id,
      setTimeout(async () => {
        timers_.delete(id)
        const out = await actions.update(id, { note: note.trim() === "" ? null : note })
        if (!out.ok) patchLocal(id, { problem: out.message })
      }, NOTE_SAVE_MS),
    )
  }

  const photo = async (id: string, file: File) => {
    patchLocal(id, { uploading: true, problem: undefined })
    const out = await addPhotoFlow(file, {
      visitId,
      ...(send ? { send } : {}),
      confirm: async (v, key): Promise<AddPhotoResult> => {
        const added = await actions.addPhoto(v, key, id)
        return added.ok ? { ok: true, photo: added.data } : { ok: false, message: added.message || PHOTO_WORDS.uploadFailed }
      },
    })
    if (out.ok) {
      setRows((rs) => rs && rs.map((r) => (r.id === id ? { ...r, photos: [...r.photos, { id: out.photo.id }] } : r)))
      patchLocal(id, { uploading: false })
    } else patchLocal(id, { uploading: false, problem: out.message })
  }

  const items: ChecklistItem[] = rows.map((r) => ({
    id: r.id,
    label: r.label,
    done: r.done,
    doneBy: r.doneBy,
    ...(r.note ? { note: r.note } : {}),
    photoIds: r.photos.map((p) => p.id),
    ...(local[r.id]?.uploading ? { uploading: true } : {}),
    ...(local[r.id]?.problem ? { problem: local[r.id]!.problem } : {}),
  }))
  return <Checklist bare={bare} className={className} items={items} hideWhenEmpty={tech} {...(photoUrl ? { photoUrl } : {})} onToggle={tick} onNote={write} onAddPhoto={photo} />
}
