import { describe, expect, it } from "vitest"
import { CONVERSATIONS, THREADS } from "@/components/blocks/conversation-fixture"
import { blockedFor, isUnknown, optedOut, replyRows, threadOf } from "@/components/blocks/messages/conversation-model"
import { LIVE_VIEWER, drawerMessages, drawerPeople, lastMessageOf, messageOf, personOf, unreadIds, type ConversationRead } from "./live-conversations"

const read = (id: string): ConversationRead => ({ conversation: CONVERSATIONS.find((c) => c.id === id)!, messages: THREADS[id]!, truncated: false })
const noInvoice = () => undefined

describe("live conversations, translated for the drawer", () => {
  it("a conversation becomes a person keyed by its id, with a first name only for a customer", () => {
    expect(personOf(CONVERSATIONS[0]!, "a@example.com")).toEqual({ clientId: "customer:c-andrea", customerId: "c-andrea", name: "Andrea Reyes", firstName: "Andrea", street: "412 Ash St", phone: "+17205550141", email: "a@example.com" })
    const unknown = personOf(CONVERSATIONS[2]!)
    expect(unknown).toMatchObject({ clientId: "phone:+17205550999", customerId: "", firstName: "" })
    expect(isUnknown(unknown.clientId)).toBe(true)
    expect(isUnknown("customer:c-andrea")).toBe(false)
  })

  it("an automatic text has no sender, a person's text names them, and delivery arrives in the API's words", () => {
    const [auto, , ryan] = THREADS["customer:c-andrea"]!
    expect(messageOf(auto!, "customer:c-andrea", noInvoice)).toMatchObject({ clientId: "customer:c-andrea", channel: "sms", visitId: "v-ash", delivery: { line: "Delivered", trouble: false } })
    expect(messageOf(auto!, "customer:c-andrea", noInvoice).sentBy).toBeUndefined()
    expect(messageOf(ryan!, "customer:c-andrea", noInvoice)).toMatchObject({ sentBy: "Ryan", kind: "note" })
    const bad = THREADS["customer:c-sam"]![1]!
    expect(messageOf(bad, "customer:c-sam", noInvoice).delivery).toEqual({ line: "Not delivered: Filtered by the carrier", trouble: true })
  })

  it("a customer's reply is inbound and carries the backend's STOP reading", () => {
    const stop = messageOf(THREADS["customer:c-dana"]![1]!, "customer:c-dana", noInvoice)
    expect(stop).toMatchObject({ direction: "in", keyword: "stop" })
    expect(messageOf(THREADS["customer:c-andrea"]![1]!, "customer:c-andrea", noInvoice).direction).toBe("in")
  })

  it("an invoice text opens the job of an open invoice and has no record button once it is paid", () => {
    const receipt = THREADS["customer:c-percy"]![0]!
    expect(messageOf(receipt, "customer:c-percy", (id) => (id === "inv-1" ? "job-9" : undefined))).toMatchObject({ kind: "invoice", jobId: "job-9" })
    expect(messageOf(receipt, "customer:c-percy", noInvoice)).toMatchObject({ kind: "note" })
    expect(messageOf(receipt, "customer:c-percy", noInvoice).jobId).toBeUndefined()
  })

  it("the list draws each conversation's newest text and the open one's whole thread; nothing of the open one's newest shows while it is read", () => {
    const rows = CONVERSATIONS
    expect(drawerMessages(rows, undefined, noInvoice).map((m) => m.clientId)).toEqual(rows.map((r) => r.id))
    const open = read("customer:c-andrea")
    const all = drawerMessages(rows, open, noInvoice)
    expect(threadOf(all, "customer:c-andrea")).toHaveLength(4)
    expect(threadOf(all, "customer:c-percy")).toHaveLength(1)
    expect(threadOf(drawerMessages(rows, undefined, noInvoice, "customer:c-andrea"), "customer:c-andrea")).toHaveLength(0)
    expect(lastMessageOf(rows[0]!)).toMatchObject({ direction: "in", body: rows[0]!.last.preview })
  })

  it("a thread named by a link that is not among the rows still has its person", () => {
    const open = read("customer:c-sam")
    const people = drawerPeople(CONVERSATIONS.filter((c) => c.id !== "customer:c-sam"), open, () => "sam@example.com")
    expect(people.find((p) => p.clientId === "customer:c-sam")).toMatchObject({ name: "Sam Ortiz", email: "sam@example.com" })
  })

  it("the red dots are the API's unread flags, and the drawer's rules read STOP from the backend's keyword", () => {
    expect([...unreadIds(CONVERSATIONS)].sort()).toEqual(["customer:c-andrea", "phone:+17205550999"])
    const all = drawerMessages(CONVERSATIONS, read("customer:c-dana"), noInvoice)
    expect(optedOut(all, "customer:c-dana")).toBe(true)
    expect(blockedFor(all, personOf(CONVERSATIONS[3]!))).toBe("This customer replied STOP, so no texts can go until they reply START.")
    expect(blockedFor(all, personOf(CONVERSATIONS[2]!))).toBeUndefined()
  })

  it("Home's reply rows read the same set", () => {
    const people = CONVERSATIONS.map((c) => personOf(c))
    const rows = replyRows(drawerMessages(CONVERSATIONS, undefined, noInvoice), people, LIVE_VIEWER, unreadIds(CONVERSATIONS))
    expect(rows.map((r) => r.message)).toEqual(["Andrea Reyes texted: Yes, Thursday works. Can you text when you are close?", "Unknown texted: Is this the sprinkler company?"])
  })
})
