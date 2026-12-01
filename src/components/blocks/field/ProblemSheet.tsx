"use client"

import { useState } from "react"
import { FormRow } from "@/components/blocks/FormRow"
import { Textarea } from "@/components/ui/textarea"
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
    <div data-slot="field-problem" className="flex flex-col gap-4">
      {line && <p className="type-field-body text-foreground">{line}</p>}
      <ChoiceRows legend="Why" options={reasons} value={value} onChange={(v) => (setTouched(true), onValue(v))} />
      {value === noteFor && (
        <FormRow label="What happened" error={touched && !note.trim() ? "Say what happened." : undefined}>
          <Textarea value={note} onChange={(e) => onNote(e.target.value)} rows={3} className="type-field-body md:type-field-body" />
        </FormRow>
      )}
    </div>
  )
}
