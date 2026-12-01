import { describe, expect, it } from "vitest"
import { initialOutbox, markedDone, nextToSend, NO_SIGNAL, outboxReduce as r, refusalWords, refusedOf, signalWords, waitingFor, waitingOf, type OutboxAction, type OutboxState } from "./field-outbox"

const run = (actions: OutboxAction[], from: OutboxState = initialOutbox(false)) => actions.reduce(r, from)

describe("the field outbox", () => {
  it("queues a note, a photo and Mark done in the order they were made, each with its own key", () => {
    const s = run([
      { type: "enqueue", kind: "note", visitId: "f2", payload: "Gate sticks" },
      { type: "enqueue", kind: "photo", visitId: "f2", payload: "IMG_1.jpg" },
      { type: "enqueue", kind: "mark-done", visitId: "f2" },
    ])
    expect(s.entries.map((e) => e.kind)).toEqual(["note", "photo", "mark-done"])
    expect(new Set(s.entries.map((e) => e.key)).size).toBe(3)
    expect(waitingOf(s)).toHaveLength(3)
    expect(waitingFor(s, "f2")).toBe(true)
    expect(waitingFor(s, "f3")).toBe(false)
  })
  it("Mark done pressed twice is one write", () => {
    const s = run([{ type: "enqueue", kind: "mark-done", visitId: "f2" }, { type: "enqueue", kind: "mark-done", visitId: "f2" }])
    expect(s.entries).toHaveLength(1)
    expect(markedDone(s, "f2")).toBe(true)
  })
  it("sends nothing offline, then one at a time in order once the signal is back", () => {
    let s = run([{ type: "enqueue", kind: "note", visitId: "f2", payload: "a" }, { type: "enqueue", kind: "mark-done", visitId: "f2" }])
    expect(nextToSend(s)).toBeUndefined()
    s = r(s, { type: "online" })
    const first = nextToSend(s)!
    expect(first.kind).toBe("note")
    s = r(s, { type: "sending", key: first.key })
    expect(nextToSend(s)).toBeUndefined()
    s = r(s, { type: "sent", key: first.key })
    expect(nextToSend(s)?.kind).toBe("mark-done")
  })
  it("a dropped answer goes back to waiting and is sent again with the same key", () => {
    let s = run([{ type: "enqueue", kind: "mark-done", visitId: "f2" }, { type: "online" }])
    const e = nextToSend(s)!
    s = r(s, { type: "sending", key: e.key })
    s = r(s, { type: "dropped", key: e.key })
    const again = nextToSend(s)!
    expect(again.key).toBe(e.key)
    s = r(s, { type: "sending", key: again.key })
    expect(s.entries[0]!.attempts).toBe(2)
  })
  it("losing the signal mid-send puts the write back to waiting", () => {
    let s = run([{ type: "enqueue", kind: "note", visitId: "f2", payload: "a" }, { type: "online" }])
    s = r(s, { type: "sending", key: s.entries[0]!.key })
    s = r(s, { type: "offline" })
    expect(s.entries[0]!.status).toBe("waiting")
  })
  it("a refused replay is kept with the server's words, is no longer waiting, and can be tried again or removed", () => {
    let s = run([{ type: "enqueue", kind: "mark-done", visitId: "f2" }, { type: "online" }])
    const key = s.entries[0]!.key
    s = r(s, { type: "sending", key })
    s = r(s, { type: "refused", key, words: refusalWords(undefined, true) })
    expect(refusedOf(s)[0]!.refusal).toBe("That page is not here.")
    expect(waitingOf(s)).toHaveLength(0)
    expect(nextToSend(s)).toBeUndefined()
    s = r(s, { type: "retry", key })
    expect(waitingOf(s)).toHaveLength(1)
    s = r(s, { type: "remove", key })
    expect(s.entries).toHaveLength(0)
  })
  it("says No signal. for the writes that need signal, and nothing when online", () => {
    expect(signalWords(false)).toBe(NO_SIGNAL)
    expect(signalWords(true)).toBeNull()
    expect(refusalWords("This visit is already paid.")).toBe("This visit is already paid.")
    expect(refusalWords("  ")).toBe("Try again.")
  })
})
