import type { MessageActions } from "./messages-context"
import type { ConversationRead, ConversationSummary, ThreadMessage } from "@/lib/admin/live-conversations"

// Sample conversations for the Messages stories and tests: a pinned "now" (Friday, December 4, 2026, noon Mountain), five conversations in the shape
// `conversations.list` answers, their threads in the shape `conversations.get` answers, and an in-memory `MessageActions` that reads and writes them, so a
// story can open a thread, type, send and watch the bubble appear. Nothing here touches the API.

export const NOW = "2026-12-04T19:00:00Z"

const row = (id: string, over: Partial<ConversationSummary> & Pick<ConversationSummary, "name" | "last">): ConversationSummary => ({
  id, customerId: id.startsWith("customer:") ? id.slice(9) : null, unknown: id.startsWith("phone:"), phone: null, street: null, unread: false, unreadCount: 0, count: 2, ...over,
})

export const CONVERSATIONS: ConversationSummary[] = [
  row("customer:c-andrea", { name: "Andrea Reyes", phone: "+17205550141", street: "412 Ash St", unread: true, unreadCount: 1, count: 4, last: { preview: "Yes, Thursday works. Can you text when you are close?", at: "2026-12-04T18:41:00Z", direction: "in" } }),
  row("customer:c-percy", { name: "Percy Dunn", phone: "+17205550177", street: "88 Briggs St", count: 3, last: { preview: "Running 20 minutes late.", at: "2026-12-03T22:10:00Z", direction: "out" } }),
  row("phone:+17205550999", { name: "Unknown", phone: "+17205550999", unknown: true, unread: true, unreadCount: 1, count: 1, last: { preview: "Is this the sprinkler company?", at: "2026-12-04T15:02:00Z", direction: "in" } }),
  row("customer:c-dana", { name: "Dana Cole", phone: "+17205550123", street: "17 Pine Ct", count: 2, last: { preview: "STOP", at: "2026-12-01T16:00:00Z", direction: "in" } }),
  row("customer:c-sam", { name: "Sam Ortiz", phone: "+17205550188", street: "301 Bonanza Dr", count: 2, last: { preview: "Your fall blowout is not delivered.", at: "2026-11-20T17:00:00Z", direction: "out" } }),
]

const out = (id: string, at: string, body: string, over: Partial<ThreadMessage> = {}): ThreadMessage => ({
  id, direction: "out", body, at, sender: "Trailhead", kind: "day-before", delivery: { label: "Delivered", reason: null, trouble: false }, about: null, mediaCount: 0, keyword: null, ...over,
})
const inn = (id: string, at: string, body: string, who: string, over: Partial<ThreadMessage> = {}): ThreadMessage => ({
  id, direction: "in", body, at, sender: who, kind: null, delivery: null, about: null, mediaCount: 0, keyword: null, ...over,
})

export const THREADS: Record<string, ThreadMessage[]> = {
  "customer:c-andrea": [
    out("m1", "2026-12-03T23:30:00Z", "Hey, this is Ryan with Trailhead Lawn & Irrigation. I'm coming tomorrow, Friday, Dec 4, for your fall blowout at 412 Ash St. Need to change it? Text Ryan at (970) 692-7270. https://www.trailheadirrigation.com/account/visits/v-ash?t=1767000000.4f9c1a8b2d7e6f3a5b0c9d8e7f6a5b4c3d2e1f0a", { about: { type: "visit", id: "v-ash" } }),
    inn("m2", "2026-12-04T15:20:00Z", "Hi! Can you come Thursday instead?", "Andrea"),
    out("m3", "2026-12-04T16:05:00Z", "Thursday works. Ryan will be there in the morning.", { sender: "Ryan", kind: "note" }),
    inn("m4", "2026-12-04T18:41:00Z", "Yes, Thursday works. Can you text when you are close?", "Andrea"),
  ],
  "customer:c-percy": [
    out("p1", "2026-12-02T17:00:00Z", "Hello from Trailhead Lawn & Irrigation. Receipt: $95 for your fall blowout at 88 Briggs St.", { kind: "receipt", about: { type: "invoice", id: "inv-1" } }),
    inn("p2", "2026-12-02T17:30:00Z", "Thanks!", "Percy"),
    out("p3", "2026-12-03T22:10:00Z", "Running 20 minutes late.", { sender: "Aaron", kind: "note" }),
  ],
  "phone:+17205550999": [inn("u1", "2026-12-04T15:02:00Z", "Is this the sprinkler company?", "Unknown")],
  "customer:c-dana": [
    out("d1", "2026-11-30T17:00:00Z", "Hey, this is Ryan with Trailhead Lawn & Irrigation. I'm coming tomorrow, Tuesday, Dec 1, for your fall blowout at 17 Pine Ct.", {}),
    inn("d2", "2026-12-01T16:00:00Z", "STOP", "Dana", { keyword: "stop" }),
  ],
  "customer:c-sam": [
    out("s1", "2026-11-20T16:00:00Z", "Sam, your fall blowout is Mon, Nov 23.", { sender: "Ryan", kind: "note", delivery: { label: "Delivered", reason: null, trouble: false } }),
    out("s2", "2026-11-20T17:00:00Z", "Your fall blowout is not delivered.", { sender: "Ryan", kind: "note", delivery: { label: "Not delivered", reason: "Filtered by the carrier", trouble: true } }),
  ],
}

