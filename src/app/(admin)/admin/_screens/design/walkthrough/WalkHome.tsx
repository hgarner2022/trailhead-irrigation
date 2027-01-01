"use client"

import { useMemo, useState } from "react"
import { VisitPeek } from "@/components/blocks/VisitPeek"
import { attentionLabel } from "@/components/blocks/needs-attention-action"
import { useToast } from "@/components/blocks/Toast"
import { useUndoToast } from "@/components/blocks/Toast"
import type { Attention } from "@/lib/admin/types"
import { hoursWords } from "@/lib/admin/day-fill"
import { HomeScreen } from "../../HomeScreen"
import { useWorldState } from "../schedule-world-store"
import { visitWhen } from "../schedule-prototype-model"
import { HOME_NOW, homeData, walkMoney } from "./walk-home"
import { walkSchedule } from "./walk-schedule"
import { WALK_PEOPLE, WALK_SCHEDULE_TODAY } from "./visits-data"
import { HomeRequestRows } from "./WalkRequests"
import { CollectDialog, CopyDialog } from "../CustomerDialogs"
import { cardLinkCopy } from "../confirm-copy"
import { contactOf, customerIdOf, rowOf } from "./jobs-data"
import { useWalkMessages } from "./walk-messages"
import { customerPage } from "./data"

// Home over the Schedule's own calendar (docs/plans/2026-11-30-panels-to-pages-plan.md, decision 3): a stop on Home is a visit, so it PEEKS, the same
// slim `VisitPeek` the Schedule opens (Edit, Mark complete for today or earlier, Open job), and the page stays under it. Open job, and Edit (which lives on the
// job page), go to the job's page with that visit in focus; a job or a customer is never a peek. Mark complete marks it on the one calendar, so Home's Today
// and the Schedule agree.

const rowKey = (a: Attention) => `${a.kind}-${a.key ?? a.passId ?? a.visitId ?? ""}`

// Each Needs action button does what the same control does elsewhere in this prototype (round 5, Dec 4 2026): Open visit, Open job and Open customer go to that record's page; Mark complete marks the visit on the one calendar and
// opens "How is this paid?" (`CollectDialog`, the customer page's own); Send card link opens the customer page's Send the card link confirmation; Retry takes the row off the list with the standard Undo toast.
export function WalkHome({ onOpenJob, onOpenCustomer }: { onOpenJob: (id: string, visit?: string) => void; onOpenCustomer?: (id: string) => void }) {
  const store = walkSchedule()
  const state = useWorldState(store)
  const toast = useToast()
  const undoToast = useUndoToast()
  const [gone, setGone] = useState<readonly string[]>([])
  const [collect, setCollect] = useState<string | null>(null)
  const [cardLink, setCardLink] = useState<Attention | null>(null)
  // a customer's text that waits is a Customers row, in the backend's words; it opens that conversation in the Messages drawer and goes when the thread is read
  const messages = useWalkMessages()
  const replies = messages?.rows
  const data = useMemo(() => { const d = homeData(state); return { ...d, attention: [...(replies ?? []), ...d.attention].filter((a) => !gone.includes(rowKey(a))) } }, [state, gone, replies])
  const [open, setOpen] = useState<string | null>(null)
  const visit = open ? state.visits.find((v) => v.id === open) : undefined
  // in this world a one-visit job's id is its visit's id, as the Schedule's Open job reads it
  const toJob = (id: string) => (setOpen(null), onOpenJob(id))
  const customerOf = (a: Attention) => a.customerId ?? (a.visitId ? customerIdOf(state.meta[a.visitId]?.customer ?? "") : a.jobId ? customerIdOf(rowOf(a.jobId)?.name ?? "") : undefined)
  const onAttentionAction = async (a: Attention) => {
    const label = attentionLabel(a)
    if (a.kind === "text-reply") messages?.open(a.key!)
    else if (label === "Mark complete" && a.visitId) {
      store.dispatch({ type: "mark-done", id: a.visitId })
      setCollect(a.visitId)
    } else if (label === "Send card link") setCardLink(a)
    else if (label === "Retry") {
      const key = rowKey(a)
      setGone((g) => [...g, key])
      undoToast("Retrying that task.", () => setGone((g) => g.filter((k) => k !== key)))
    } else if (label === "Open customer") {
      const id = customerOf(a)
      if (id) onOpenCustomer?.(id)
    } else if (a.visitId) onOpenJob(a.visitId)
    else if (a.jobId) onOpenJob(a.jobId)
    else if (a.customerId) onOpenCustomer?.(a.customerId)
  }
  const collectVisit = collect ? state.visits.find((v) => v.id === collect) : undefined
  const collectName = collectVisit ? (state.meta[collectVisit.id]?.customer ?? collectVisit.name) : ""
  // a failed card is the customer's own row (Jan 1 2027): it names the customer, not a visit or a job
  const cardName = cardLink ? (state.meta[cardLink.visitId ?? ""]?.customer ?? rowOf(cardLink.jobId ?? "")?.name ?? (cardLink.customerId ? customerPage(cardLink.customerId)?.name : undefined) ?? "") : ""
  const reach = (name: string) => ({ first: name.split(" ")[0] ?? name, channel: "text" as const, phone: contactOf(name).text, email: contactOf(name).email })
  return (
    <>
      <HomeScreen data={data} today={HOME_NOW} needsActionLead={<HomeRequestRows />} onOpenVisit={setOpen} onAttentionAction={onAttentionAction} onDismiss={async () => ({ ok: true })} />
      {collectVisit && <CollectDialog who={reach(collectName)} amount={walkMoney(collectVisit.id).price} onClose={() => setCollect(null)} onPaid={() => toast("Marked complete")} />}
      {cardLink && <CopyDialog copy={cardLinkCopy(reach(cardName))} onClose={() => setCardLink(null)} onDone={() => toast(`Card link texted to ${reach(cardName).first}`)} />}
      {visit && (
        <VisitPeek
          customer={state.meta[visit.id]?.customer ?? visit.name}
          service={visit.service}
          when={visitWhen(visit)}
          length={hoursWords(visit.minutes)}
          who={WALK_PEOPLE.find((p) => p.id === visit.personId)?.name ?? "No one yet"}
          address={`${visit.title}, ${visit.town}`}
          job={`${visit.service} at ${visit.title}`}
          done={visit.done}
          waiting={visit.waiting}
          canMarkDone={visit.day <= WALK_SCHEDULE_TODAY && !visit.done}
          className="md:fixed md:inset-y-0 md:right-0 md:z-40 md:w-[360px] md:border-l md:border-border md:shadow-xl"
          onEdit={() => toJob(visit.id)}
          onMarkDone={() => store.dispatch({ type: "mark-done", id: visit.id })}
          onOpenJob={() => toJob(visit.id)}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  )
}
