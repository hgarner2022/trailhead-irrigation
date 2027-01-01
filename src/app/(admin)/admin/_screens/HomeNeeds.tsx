"use client"

import { useSyncExternalStore } from "react"
import { NeedsAttention, type NeedsAttentionProps } from "@/components/blocks/NeedsAttention"
import { NeedsGroups } from "@/components/blocks/NeedsGroups"
import type { TimeOffRequest } from "@/components/blocks/time-off-requests"
import { useTimeOffAnswer, type AnswerTimeOff } from "./use-time-off-answer"

// Home's Needs action with the one row that is answered in place: a time off request's Review opens the request with Approve and Decline.

const SEEN_KEY = "trailhead.home.updates-seen"
/** later than any time: nothing is new yet */
const UNREAD = "9999"

const noChange = () => () => {}
const readSeen = () => {
  try {
    return window.localStorage.getItem(SEEN_KEY) ?? ""
  } catch {
    return ""
  }
}

export interface HomeNeedsProps extends NeedsAttentionProps {
  requests?: readonly TimeOffRequest[]
  onAnswer?: AnswerTimeOff
  /** one line per kind with its count, and the news apart as Updates (docs/plans/2027-01-01-home-needs-action-research.md); Home's own list since Jan 1 2027 */
  grouped?: boolean
  updatesSeenAt?: string
  defaultOpen?: readonly string[]
}

export function HomeNeeds({ requests = [], onAnswer, onAction, grouped = false, updatesSeenAt, defaultOpen, ...rest }: HomeNeedsProps) {
  const { review, dialog } = useTimeOffAnswer(onAnswer)
  // When Updates was last opened, kept per browser (a story or a test hands `updatesSeenAt` and nothing is stored). On the server, and until the browser has been read, nothing is counted as new, so the count never flashes.
  const stored = useSyncExternalStore(noChange, readSeen, () => UNREAD)
  const seen = updatesSeenAt ?? stored
  const looked = () => {
    if (updatesSeenAt !== undefined) return
    try {
      window.localStorage.setItem(SEEN_KEY, new Date().toISOString())
    } catch {
      // storage blocked: the count stays until the page is read again
    }
  }
  const List = grouped ? NeedsGroups : NeedsAttention
  const extra = grouped ? { updatesSeenAt: seen, defaultOpen, onUpdatesOpen: looked } : {}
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
