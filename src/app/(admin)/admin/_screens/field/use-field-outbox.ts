"use client"

import { useCallback, useEffect, useReducer, useRef } from "react"
import { initialOutbox, nextToSend, outboxReduce, refusalWords, type OutboxEntry, type OutboxKind } from "./field-outbox"

// The outbox in a screen (Dec 1 2026, parity matrix O1): the reducer of `field-outbox.ts` plus a pump that sends one waiting write at a time, in order, the moment there is signal. `online` is the phone's own
// (`navigator.onLine` and its events) unless a story holds it with `offline`. A write is always queued and then sent, so there is one path whether the signal is there or not; the key is the write's idempotency key.

/** a write whose answer never came is tried again after this long, with the same key */
const RESEND_AFTER_MS = 3000

export type SendAnswer = { ok: true } | { ok: false; message?: string; gone?: boolean }

export function useFieldOutbox({ send, offline }: { send: (entry: OutboxEntry) => Promise<SendAnswer>; offline?: boolean }) {
  const [state, dispatch] = useReducer(outboxReduce, undefined, () => initialOutbox(offline === undefined ? true : !offline))
  const sendRef = useRef(send)
  useEffect(() => {
    sendRef.current = send
  })
  // the phone's own signal, unless a story holds it
  useEffect(() => {
    if (offline !== undefined) return void dispatch({ type: offline ? "offline" : "online" })
    const up = () => dispatch({ type: "online" })
    const down = () => dispatch({ type: "offline" })
    dispatch({ type: navigator.onLine ? "online" : "offline" })
    window.addEventListener("online", up)
    window.addEventListener("offline", down)
    return () => (window.removeEventListener("online", up), window.removeEventListener("offline", down))
  }, [offline])
  const next = nextToSend(state)
  useEffect(() => {
    if (!next) return
    dispatch({ type: "sending", key: next.key })
    sendRef
      .current(next)
      .then((a) => dispatch(a.ok ? { type: "sent", key: next.key } : { type: "refused", key: next.key, words: refusalWords(a.message, a.gone) }))
      // an answer that never came: the write may or may not have arrived, so it is sent again with the same key
      .catch(() => void setTimeout(() => dispatch({ type: "dropped", key: next.key }), RESEND_AFTER_MS))
  }, [next?.key, next?.attempts]) // eslint-disable-line react-hooks/exhaustive-deps
  const enqueue = useCallback((kind: OutboxKind, visitId: string, payload?: string) => dispatch({ type: "enqueue", kind, visitId, payload }), [])
  return { state, enqueue, retry: (key: string) => dispatch({ type: "retry", key }), remove: (key: string) => dispatch({ type: "remove", key }) }
}
