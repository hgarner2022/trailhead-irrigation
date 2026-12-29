"use client"

import type { SeasonTiming } from "@/lib/settings/season-windows"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { TimingChoice } from "./TimingChoice"
import type { TimingPreference } from "@/lib/admin/types"
import { preferencePhrase } from "@/lib/admin/format"
import { SCHEDULE_NOTE } from "@/lib/booking/pass-words"

// The Change link on a turn-on or blowout row and the dialog it opens: the
// same three choices as the checkout, the current one pressed, Save, then
// the answer in the same dialog so whoever pressed it sees it took. Open
// until the day is set (Hannah, 2026-11-12: "they probably need to change
// their preferences"). The customer uses it on the pass page and Hannah in
// the Passes panel, with the words in the customer's voice either way.
// `onSave` is where the wiring phase writes the pass; the prototype only
// swaps the words. Client because of the chosen state.

export interface PreferenceDialogProps {
  /** the season dates Settings holds, for the month beside each choice; absent (stories) reads the seed */
  timing?: SeasonTiming
  kind: "turn-on" | "blowout"
  value: TimingPreference
  onSave?: (kind: "turn-on" | "blowout", preference: TimingPreference) => void
  /** the trigger's visible text; "Change" on a pass page row */
  label?: string
  /** the trigger as an outline button (the admin panel) instead of a link */
  asButton?: boolean
}

const NAMES = { "turn-on": "spring turn-on", blowout: "fall blowout" } as const
const QUESTIONS = { "turn-on": "When should we turn your system on?", blowout: "When should we blow out your system?" } as const

export function PreferenceDialog({ timing, kind, value, onSave, label = "Change", asButton = false }: PreferenceDialogProps) {
  const [chosen, setChosen] = useState<TimingPreference>(value)
  const [saved, setSaved] = useState(false)
  const save = () => {
    setSaved(true)
    onSave?.(kind, chosen)
  }
  const reset = (open: boolean) => {
    if (!open) setSaved(false)
  }
  return (
    <Dialog onOpenChange={reset}>
      <DialogTrigger asChild>
        <Button variant={asButton ? "outline" : "link"} size={asButton ? "sm" : "default"} aria-label={`Change when we do your ${NAMES[kind]}`} className={asButton ? undefined : "h-auto px-0 py-1 text-primary-dark"}>
          {label}
        </Button>
      </DialogTrigger>
      <DialogContent data-slot="change-preference-dialog" data-saved={saved} className="sm:max-w-2xl">
        {saved ? (
          <>
            <DialogHeader>
              <DialogTitle className="type-heading text-navy">{`Got it. You asked for ${preferencePhrase(kind, chosen, timing)} for your ${NAMES[kind]}.`}</DialogTitle>
              <DialogDescription className="type-ui-body">{SCHEDULE_NOTE}</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline">Back to my pass</Button>
              </DialogClose>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="type-heading text-navy">{QUESTIONS[kind]}</DialogTitle>
              <DialogDescription className="type-ui-body">You can change this until we set the day.</DialogDescription>
            </DialogHeader>
            <TimingChoice timing={timing} kind={kind} label={QUESTIONS[kind]} value={chosen} onChange={setChosen} />
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline">Keep it</Button>
              </DialogClose>
              <Button onClick={save} disabled={chosen === value}>
                Save
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
