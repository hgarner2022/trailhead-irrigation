"use client"

import { useEffect, useState } from "react"
import type { Outcome } from "./action-types"

// One read of New job's Find a time, held with its answer: `searching` while it runs, then the rows or the API's own words. The query is the key: a new one starts a new read after a short wait (so a zones box being
// typed in asks once), and an answer that arrives after the query changed is dropped. A `null` query reads nothing.

export type FoundState<T> = { status: "idle" } | { status: "searching" } | { status: "results"; found: T } | { status: "error"; message: string }

const WAIT_MS = 250

export function useFoundTimes<Q, T>(read: ((q: Q) => Promise<Outcome<T>>) | undefined, query: Q | null): FoundState<T> {
  const key = query === null || !read ? null : JSON.stringify(query)
  const [answer, setAnswer] = useState<{ key: string; state: FoundState<T> } | null>(null)
  useEffect(() => {
    if (key === null || !read) return
    let current = true
    const timer = setTimeout(() => {
      read(JSON.parse(key) as Q).then(
        (out) => current && setAnswer({ key, state: out.ok ? { status: "results", found: out.data } : { status: "error", message: out.message } }),
        () => current && setAnswer({ key, state: { status: "error", message: "That did not go through. Try again, or call Ryan if it keeps happening." } }),
      )
    }, WAIT_MS)
    return () => {
      current = false
      clearTimeout(timer)
    }
  }, [key, read])
  if (key === null) return { status: "idle" }
  return answer?.key === key ? answer.state : { status: "searching" }
}
