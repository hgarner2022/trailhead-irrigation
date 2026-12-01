"use client"

import { useId, useState } from "react"
import { Camera, StickyNote } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { CHECKLISTS } from "@/lib/checklists"
import { cn } from "@/lib/utils"
import { SectionCard } from "./SectionCard"
import { SectionHeading } from "./SectionHeading"

// The crew's checklist on a job page (Hannah, Nov 19 2026: "do this... we can fill that in later with notes and the ability to upload
// pictures"): the service's items, each with a checkbox, an optional note and an Add photo on the item, and the progress in the card
// title ("Checklist · 2 of 5"). With no template for the service the card says where to set one up. The build needs a checklist template per
// service (Settings › Services) and one checklist item row per visit with done, note and photo (docs/DESIGN.md). Client component, pure props.

export interface ChecklistItem {
  id: string
  label: string
  done: boolean
  note?: string
  /** placeholders for uploaded photos (the prototype adds one per press of Add photo) */
  photos?: number
}

export interface ChecklistProps {
  items: readonly ChecklistItem[]
  /** called with the new list whenever a box, a note or a photo changes; the prototype keeps its own copy */
  onChange?: (items: ChecklistItem[]) => void
  /** inside a section that is already a card (a Season Pass trip that opens in place): the title is a quiet heading, not a card of its own */
  bare?: boolean
  className?: string
}

function Item({ item, onToggle, onNote, onPhoto }: { item: ChecklistItem; onToggle: () => void; onNote: (note: string) => void; onPhoto: () => void }) {
  const id = useId()
  const [noting, setNoting] = useState(Boolean(item.note))
  return (
    <li data-slot="checklist-item" data-done={item.done} className="py-3 first:pt-0 last:pb-0">
      <div className="flex min-h-11 items-center gap-3">
        <input type="checkbox" checked={item.done} onChange={onToggle} aria-labelledby={`${id}-l`} className="size-5 shrink-0 accent-primary" />
        <span id={`${id}-l`} className={cn("min-w-0 flex-1 type-admin-label", item.done && "text-muted-foreground line-through")}>
          {item.label}
        </span>
        <Button size="touch" type="button" variant="ghost" className="px-2 text-muted-foreground" aria-label={`Add a note to ${item.label}`} onClick={() => setNoting((n) => !n)}>
          <StickyNote className="size-4" aria-hidden />
        </Button>
        <Button size="touch" type="button" variant="ghost" className="px-2 text-muted-foreground" aria-label={`Add a photo to ${item.label}`} onClick={onPhoto}>
          <Camera className="size-4" aria-hidden />
        </Button>
      </div>
      {(item.photos ?? 0) > 0 && (
        <ul className="mt-2 flex gap-2" aria-label={`Photos for ${item.label}`}>
          {Array.from({ length: item.photos! }, (_, n) => (
            <li key={n} className="flex size-14 items-center justify-center rounded-lg border border-border bg-stone type-admin-meta text-muted-foreground">Photo {n + 1}</li>
          ))}
        </ul>
      )}
      {noting && <Textarea value={item.note ?? ""} rows={2} aria-label={`Note for ${item.label}`} placeholder="Add a note" className="mt-2" onChange={(e) => onNote(e.target.value)} />}
    </li>
  )
}

export function Checklist({ items: initial, onChange, bare, className }: ChecklistProps) {
  const [items, setItems] = useState<ChecklistItem[]>([...initial])
  const set = (next: ChecklistItem[]) => {
    setItems(next)
    onChange?.(next)
  }
  const done = items.filter((i) => i.done).length
  const title = items.length ? `Checklist · ${done} of ${items.length}` : "Checklist"
  const content = items.length === 0 ? (
    <p className="type-admin-body text-muted-foreground">No checklist for this service yet. Set one up in Settings › Services.</p>
  ) : (
    <ul className="divide-y divide-border">
      {items.map((item) => (
        <Item key={item.id} item={item} onToggle={() => set(items.map((i) => (i.id === item.id ? { ...i, done: !i.done } : i)))} onNote={(note) => set(items.map((i) => (i.id === item.id ? { ...i, note } : i)))} onPhoto={() => set(items.map((x) => (x.id === item.id ? { ...x, photos: (x.photos ?? 0) + 1 } : x)))} />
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
