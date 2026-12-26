import type { Message } from "@/lib/admin/types"
import type { MessagePerson } from "./conversation-model"

// Three small sample conversations for the stories of the Messages blocks (not the one world of the prototype): a customer with a reply, one who texted STOP and a number no customer has.
export const people: MessagePerson[] = [
  { clientId: "c1", customerId: "nick", name: "Nick Larson", firstName: "Nick", street: "153 Weld County Rd 5", phone: "+19705551037" },
  { clientId: "c2", customerId: "bryan", name: "Bryan Foster", firstName: "Bryan", street: "91 Main St", phone: "+19705553368" },
  { clientId: "unknown-1", customerId: "unknown-1", name: "Unknown", firstName: "", phone: "+19705550177" },
]
export const sample = (id: string, clientId: string, at: string, body: string, over: Partial<Message> = {}): Message => ({ id, clientId, channel: "sms", kind: "day-before", body, at, status: "sent", deliveryStatus: "delivered", ...over })
export const messages: Message[] = [
  sample("1", "c1", "2026-11-11T23:00:00Z", "Hey, this is Aaron with Trailhead Lawn & Irrigation. I'll see you tomorrow at 12:30 pm for your repair. Need to change it? Text Ryan at (970) 692-7270. Here are the details: https://www.trailheadirrigation.com/account/visits/f3?t=sample", { visitId: "f3", jobId: "job-f3", sentBy: undefined }),
  sample("2", "c1", "2026-11-12T01:10:00Z", "Gate will be unlocked.", { direction: "in", visitId: "f3", kind: "note", status: "delivered" }),
  sample("3", "c2", "2026-11-11T23:00:00Z", "Hey, this is Ryan with Trailhead Lawn & Irrigation. I'll see you tomorrow at 11:45 am for your repair."),
  sample("4", "c2", "2026-11-11T23:40:00Z", "STOP", { direction: "in", kind: "note", status: "delivered" }),
  sample("5", "unknown-1", "2026-11-12T15:30:00Z", "Hi, do you do fall blowouts in Niwot?", { direction: "in", kind: "note", status: "delivered" }),
]
export const viewer = { role: "admin" as const, me: "ryan", customerIds: [] }

