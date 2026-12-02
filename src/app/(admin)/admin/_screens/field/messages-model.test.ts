import { describe, expect, it } from "vitest"
import type { Message } from "@/lib/admin/types"
import { conversationsOf, isWritten, threadOf, type MessagePerson } from "./messages-model"
import type { FieldViewer } from "./field-search"

const m = (id: string, clientId: string, at: string, over: Partial<Message> = {}): Message => ({ id, clientId, channel: "sms", kind: "date-set", body: `b-${id}`, at, status: "sent", deliveryStatus: "delivered", ...over })
const people: MessagePerson[] = [
  { clientId: "c1", customerId: "amy", name: "Amy Dawson", firstName: "Amy", street: "100 Briggs St", phone: "(303) 555-0101" },
  { clientId: "c2", customerId: "nick", name: "Nick Larson", firstName: "Nick", street: "153 Weld County Rd 5" },
  { clientId: "c9", customerId: "marcus", name: "Marcus Bell", firstName: "Marcus" },
]
const messages = [
  m("1", "c1", "2026-11-10T15:00:00Z"),
  m("2", "c1", "2026-11-12T15:00:00Z", { kind: "note" }),
  m("3", "c2", "2026-11-11T15:00:00Z", { deliveryStatus: "undelivered", deliveryError: "30007" }),
  m("4", "c9", "2026-11-12T18:00:00Z"),
  m("5", "c1", "2026-11-12T19:00:00Z", { toName: "Aaron Lee" }),
]
const tech: FieldViewer = { role: "tech", me: "t", customerIds: ["amy", "nick"] }
const admin: FieldViewer = { role: "admin", me: "a", customerIds: [] }

describe("conversations", () => {
  it("a tech reads only their own customers' conversations; an admin everyone's", () => {
    expect(conversationsOf(messages, people, tech).map((c) => c.person.customerId)).toEqual(["nick", "amy"])
    expect(conversationsOf(messages, people, admin).map((c) => c.person.customerId)).toEqual(["nick", "marcus", "amy"])
  })

  it("puts a conversation whose last message was not delivered first, then the newest", () => {
    const [first, second] = conversationsOf(messages, people, admin)
    expect(first!.trouble).toBe(true)
    expect(second!.latest.id).toBe("4")
  })

  it("the latest is the newest message to the customer, never a text to the crew", () => {
    const amy = conversationsOf(messages, people, tech).find((c) => c.person.customerId === "amy")!
    expect(amy.latest.id).toBe("2")
    expect(amy.count).toBe(2)
    expect(threadOf(messages, "c1").map((x) => x.id)).toEqual(["1", "2"])
  })

  it("finds by name, street or phone, and a customer with no messages has no row", () => {
    expect(conversationsOf(messages, people, admin, "briggs").map((c) => c.person.customerId)).toEqual(["amy"])
    expect(conversationsOf(messages, people, admin, "555-0101").map((c) => c.person.customerId)).toEqual(["amy"])
    expect(conversationsOf([], people, admin)).toEqual([])
  })

  it("a text a person wrote is a bubble; the app's own messages are quiet rows", () => {
    expect(isWritten({ kind: "note" })).toBe(true)
    expect(isWritten({ kind: "on-the-way" })).toBe(true)
    expect(isWritten({ kind: "receipt" })).toBe(false)
  })
})
