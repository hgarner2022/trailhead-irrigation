"use client"

import type { SeasonTiming } from "@/lib/settings/season-windows"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import type { TimingPreference } from "@/lib/admin/types"
import { TIMING_NEXT, TIMING_NAME, TIMING_UNANSWERED, timingLine, timingQuestion, type TimingKind } from "@/lib/portal/preference-words"
import { PreferencePicker } from "./PreferencePicker"

// Two pieces of one thing, the customer's timing for a visit we schedule for them (docs/plans/2026-11-19-customer-side-design.md, "Account structure (Nov 22 2026)"; Hannah, Nov 22 2026:
// "I would like them to opt in anytime we need their preferences").
//
// `TimingDialog` is the choice itself in a dialog: the question, the three choices (the current one pressed), Save, then the answer in the same dialog so whoever pressed it sees it took.
// `PreferenceAsk` is the quiet banner shown on Home and on the Season Pass tab while we are asking for a visit (the same moment the "Preference request" text and email go out): one line, the
// sentence that says what happens next with the one that says what happens with no answer (Hannah, Nov 30 2026), and one outline button that opens the dialog. When there is nothing to ask the banner is not on the page. `onSave` is where the wiring writes the
// customer's preference for that kind; the prototype only swaps the words. Client because of the chosen state.

export interface TimingDialogProps {
  /** the season dates Settings holds, for the month beside each choice; absent (stories) reads the seed */
  timing?: SeasonTiming
  kind: TimingKind
  value: TimingPreference
  onSave?: (kind: TimingKind, preference: TimingPreference) => void | Promise<unknown>
  /** the trigger's visible text */
  label?: string
  /** the trigger as an outline button (the banner) instead of a link (a row) */
  asButton?: boolean
  /** opened from a Preference request (the banner): the question also says what happens with no answer (`TIMING_UNANSWERED`) */
  asking?: boolean
}

export function TimingDialog({ timing, kind, value, onSave, label = "Change", asButton = false, asking = false }: TimingDialogProps) {
  const [chosen, setChosen] = useState<TimingPreference>(value)
  const [saved, setSaved] = useState(false)
  const [refused, setRefused] = useState("")
  // "Saved" is said only once it is: a refusal answers with its own words and the question stays
  const answer = (result: unknown) => {
    const said = result as { ok?: boolean; message?: string } | undefined
    setRefused(said?.ok === false ? (said.message ?? "") : "")
    setSaved(said?.ok !== false)
  }
  const save = () => {
    const out = onSave?.(kind, chosen)
    if (out instanceof Promise) void out.then(answer)
    else answer(out)
  }
  return (
    <Dialog onOpenChange={(open) => !open && (setSaved(false), setRefused(""))}>
      <DialogTrigger asChild>
        {/* the link sits in a line of text: its touch height reaches over the lines around it and adds no space between them */}
        <Button variant={asButton ? "outline" : "link"} size={asButton ? "default" : "default"} aria-label={`${label}: your ${TIMING_NAME[kind]}`} className={asButton ? undefined : "-my-3 px-0 py-1 text-primary-dark"}>
          {label}
        </Button>
      </DialogTrigger>
      <DialogContent data-slot="timing-dialog" data-saved={saved} className="sm:max-w-2xl">
        {saved ? (
          <>
            <DialogHeader>
              <DialogTitle className="type-heading text-navy">{`Saved: ${timingLine(kind, chosen, timing)}.`}</DialogTitle>
              <DialogDescription className="type-ui-body">{TIMING_NEXT}</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline">Done</Button>
              </DialogClose>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="type-heading text-navy">{timingQuestion(kind)}</DialogTitle>
              <DialogDescription className="type-ui-body">{asking ? `${TIMING_NEXT} ${TIMING_UNANSWERED}` : TIMING_NEXT}</DialogDescription>
            </DialogHeader>
            <PreferencePicker timing={timing} kind={kind} value={chosen} onChange={setChosen} />
            {refused && (
              <p role="alert" className="type-ui-body text-destructive">
                {refused}
              </p>
            )}
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline">Cancel</Button>
              </DialogClose>
              <Button onClick={save}>Save</Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

export interface PreferenceAskProps {
  /** the season dates Settings holds, for the month beside each choice; absent (stories) reads the seed */
  timing?: SeasonTiming
  kind: TimingKind
  /** the choice on file (our recommended until the customer says otherwise) */
  value: TimingPreference
  onSave?: TimingDialogProps["onSave"]
  className?: string
}

export function PreferenceAsk({ timing, kind, value, onSave, className }: PreferenceAskProps) {
  return (
    <section data-slot="preference-ask" data-kind={kind} aria-label="Preference for your next visit" className={`rounded-lg border border-primary-dark/30 bg-primary/5 p-4 ${className ?? ""}`}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
        <div className="min-w-0 flex-1 space-y-1">
          <p className="type-ui-body font-semibold text-foreground">{timingQuestion(kind)}</p>
          <p className="type-ui-body text-foreground">{`${TIMING_NEXT} ${TIMING_UNANSWERED}`}</p>
        </div>
        <TimingDialog timing={timing} kind={kind} value={value} onSave={onSave} label="Pick when" asButton asking />
      </div>
    </section>
  )
}
