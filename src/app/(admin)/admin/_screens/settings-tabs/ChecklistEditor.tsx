"use client"

import { useState } from "react"
import { ArrowDown, ArrowUp, X } from "lucide-react"
import { EmptyState } from "@/components/blocks/EmptyState"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { MAX_ITEMS, MAX_LABEL, addItem, moveItem, removeItem, renameItem } from "../settings-checklist"
import { CommitInput } from "./fields"

// One service's checklist template, as a plain list: each item renames where it stands (on leaving the box or Enter, a blank removes it), moves up or
// down, or is removed; Add item puts a new one at the end. Nothing saves while typing; the screen's SaveBar does. With no items it shows the empty state
// and one action. A visit copies this list when it is made, so editing it never changes a past visit. Pure props.

export function ChecklistEditor({ name, items, onChange }: { name: string; items: readonly string[]; onChange: (items: string[]) => void }) {
  const [adding, setAdding] = useState(false)
  const [draft, setDraft] = useState("")
  const add = () => {
    const label = draft.trim().slice(0, MAX_LABEL)
    if (label) onChange(addItem(items, label))
    setDraft("")
  }
  const full = items.length >= MAX_ITEMS
  if (items.length === 0 && !adding)
    return <EmptyState size="sm" title="No checklist yet." action={<Button type="button" variant="outline" size="touch" onClick={() => setAdding(true)}>Add item</Button>} />
  return (
    <div className="w-full space-y-2">
      <ol className="space-y-1">
        {items.map((label, i) => (
          <li key={i} className="flex items-center gap-1">
            <div className="min-w-0 flex-1">
              <CommitInput label={`${name} checklist item ${i + 1}`} value={label} onCommit={(v) => onChange(renameItem(items, i, v))} />
            </div>
            <Button type="button" variant="ghost" size="touch" className="px-2" aria-label={`Move ${label} up`} disabled={i === 0} onClick={() => onChange(moveItem(items, i, -1))}>
              <ArrowUp className="size-4" aria-hidden />
            </Button>
            <Button type="button" variant="ghost" size="touch" className="px-2" aria-label={`Move ${label} down`} disabled={i === items.length - 1} onClick={() => onChange(moveItem(items, i, 1))}>
              <ArrowDown className="size-4" aria-hidden />
            </Button>
            <Button type="button" variant="ghost" size="touch" className="px-2" aria-label={`Remove ${label}`} onClick={() => onChange(removeItem(items, i))}>
              <X className="size-4" aria-hidden />
            </Button>
          </li>
        ))}
      </ol>
      {!full && (
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <Input
              aria-label={`New ${name} checklist item`}
              value={draft}
              maxLength={MAX_LABEL}
              autoFocus={adding && items.length === 0}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault()
                  add()
                }
              }}
            />
          </div>
          <Button type="button" variant="outline" size="touch" disabled={!draft.trim()} onClick={add}>
            Add item
          </Button>
        </div>
      )}
    </div>
  )
}
