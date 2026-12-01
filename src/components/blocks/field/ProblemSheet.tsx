"use client"

import { useState } from "react"
import { Input } from "@/components/ui/input"
import { ChoiceRows, type ChoiceRow } from "./ChoiceRows"

// "Something went wrong" (the research, job 5): the reasons as big rows, one box when it is "Something else". The reasons are the visit panel's own (Could not get in, No water on, Customer asked to wait,
// Something else); "Needs a quote or a repair" is the one new row and opens Send a quote. The footer button (Not done) is the sheet's; the sheet tells the screen the reason and the note.

export interface ProblemSheetProps {
  reasons: ChoiceRow[]
  value: string
  onValue: (value: string) => void
  note: string
  onNote: (note: string) => void
  /** the reason that asks for a note */
  noteFor?: string
  line?: string
}

export function ProblemSheet({ reasons, value, onValue, note, onNote, noteFor = "other", line }: ProblemSheetProps) {
  const [touched, setTouched] = useState(false)
  return (
    <div data-slot="field-problem" className="flex flex-col gap-3">
      {line && <p className="type-admin-body text-foreground">{line}</p>}
      <ChoiceRows legend="Why" options={reasons} value={value} onChange={(v) => (setTouched(true), onValue(v))} />
      {value === noteFor && (
        <Input aria-label="What happened" placeholder="What happened" value={note} onChange={(e) => onNote(e.target.value)} aria-invalid={touched && !note.trim() ? true : undefined} className="h-12 type-admin-body md:type-admin-body" />
      )}
    </div>
  )
}
