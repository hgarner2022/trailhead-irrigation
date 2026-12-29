"use client"

import { NeedsAttention, type NeedsAttentionProps } from "@/components/blocks/NeedsAttention"
import type { TimeOffRequest } from "@/components/blocks/time-off-requests"
import { useTimeOffAnswer, type AnswerTimeOff } from "./use-time-off-answer"

// Home's Needs action with the one row that is answered in place: a time off request's Review opens the request with Approve and Decline.

export interface HomeNeedsProps extends NeedsAttentionProps {
  requests?: readonly TimeOffRequest[]
  onAnswer?: AnswerTimeOff
}

export function HomeNeeds({ requests = [], onAnswer, onAction, ...rest }: HomeNeedsProps) {
  const { review, dialog } = useTimeOffAnswer(onAnswer)
  return (
    <>
      <NeedsAttention
        {...rest}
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
