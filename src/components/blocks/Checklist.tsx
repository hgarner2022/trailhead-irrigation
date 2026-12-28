"use client"

import { useId, useRef, useState, type ChangeEvent } from "react"
import { Camera, StickyNote } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { CHECKLISTS } from "@/lib/checklists"
import { PHOTO_ACCEPT } from "@/lib/photos/rules"
import { cn } from "@/lib/utils"
import { SectionCard } from "./SectionCard"
import { SectionHeading } from "./SectionHeading"

// The crew's checklist on a job page (Hannah, Nov 19 2026: "do this... we can fill that in later with notes and the ability to upload
// pictures"): the service's items, each with a checkbox, an optional note and an Add photo on the item, and the progress in the card
// title ("Checklist · 2 of 5"). With no template for the service the card says where to set one up. Client component, pure props.
// Two ways to use it. On its own (the prototype, the stories) it keeps its own copy of the items. Given `onToggle` it is driven by its parent
// (the live visit's checklist, `VisitChecklist`): the items are what the parent hands it, a box, a note and a photo call back, an item can say it is
// uploading or what went wrong, and photos are the real pictures at `/api/photos/<id>`. `readOnly` shows the items with no controls.

export interface ChecklistItem {
  id: string
  label: string
  done: boolean
  note?: string
  /** placeholders for uploaded photos (the prototype adds one per press of Add photo) */
  photos?: number
  /** live: the photos taken for this item, shown as their real pictures */
  photoIds?: readonly string[]
  /** live: a photo of this item is on its way to the store */
  uploading?: boolean
  /** live: what went wrong with the last press on this item, in the API's words */
  problem?: string
  /** live: who ticked it, first name, shown under the item */
  doneBy?: string | null
}

export interface ChecklistProps {
  items: readonly ChecklistItem[]
  /** called with the new list whenever a box, a note or a photo changes; the prototype keeps its own copy */
  onChange?: (items: ChecklistItem[]) => void
  /** driven by a parent: a box was pressed. The items are then the parent's, not this block's own copy. */
  onToggle?: (id: string, done: boolean) => void
  /** driven by a parent: the note's text changed (every keystroke; the parent decides when to save) */
  onNote?: (id: string, note: string) => void
  /** driven by a parent: a photo was picked for an item (the camera opens on a phone) */
  onAddPhoto?: (id: string, file: File) => void
  /** show the items and who ticked them, with no box, note or photo controls */
  readOnly?: boolean
  /** draw nothing when there are no items (a technician cannot open Settings, where the empty sentence sends you) */
  hideWhenEmpty?: boolean
  /** the address of a photo; defaults to `/api/photos/<id>` */
  photoUrl?: (id: string) => string
  /** inside a section that is already a card (a Season Pass trip that opens in place): the title is a quiet heading, not a card of its own */
  bare?: boolean
  className?: string
}

interface ItemProps {
  item: ChecklistItem
  onToggle: () => void
  onNote: (note: string) => void
  onPhoto: (file?: File) => void
  /** a parent drives the block: the photo button opens the file picker instead of adding a placeholder */
  live: boolean
  readOnly: boolean
  photoUrl: (id: string) => string
}