/** A thread's summary, computed from its texts like the API does. */
export function summaryOf(base: ConversationSummary, messages: ThreadMessage[], unread: boolean): ConversationSummary {
  const last = messages[messages.length - 1]!
  return { ...base, unread, unreadCount: unread ? 1 : 0, count: messages.length, last: { preview: last.body.replace(/\s+/g, " ").slice(0, 120), at: last.at, direction: last.direction } }
}

export function readOf(id: string, threads: Record<string, ThreadMessage[]>, unreadIds: Set<string>): ConversationRead {
  const base = CONVERSATIONS.find((c) => c.id === id)!
  const messages = threads[id] ?? []
  return { conversation: summaryOf(base, messages, unreadIds.has(id)), messages, truncated: false }
}

/** In-memory actions over the sample conversations. `failSend` answers a refusal in the API's words; `delay` makes each answer wait, for a loading story. */
export function fakeActions(opts: { failSend?: string; delay?: number; failList?: boolean; tech?: boolean; empty?: boolean } = {}): MessageActions {
  const threads: Record<string, ThreadMessage[]> = Object.fromEntries(Object.entries(THREADS).map(([k, v]) => [k, [...v]]))
  const unread = new Set(CONVERSATIONS.filter((c) => c.unread).map((c) => c.id))
  const wait = () => (opts.delay ? new Promise((r) => setTimeout(r, opts.delay)) : Promise.resolve())
  const rowsNow = () => CONVERSATIONS.map((c) => summaryOf(c, threads[c.id]!, unread.has(c.id))).sort((a, b) => (a.last.at < b.last.at ? 1 : -1))
  return {
    async list({ q, unread: only }) {
      await wait()
      if (opts.failList) return { ok: false, message: "That did not go through. Try again, or call Ryan if it keeps happening." }
      if (opts.empty) return { ok: true, data: { rows: [], unreadCount: 0 } }
      const needle = q?.toLowerCase()
      const rows = rowsNow()
        .filter((r) => !only || r.unread)
        .filter((r) => !needle || r.name.toLowerCase().includes(needle) || (r.street ?? "").toLowerCase().includes(needle) || (r.phone ?? "").includes(needle))
      return { ok: true, data: { rows, unreadCount: unread.size } }
    },
    async get(id) {
      await wait()
      return CONVERSATIONS.some((c) => c.id === id) ? { ok: true, data: readOf(id, threads, unread) } : { ok: false, message: "Conversation not found" }
    },
    async markRead(id) {
      unread.delete(id)
      return { ok: true, data: undefined }
    },
    async markUnread(id) {
      unread.add(id)
      return { ok: true, data: undefined }
    },
    async send(customerId, text) {
      await wait()
      if (opts.failSend) return { ok: false, message: opts.failSend }
      const id = `customer:${customerId}`
      threads[id] = [...(threads[id] ?? []), out(`new-${(threads[id] ?? []).length}`, "2026-12-04T19:01:00Z", text, { sender: "Ryan", kind: "note", delivery: { label: "Sent", reason: null, trouble: false } })]
      unread.delete(id)
      return { ok: true, data: undefined }
    },
    async unreadCount() {
      return { ok: true, data: unread.size }
    },
  }
}
