import { describe, expect, it } from "vitest"
import type { Message } from "@/lib/admin/types"
import { conversationsOf, initialUnread, needsAnswer, senderOf, threadOf, unreadCount, type MessagePerson } from "./messages-model"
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
    expect(conversationsOf(messages, people, tech).map((c) => c.person.customerId)).toEqual(["amy", "nick"])
    expect(conversationsOf(messages, people, admin).map((c) => c.person.customerId)).toEqual(["marcus", "amy", "nick"])
  })

  it("lists the newest conversation first and flags one whose last text was not delivered", () => {
    const rows = conversationsOf(messages, people, admin)
    expect(rows[0]!.latest.id).toBe("4")
    expect(rows.find((c) => c.person.customerId === "nick")!.trouble).toBe(true)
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

  it("the thread is texts only, both ways: an email is not in it", () => {
    const mixed = [...messages, m("6", "c1", "2026-11-12T20:00:00Z", { channel: "email", kind: "receipt" }), m("7", "c1", "2026-11-12T21:00:00Z", { direction: "in", kind: "note" })]
    expect(threadOf(mixed, "c1").map((x) => x.id)).toEqual(["1", "2", "7"])
  })

  it("a conversation the customer wrote last is unread until someone opens it, and the tab counts the red dots this person may see", () => {
    const withReply = [...messages, m("8", "c2", "2026-11-12T20:00:00Z", { direction: "in", kind: "note" }), m("9", "c9", "2026-11-12T20:30:00Z", { direction: "in", kind: "note" })]
    expect(needsAnswer(withReply, "c2")).toBe(true)
    expect(needsAnswer(withReply, "c1")).toBe(false)
    const unread = initialUnread(withReply, people, ["c9"])
    expect([...unread]).toEqual(["c2"])
    expect(unreadCount(withReply, people, tech, unread)).toBe(1)
    expect(unreadCount(withReply, people, admin, new Set(["c2", "c9"]))).toBe(2)
    // a tech's count never includes a customer who is not on their visits
    expect(unreadCount(withReply, people, tech, new Set(["c2", "c9"]))).toBe(1)
    expect(conversationsOf(withReply, people, admin, "", unread, true).map((c) => c.person.clientId)).toEqual(["c2"])
  })

  it("under each of our messages it says who sent it: the person who pressed it, else Trailhead", () => {
    expect(senderOf({ sentBy: "Ryan" })).toBe("Ryan")
    expect(senderOf({})).toBe("Trailhead")
  })
})
