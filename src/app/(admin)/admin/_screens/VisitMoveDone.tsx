"use client"

import { useState } from "react"
import { ConfirmDialog } from "@/components/blocks/ConfirmDialog"
import { FormRow } from "@/components/blocks/FormRow"
import { Input } from "@/components/ui/input"
import { EMPTY_NOT_DONE, NOT_DONE_WORDS, notDoneEffects, notDoneReady, type NotDoneDraft } from "@/lib/admin/not-done-flow"
import { useUndoToast } from "@/components/blocks/UndoToast"
import { NOT_DONE_LABEL, NOT_DONE_REASONS, type NotDoneReason } from "@/lib/admin/visit-defaults"
import type { Visit } from "@/lib/admin/types"
import type { VisitActions, Where } from "./visit-actions-types"
import { SelectField } from "@/components/blocks/SelectField"
import { SplitButton } from "@/components/blocks/SplitButton"

// Not complete: the routine action of a visit that did not happen (Done is the footer's Mark complete, `VisitFooter`; Move is `VisitMove`). A footer button
// that opens ONE `ConfirmDialog`, acts at once and offers Undo for ten seconds (docs/UX_PATTERNS.md); a refusal shows in the API's words in the dialog. Client component.

interface Shown {
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** Not complete (Hannah, Dec 1 2026, one flow for both doors, `src/lib/admin/not-done-flow.ts`): a reason, nothing preselected; "Pick a new day" writes it and opens Move, "Later" writes it and leaves the visit first on Unscheduled. */
export function NotDoneDialog({ visit, actions, open, onOpenChange, onPickDay, onLater }: { visit: Visit; actions?: VisitActions; onPickDay?: () => void; /** "Later" was chosen and written: the visit waits on Unscheduled (the phone leaves the visit for its day) */ onLater?: () => void } & Shown) {
  const [draft, setDraft] = useState<NotDoneDraft>(EMPTY_NOT_DONE)
  const toast = useUndoToast()
  const submit = async (variant?: string) => {
    const effects = notDoneEffects(draft, variant === "later" ? { next: "later" } : { next: "pick-day" }, visit.isPass)
    const mark = effects.find((e) => e.kind === "mark")
    if (!mark || mark.kind !== "mark") return { ok: true as const }
    if (!actions) return (console.info("mark not complete", visit.id, mark.reason), variant === "later" ? onLater?.() : onPickDay?.(), { ok: true as const })
    const out = await actions.markNotDone(visit.id, mark.reason, mark.note)
    if (out.ok) {
      toast("Marked not complete. ", async () => void (await actions.putBack(visit.id, out.data as Where)))
      if (variant !== "later") onPickDay?.()
      else onLater?.()
      setDraft(EMPTY_NOT_DONE)
    }
    return out
  }
  return (
    <ConfirmDialog
      slot="visit-not-done"
      title={NOT_DONE_WORDS.title}
      message={NOT_DONE_WORDS.line}
      open={open}
      onOpenChange={onOpenChange}
      onConfirm={submit}
      renderConfirm={({ confirm, pending }) => (
        <SplitButton label={NOT_DONE_WORDS.primary} menuLabel="More ways" disabled={pending || !notDoneReady(draft)} onClick={() => confirm("pick")} menu={[{ label: NOT_DONE_WORDS.later, disabled: !notDoneReady(draft), onSelect: () => confirm("later") }]} />
      )}
    >
      <FormRow label="Why">
        <SelectField value={draft.reason} onChange={(e) => setDraft({ ...draft, reason: e.target.value as NotDoneReason })}>
          <option value="" disabled hidden />
          {NOT_DONE_REASONS.map((r) => (
            <option key={r} value={r}>
              {NOT_DONE_LABEL[r]}
            </option>
          ))}
        </SelectField>
      </FormRow>
      {draft.reason === "other" && <Input aria-label="What happened" value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} placeholder="What happened" className="min-h-(--control-touch)" />}
    </ConfirmDialog>
  )
}
