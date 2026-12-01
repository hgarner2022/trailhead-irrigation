// The field's outbox (Dec 1 2026, parity matrix O1; flows doc, Step 0 decision (e)). Pure: a reducer and its words, no I/O, so every behaviour is tested.
//
// Reads come from the phone's copy of the day. Only three writes wait for signal and go later, in the order they were made: a note, a photo and Mark done. Everything else needs signal and says so in the words
// the app already has ("No signal."): Book a job, Send a quote, a card Collect (a card tap is never queued) and anything that texts the customer. Each waiting write has a key made on the phone (`keyOf`), sent with the
// write, so a replay after a dropped answer is the same write and the server answers the one it already has (the API's own idempotency; `photos.add` already answers the same photo for the same file).
// A replay the server refuses is kept, with the refusal in the server's words (a record that is gone reads "That page is not here.", as RecordStates has it), and waits for the person: Try again or Remove.

export type OutboxKind = "note" | "photo" | "mark-done"

export interface OutboxEntry {
  /** made on the phone: kind, visit and a counter; the server's idempotency key for this write */
  key: string
  kind: OutboxKind
  visitId: string
  /** the note's words, the photo's file name; Mark done has none */
  payload?: string
  /** how many times it has been sent */
  attempts: number
  status: "waiting" | "sending" | "refused"
  /** the refusal, in the server's words */
  refusal?: string
}

export interface OutboxState {
  online: boolean
  seq: number
  entries: OutboxEntry[]
}

export type OutboxAction =
  | { type: "offline" }
  | { type: "online" }
  | { type: "enqueue"; kind: OutboxKind; visitId: string; payload?: string }
  | { type: "sending"; key: string }
  | { type: "sent"; key: string }
  | { type: "refused"; key: string; words: string }
  /** a dropped answer: back to waiting, to be sent again with the same key */
  | { type: "dropped"; key: string }
  | { type: "retry"; key: string }
  | { type: "remove"; key: string }

export const initialOutbox = (online = true): OutboxState => ({ online, seq: 0, entries: [] })

const keyOf = (kind: OutboxKind, visitId: string, n: number) => `${kind}:${visitId}:${n}`
const map = (s: OutboxState, key: string, f: (e: OutboxEntry) => OutboxEntry): OutboxState => ({ ...s, entries: s.entries.map((e) => (e.key === key ? f(e) : e)) })

export function outboxReduce(s: OutboxState, a: OutboxAction): OutboxState {
  switch (a.type) {
    case "offline":
      // a write that was going out when the signal went comes back to waiting
      return { ...s, online: false, entries: s.entries.map((e) => (e.status === "sending" ? { ...e, status: "waiting" } : e)) }
    case "online":
      return { ...s, online: true }
    case "enqueue": {
      // Mark done waits once per visit: pressing it twice is one write
      if (a.kind === "mark-done" && s.entries.some((e) => e.kind === "mark-done" && e.visitId === a.visitId)) return s
      return { ...s, seq: s.seq + 1, entries: [...s.entries, { key: keyOf(a.kind, a.visitId, s.seq + 1), kind: a.kind, visitId: a.visitId, ...(a.payload ? { payload: a.payload } : {}), attempts: 0, status: "waiting" }] }
    }
    case "sending":
      return map(s, a.key, (e) => ({ ...e, status: "sending", attempts: e.attempts + 1 }))
    case "sent":
      return { ...s, entries: s.entries.filter((e) => e.key !== a.key) }
    case "dropped":
      return map(s, a.key, (e) => ({ ...e, status: "waiting" }))
    case "refused":
      return map(s, a.key, (e) => ({ ...e, status: "refused", refusal: a.words }))
    case "retry":
      return map(s, a.key, (e) => (e.status === "refused" ? { ...e, status: "waiting", refusal: undefined } : e))
    case "remove":
      return { ...s, entries: s.entries.filter((e) => e.key !== a.key) }
  }
}

/** What waits to go, in the order it was made. A write that is refused is not "waiting to send": it needs the person. */
export const waitingOf = (s: OutboxState) => s.entries.filter((e) => e.status !== "refused")
export const refusedOf = (s: OutboxState) => s.entries.filter((e) => e.status === "refused")
/** The next write to send now: online, in order, and only when nothing is already going (one at a time keeps the order). */
export function nextToSend(s: OutboxState): OutboxEntry | undefined {
  if (!s.online || s.entries.some((e) => e.status === "sending")) return undefined
  return s.entries.find((e) => e.status === "waiting")
}
/** Does this visit have a write waiting (a Waiting to send mark on its row)? */
export const waitingFor = (s: OutboxState, visitId: string) => waitingOf(s).some((e) => e.visitId === visitId)
export const markedDone = (s: OutboxState, visitId: string) => s.entries.some((e) => e.kind === "mark-done" && e.visitId === visitId && e.status !== "refused")

/** The actions that need signal. Offline they say so in the app's existing words and do nothing. */
export type NeedsSignal = "book" | "quote" | "collect-card" | "text" | "on-my-way"
export const NO_SIGNAL = "No signal."
export const signalWords = (online: boolean): string | null => (online ? null : NO_SIGNAL)
/** The words for a replay the server refused: its own message; a record that is gone reads as the office's not-found page. */
export function refusalWords(serverMessage: string | undefined, gone = false): string {
  if (gone) return "That page is not here."
  return serverMessage && serverMessage.trim() ? serverMessage.trim() : "Try again."
}
