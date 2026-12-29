"use client"

import { useState } from "react"
import { FormRow } from "@/components/blocks/FormRow"
import { NeedsAttention } from "@/components/blocks/NeedsAttention"
import { PageHeader } from "@/components/blocks/PageHeader"
import { SectionCard } from "@/components/blocks/SectionCard"
import { TimeOffRequestDialog } from "@/components/blocks/TimeOffRequestDialog"
import { TimeOffRequests } from "@/components/blocks/TimeOffRequests"
import { ToastProvider, useToast } from "@/components/blocks/Toast"
import { requestRowWords, type TimeOffRequest } from "@/components/blocks/time-off-requests"
import type { Attention } from "@/lib/admin/types"

// PROTOTYPE (Storybook only; docs/plans/2026-12-28-personal-settings-time-off-research.md): the admin's side of a time off request, in the two places
// it shows. `HomeRequest` is Home's Needs action with the request's row ("Time off request: Aaron Lee asked for Fri, Apr 23", Review); `PeopleRequest`
// is the person's Time off row in Settings, People with the request waiting. Both open the ONE `TimeOffRequestDialog`. Approve makes it time off and
// the row goes; Decline keeps it with the admin's line. The person is told by email (not drawn here).

function useRequests(initial: readonly TimeOffRequest[], openFirst = false) {
  const toast = useToast()
  const [list, setList] = useState(initial)
  const [open, setOpen] = useState<TimeOffRequest | null>(() => (openFirst ? initial.find((r) => r.state === "pending") ?? null : null))
  const first = (r: TimeOffRequest) => r.personName.split(" ")[0]
  const dialog = open && (
    <TimeOffRequestDialog
      request={open}
      open
      onOpenChange={(o) => !o && setOpen(null)}
      onApprove={(r) => {
        setList((l) => l.map((x) => (x.id === r.id ? { ...x, state: "approved" } : x)))
        toast(`Approved. ${first(r)} is told by email.`)
      }}
      onDecline={(r, note) => {
        setList((l) => l.map((x) => (x.id === r.id ? { ...x, state: "declined", declineNote: note } : x)))
        toast(`Declined. ${first(r)} is told by email.`)
      }}
    />
  )
  return { list, setOpen, dialog }
}

export interface ApprovalProps {
  requests: readonly TimeOffRequest[]
  /** ISO, what the row's age is measured from */
  now: string
  /** the dialog starts open on the first waiting request (a story) */
  defaultOpen?: boolean
}

export function HomeRequest(props: ApprovalProps) {
  return (
    <ToastProvider>
      <HomeRows {...props} />
    </ToastProvider>
  )
}

function HomeRows({ requests, now, defaultOpen }: ApprovalProps) {
  const { list, setOpen, dialog } = useRequests(requests, defaultOpen)
  const waiting = list.filter((r) => r.state === "pending")
  const items: Attention[] = waiting.map((r) => ({ kind: "time-off-request", key: r.id, message: requestRowWords(r), since: new Date(Date.parse(now) - 25 * 60_000).toISOString() }))
  return (
    <div className="space-y-6">
      <PageHeader title="Today" context="Wednesday, April 14" />
      <SectionCard title="Needs action" id="home-needs" className="max-w-3xl">
        <NeedsAttention
          items={items}
          now={now}
          onAction={async (item) => {
            const r = list.find((x) => x.id === item.key)
            if (r) setOpen(r)
          }}
        />
      </SectionCard>
      {dialog}
    </div>
  )
}

export function PeopleRequest(props: ApprovalProps) {
  return (
    <ToastProvider>
      <PeopleRow {...props} />
    </ToastProvider>
  )
}

function PeopleRow({ requests }: ApprovalProps) {
  const { list, setOpen, dialog } = useRequests(requests)
  return (
    <div className="space-y-6">
      <PageHeader title="Settings" />
      <SectionCard title={requests[0]?.personName ?? "Person"} id="people-person" className="max-w-3xl">
        <FormRow label="Time off" inline hint="Days off and hours blocked. The Schedule draws them and offers nothing in them.">
          <TimeOffRequests list={list.filter((r) => r.state !== "declined")} audience="approver" unnamed onReview={setOpen} none="None" />
        </FormRow>
      </SectionCard>
      {dialog}
    </div>
  )
}
