"use client"

import { Button } from "@/components/ui/button"
import type { TimeOff } from "./time-grid-model"

// A person's saved time off, one line a day with Remove (Settings, People and the Time off dialog on the Schedule): the ONE list. Pure props: the screen says what Remove does.

export interface TimeOffListProps {
  person: { id: string; name: string }
  list: readonly TimeOff[]
  words: (o: TimeOff) => string
  onRemove: (id: string) => void | Promise<void>
  /** the line for a person with none; left out, nothing is drawn for none */
  none?: string
}

export function TimeOffList({ person, list, words, onRemove, none }: TimeOffListProps) {
  const mine = list.filter((o) => o.personId === person.id).sort((a, b) => a.day.localeCompare(b.day) || (a.start ?? 0) - (b.start ?? 0))
  if (mine.length === 0) return none ? <p className="py-2 type-admin-body text-muted-foreground">{none}</p> : null
  return (
    <ul data-slot="time-off-list" className="w-full divide-y divide-border">
      {mine.map((o) => (
        <li key={o.id} className="flex min-h-11 items-center justify-between gap-2 type-admin-body">
          <span>{words(o)}</span>
          <Button type="button" variant="ghost" size="sm" className="min-h-11" aria-label={`Remove time off ${words(o)} for ${person.name}`} onClick={() => onRemove(o.id)}>
            Remove
          </Button>
        </li>
      ))}
    </ul>
  )
}
