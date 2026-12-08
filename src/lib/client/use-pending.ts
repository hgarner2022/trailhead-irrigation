"use client"

import { useCallback, useState } from "react"

/**
 * `[pending, run]`: runs an async action and says whether it is still running, like `useTransition` but without making the action a React
 * async transition. An admin action calls a server action, and the router answers a server action that refreshed the page with its own
 * transition; React holds every transition that starts while an async transition is pending until that one ends, so a button's own
 * `useTransition` can keep the page's fresh data from reaching the screen. A plain pending flag leaves the router's update alone.
 */
export function usePending(): [boolean, (action: () => Promise<unknown>) => void] {
  const [pending, setPending] = useState(false)
  const run = useCallback((action: () => Promise<unknown>) => {
    setPending(true)
    void action().finally(() => setPending(false))
  }, [])
  return [pending, run]
}
