"use client"

import { useCompany } from "@/components/blocks/company-context"
import { callLine } from "@/lib/settings/company"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { DIALOG_TITLE } from "@/components/blocks/dialog-styles"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"

// The one cancel link on the pass page and the dialog it opens: the plain
// consequence first, then, once confirmed, the answer in the same dialog so
// the customer sees that something happened. `onConfirm` is where the wiring
// phase cancels the pass; the prototype only swaps the words. Client because
// of the confirmed state; PassPageScreen stays a server component.

/** What a server action answers: `ok: false` keeps the dialog open with the message. Anything else counts as done. */
export type ActionResult = { ok: boolean; message?: string } | void

export interface CancelPassDialogProps {
  onConfirm?: () => ActionResult | Promise<ActionResult>
  /** the home this pass is for, when the customer has a pass for another home too: the dialog names it */
  at?: string
}

export function CancelPassDialog({ onConfirm, at }: CancelPassDialogProps) {
  const [confirmed, setConfirmed] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const failed = `We couldn't cancel your pass. Try again. ${callLine(useCompany())}`
  const confirm = async () => {
    setError(null)
    const run = onConfirm?.()
    if (run && typeof (run as Promise<ActionResult>).then === "function") {
      setPending(true)
      try {
        const result = await run
        if (result && result.ok === false) {
          setError(result.message ?? failed)
          return
        }
      } catch {
        setError(failed)
        return
      } finally {
        setPending(false)
      }
    } else if (run && (run as { ok?: boolean }).ok === false) {
      setError((run as { message?: string }).message ?? failed)
      return
    }
    setConfirmed(true)
  }
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="link" className="h-auto px-0 py-2 text-destructive">
          Cancel my pass
        </Button>
      </DialogTrigger>
      <DialogContent data-slot="cancel-pass-dialog" data-confirmed={confirmed}>
        {confirmed ? (
          <>
            <DialogHeader>
              <DialogTitle className={DIALOG_TITLE}>Your pass is canceled.</DialogTitle>
              <DialogDescription className="type-body">{at ? `${at}. Nothing further is charged for this pass.` : "Nothing further is charged."}</DialogDescription>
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
              <DialogTitle className={DIALOG_TITLE}>Cancel your Season Pass?</DialogTitle>
              <DialogDescription className="type-body">{at ? `${at}. Nothing further is charged for this pass, and its remaining visits come off the schedule.` : "Nothing further is charged. Your remaining visits come off the schedule."}</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline">Keep my pass</Button>
              </DialogClose>
              <Button onClick={confirm} disabled={pending} variant="destructive">
                Cancel my pass
              </Button>
            </DialogFooter>
            {error && (
              <p role="alert" className="type-meta text-destructive">
                {error}
              </p>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