function Item({ item, onToggle, onNote, onPhoto, live, readOnly, photoUrl }: ItemProps) {
  const id = useId()
  const [noting, setNoting] = useState(Boolean(item.note))
  const input = useRef<HTMLInputElement>(null)
  const pick = (e: ChangeEvent<HTMLInputElement>) => {
    for (const file of Array.from(e.target.files ?? [])) onPhoto(file)
    e.target.value = ""
  }
  const photoIds = item.photoIds ?? []
  return (
    <li data-slot="checklist-item" data-done={item.done} className="py-3 first:pt-0 last:pb-0">
      <div className="flex min-h-(--control-touch) items-center gap-3">
        {/* the tick box and its words are one label, so the 20px box has the whole 44 high line as its tap area */}
        <label className={cn("flex min-h-(--control-touch) min-w-0 flex-1 items-center gap-3", !readOnly && "cursor-pointer")}>
          <input type="checkbox" checked={item.done} disabled={readOnly} onChange={onToggle} aria-labelledby={`${id}-l`} className="size-5 shrink-0 accent-primary" />
          <span id={`${id}-l`} className={cn("min-w-0 flex-1 type-admin-label", item.done && "text-muted-foreground line-through")}>
            {item.label}
          </span>
        </label>
        {!readOnly && (
          <>
            <Button type="button" variant="ghost" className="px-2 text-muted-foreground" aria-label={`Add a note to ${item.label}`} onClick={() => setNoting((n) => !n)}>
              <StickyNote className="size-4" aria-hidden />
            </Button>
            <Button type="button" variant="ghost" className="px-2 text-muted-foreground" aria-label={`Add a photo to ${item.label}`} onClick={() => (live ? input.current?.click() : onPhoto())}>
              <Camera className="size-4" aria-hidden />
            </Button>
            {live && <input ref={input} type="file" accept={PHOTO_ACCEPT} multiple capture="environment" onChange={pick} aria-label={`Pick photos for ${item.label}`} className="sr-only" tabIndex={-1} />}
          </>
        )}
      </div>
      {item.done && item.doneBy && <p className="ml-8 type-admin-meta text-muted-foreground">{item.doneBy}</p>}
      {(item.photos ?? 0) > 0 && (
        <ul className="mt-2 flex gap-2" aria-label={`Photos for ${item.label}`}>
          {Array.from({ length: item.photos! }, (_, n) => (
            <li key={n} className="flex size-14 items-center justify-center rounded-lg border border-border bg-stone type-admin-meta text-muted-foreground">Photo {n + 1}</li>
          ))}
        </ul>
      )}
      {(photoIds.length > 0 || item.uploading) && (
        <ul className="mt-2 flex flex-wrap gap-2" aria-label={`Photos for ${item.label}`}>
          {photoIds.map((photo, n) => (
            <li key={photo} className="size-14 overflow-hidden rounded-lg border border-border bg-stone">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photoUrl(photo)} alt={`Photo ${n + 1} for ${item.label}`} loading="lazy" className="size-full object-cover" />
            </li>
          ))}
          {item.uploading && <li role="status" className="flex size-14 items-center justify-center rounded-lg border border-border bg-stone type-admin-meta text-muted-foreground">Uploading</li>}
        </ul>
      )}
      {item.problem && <p role="alert" className="mt-2 type-admin-body text-destructive">{item.problem}</p>}
      {readOnly ? (
        item.note ? <p className="mt-2 type-admin-body">{item.note}</p> : null
      ) : (
        noting && <Textarea value={item.note ?? ""} rows={2} aria-label={`Note for ${item.label}`} placeholder="Add a note" className="mt-2" onChange={(e) => onNote(e.target.value)} />
      )}
    </li>
  )
}

export function Checklist({ items: given, onChange, onToggle, onNote, onAddPhoto, readOnly = false, hideWhenEmpty = false, photoUrl = (id) => `/api/photos/${id}`, bare, className }: ChecklistProps) {
  const live = Boolean(onToggle)
  const [own, setOwn] = useState<ChecklistItem[]>([...given])
  const items = live ? given : own
  const set = (next: ChecklistItem[]) => {
    setOwn(next)
    onChange?.(next)
  }
  if (hideWhenEmpty && items.length === 0) return null
  const done = items.filter((i) => i.done).length
  const title = items.length ? `Checklist · ${done} of ${items.length}` : "Checklist"
  const content = items.length === 0 ? (
    <p className="type-admin-body text-muted-foreground">No checklist for this service yet. Set one up in Settings › Services.</p>
  ) : (
    <ul className="divide-y divide-border">
      {items.map((item) => (
        <Item
          key={item.id}
          item={item}
          live={live}
          readOnly={readOnly}
          photoUrl={photoUrl}
          onToggle={() => (live ? onToggle!(item.id, !item.done) : set(items.map((i) => (i.id === item.id ? { ...i, done: !i.done } : i))))}
          onNote={(note) => (live ? onNote?.(item.id, note) : set(items.map((i) => (i.id === item.id ? { ...i, note } : i))))}
          onPhoto={(file) => (live ? file && onAddPhoto?.(item.id, file) : set(items.map((x) => (x.id === item.id ? { ...x, photos: (x.photos ?? 0) + 1 } : x))))}
        />
      ))}
    </ul>
  )
  if (bare)
    return (
      <div data-slot="checklist" className={cn("flex flex-col gap-2", className)}>
        <SectionHeading>{title}</SectionHeading>
        {content}
      </div>
    )
  return (
    <SectionCard title={title} id="checklist-h" className={className}>
      {content}
    </SectionCard>
  )
}

/** A service's template as a visit's items, the first `done` ticked: what a visit copies when it is made. */
export const checklistItems = (labels: readonly string[], done = 0, prefix = "step"): ChecklistItem[] => labels.map((label, i) => ({ id: `${prefix}-${i}`, label, done: i < done }))

/** The repair's template (the fixtures' default). */
export const REPAIR_STEPS = CHECKLISTS.repair!

/** The repair's checklist with the first `done` steps ticked: the fixture for the stories. */
export const repairChecklist = (done: number): ChecklistItem[] => checklistItems(REPAIR_STEPS, done)
