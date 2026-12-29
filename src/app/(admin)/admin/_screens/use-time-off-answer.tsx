"use client"

import { useState, type ReactNode } from "react"
import { TimeOffRequestDialog } from "@/components/blocks/TimeOffRequestDialog"
import { useToast } from "@/components/blocks/Toast"
import type { TimeOffRequest } from "@/components/blocks/time-off-requests"
import type { ActionOutcome } from "../(shell)/act"

export type AnswerTimeOff = (id: string, answer: "approve" | "decline", note?: string) => Promise<ActionOutcome<{ told: boolean }>>

/** The one Time off request dialog with what each answer does and says, for Home's row and the person's row in Settings, People. Needs a ToastProvider above. */
export function useTimeOffAnswer(answer: AnswerTimeOff | undefined): { review: (r: TimeOffRequest) => void; dialog: ReactNode } {
  const toast = useToast()
  const [open, setOpen] = useState<TimeOffRequest | null>(null)
  const send = async (r: TimeOffRequest, how: "approve" | "decline", note?: string) => {
    if (!answer) return
    const out = await answer(r.id, how, note)
    if (!out.ok) return void toast(out.message)
    const said = how === "approve" ? "Approved." : "Declined."
    toast(out.data.told ? `${said} ${r.personName.split(" ")[0]} is told by email.` : said)
  }
  const dialog = open && <TimeOffRequestDialog request={open} open onOpenChange={(o) => !o && setOpen(null)} onApprove={(r) => send(r, "approve")} onDecline={(r, note) => send(r, "decline", note)} />
  return { review: setOpen, dialog }
}
