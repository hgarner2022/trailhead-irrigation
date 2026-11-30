"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import type { Pass, PassVisit, TimingPreference } from "@/lib/admin/types"
import { preferenceOf, writtenDate } from "@/lib/admin/format"
import { cn } from "@/lib/utils"
import { dayLaterLine } from "@/lib/portal/channel-words"
import { FormRow } from "./FormRow"
import { optionClass } from "./option-styles"
import { PreferenceDialog } from "./PreferenceDialog"

// The things that can be done to a live pass, the same for the customer on
// the pass page and for Hannah in the Passes panel (the review's rule:
// whatever the customer can do, the admin can do for them): add the July
// inspection when the pass has none, change a timing preference while the
// visit has no day, and, for the office only, cancel one visit with the one cancel flow's words and an optional reason (a customer cancels a
// visit with the visit page's one Cancel visit sheet, on the visit's own line; journeys audit finding 20). Each is a small
// dialog that says the consequence first and then the answer. The prototype
// only calls the handlers; the wiring plan's passes.addInspection,
// passes.updatePreference and passes.skipVisit do the work.

export interface PassActionsProps {
  pass: Pass
  onAddInspection?: (passId: string) => void
  onChangePreference?: (kind: "turn-on" | "blowout", preference: TimingPreference) => void
  /** the office cancel of one pass visit, with the optional reason (`passes.skipVisit`) */
  onSkip?: (passId: string, kind: PassVisit["kind"], reason?: string) => SkipResult | Promise<SkipResult>
  /** which actions to show; all by default ("skip" is the office's only) */
  include?: ("inspection" | "preference" | "skip")[]
  /** the customer's words ("my", "you") or the admin's ("the", "the customer") */
  voice?: "customer" | "admin"
  className?: string
}

const NAMES: Record<PassVisit["kind"], string> = { "turn-on": "Spring turn-on", inspection: "Mid-season inspection", blowout: "Fall blowout" }

export const hasInspection = (pass: Pass) => pass.visits.some((v) => v.kind === "inspection")
export const canSkip = (visit: PassVisit) => !visit.completedAt
export const canChange = (visit: PassVisit): visit is PassVisit & { kind: "turn-on" | "blowout" } => visit.kind !== "inspection" && !visit.scheduledAt && !visit.completedAt

