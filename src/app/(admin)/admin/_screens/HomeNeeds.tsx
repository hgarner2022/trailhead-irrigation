"use client"

import { NeedsAttention, type NeedsAttentionProps } from "@/components/blocks/NeedsAttention"
import { NeedsGroups } from "@/components/blocks/NeedsGroups"
import type { TimeOffRequest } from "@/components/blocks/time-off-requests"
import { useTimeOffAnswer, type AnswerTimeOff } from "./use-time-off-answer"

// Home's Needs action with the one row that is answered in place: a time off request's Review opens the request with Approve and Decline.

export interface HomeNeedsProps extends NeedsAttentionProps {
  requests?: readonly TimeOffRequest[]
  onAnswer?: AnswerTimeOff
  /** PROTOTYPE (docs/plans/2027-01-01-home-needs-action-research.md): one line per kind with its count, and the news apart as Updates. Nothing in the app passes it yet. */
  grouped?: boolean
  updatesSeenAt?: string
  defaultOpen?: readonly string[]
}

export function HomeNeeds({ requests = [], onAnswer, onAction, grouped = false, updatesSeenAt, defaultOpen, ...rest }: HomeNeedsProps) {
  const { review, dialog } = useTimeOffAnswer(onAnswer)
  const List = grouped ? NeedsGroups : NeedsAttention
  const extra = grouped ? { updatesSeenAt, defaultOpen } : {}
  return (
    <>
      <List
        {...rest}
        {...extra}
        onAction={
          onAction &&
          (async (item) => {
            if (item.kind !== "time-off-request") return onAction(item)
            const request = requests.find((r) => r.id === item.key)
            if (request) review(request)
          })
        }
      />
      {dialog}
    </>
  )
}