function AddInspectionDialog({ pass, voice, onAdd }: { pass: Pass; voice: "customer" | "admin"; onAdd?: (passId: string) => void }) {
  const [done, setDone] = useState(false)
  const add = () => {
    setDone(true)
    onAdd?.(pass.id)
  }
  const who = voice === "customer" ? "your" : "the"
  return (
    <Dialog onOpenChange={(open) => !open && setDone(false)}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          Add July inspection
        </Button>
      </DialogTrigger>
      <DialogContent data-slot="add-inspection-dialog" data-done={done}>
        {done ? (
          <>
            <DialogHeader>
              <DialogTitle className="type-heading text-navy">The July inspection is on {who} pass.</DialogTitle>
              <DialogDescription className="text-base">You pay after the visit, like the others. {dayLaterLine()}</DialogDescription>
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
              <DialogTitle className="type-heading text-navy">Add the mid-season inspection?</DialogTitle>
              <DialogDescription className="text-base">In July we run every zone and look for coverage gaps, clogged nozzles and zones that run long. We adjust what we find. You pay after the visit, at the per-zone rate.</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline">Not now</Button>
              </DialogClose>
              <Button onClick={add}>Add it</Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

/** What the cancel action answers: `ok: false` keeps the dialog open with the handler's words. */
export type SkipResult = { ok: boolean; message?: string } | void

/** The words a failed cancel shows, the Cancel visit sheet's. */
const CANCEL_FAILED = "We couldn't cancel that."

/**
 * The office's Cancel a visit in "Change the pass", folded into the one cancel flow (journeys audit, Nov 30 2026): the same word Cancel, the same consequence, one optional reason
 * box, the destructive "Cancel visit", and the server's own rules (`passes.skipVisit`: a pass visit becomes the pass skip, its line canceled; staff are not held to the 24-hour cut-off,
 * so every visit not done is offered). The customer cancels from the visit's own line with the Cancel visit sheet.
 */
function SkipVisitDialog({ pass, onSkip }: { pass: Pass; onSkip?: PassActionsProps["onSkip"] }) {
  const choices = pass.visits.filter(canSkip)
  const [chosen, setChosen] = useState<PassVisit["kind"] | null>(null)
  const [reason, setReason] = useState("")
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<PassVisit["kind"] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const skip = async () => {
    if (!chosen) return
    setError(null)
    setBusy(true)
    try {
      const result = await onSkip?.(pass.id, chosen, reason.trim() || undefined)
      if (result && result.ok === false) return setError(result.message ?? CANCEL_FAILED)
      setDone(chosen)
    } catch {
      setError(CANCEL_FAILED)
    } finally {
      setBusy(false)
    }
  }
  const reset = (open: boolean) => {
    if (!open) {
      setChosen(null)
      setReason("")
      setDone(null)
      setError(null)
    }
  }
  return (
    <Dialog onOpenChange={reset}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" disabled={choices.length === 0}>
          Cancel a visit
        </Button>
      </DialogTrigger>
      <DialogContent data-slot="skip-visit-dialog" data-done={done ?? undefined}>
        {done ? (
          <>
            <DialogHeader>
              <DialogTitle className="type-heading text-navy">{`${NAMES[done]} canceled.`}</DialogTitle>
              <DialogDescription className="text-base">Nothing is charged for it and the other visits stay as they are.</DialogDescription>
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
              <DialogTitle className="type-heading text-navy">Cancel which visit?</DialogTitle>
              <DialogDescription className="text-base">The canceled visit comes off the schedule and is not charged. The pass stays.</DialogDescription>
            </DialogHeader>
            <div role="radiogroup" aria-label="Visit to cancel" className="grid gap-2">
              {choices.map((visit) => {
                const pressed = chosen === visit.kind
                return (
                  <button
                    key={visit.kind}
                    type="button"
                    role="radio"
                    aria-checked={pressed}
                    onClick={() => setChosen(visit.kind)}
                    className={cn(optionClass({ selected: pressed }), "flex items-center justify-between px-4 py-3 text-left")}
                  >
                    <span className="font-medium">{NAMES[visit.kind]}</span>
                    <span className={cn("text-sm", pressed ? "text-white/80" : "text-muted-foreground")}>{visit.scheduledAt ? writtenDate(visit.scheduledAt) : visit.window}</span>
                  </button>
                )
              })}
            </div>
            <FormRow label="Reason" hint="Optional.">
              <Textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} rows={2} />
            </FormRow>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline">Keep them all</Button>
              </DialogClose>
              <Button onClick={skip} disabled={!chosen || busy} variant="destructive">
                Cancel visit
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

export function PassActions({ pass, onAddInspection, onChangePreference, onSkip, include = ["inspection", "preference", "skip"], voice = "customer", className }: PassActionsProps) {
  if (pass.status !== "active") return null
  const changeable = pass.visits.filter(canChange)
  return (
    <div data-slot="pass-actions" className={cn("flex flex-wrap gap-2", className)}>
      {include.includes("inspection") && !hasInspection(pass) && <AddInspectionDialog pass={pass} voice={voice} onAdd={onAddInspection} />}
      {include.includes("preference") &&
        changeable.map((visit) => {
          const value = preferenceOf(pass, visit.kind)
          return value ? <PreferenceDialog key={visit.kind} kind={visit.kind} value={value} onSave={onChangePreference} asButton label={`Change ${visit.kind === "turn-on" ? "turn-on" : "blowout"}`} /> : null
        })}
      {include.includes("skip") && voice === "admin" && <SkipVisitDialog pass={pass} onSkip={onSkip} />}
    </div>
  )
}
