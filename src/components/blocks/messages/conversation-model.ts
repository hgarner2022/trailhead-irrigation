// Messages in the field, pure (Hannah, Dec 2 2026: the app is built around messages, jobs and completing jobs). One row per customer with the last thing they were sent, and one thread per customer. The data is the
// office's own (`Message`, the Messages block's rows from `message_log`), the words are the office's (`messageMeta`, `statusWords`, `deliveryWords`), and the scope is the field's one rule (`field-search.ts`: a tech reads
// the conversations of the customers tied to their own visits, an admin everyone's). Messages are ONE-WAY in the office today (`src/lib/messaging/inbound.ts` acts only on STOP and START), so there is no inbound reply and no
// unread state to show: a conversation that needs a person is one whose last message had trouble (Not delivered, Failed), and those come first.
import type { Attention, Message } from "@/lib/admin/types"
import { isTrouble } from "../MessageThread"

/** Who is reading: an admin reads every conversation, a tech only those of the customers on their own visits (the field's one rule, `field-search.ts`). */
export interface ConversationViewer {
  role: "admin" | "tech"
  me: string
  customerIds: readonly string[]
}
const ownRows = <T,>(rows: readonly T[], customerIdOf: (row: T) => string, v: ConversationViewer): T[] => (v.role === "admin" ? [...rows] : rows.filter((r) => v.customerIds.includes(customerIdOf(r))))
type FieldViewer = ConversationViewer

export interface MessagePerson {
  /** the id the messages carry (`Message.clientId`) */
  clientId: string
  /** the customer's id in the lists and pages */
  customerId: string
  name: string
  firstName: string
  street?: string
  phone?: string
  email?: string
}

export interface Conversation {
  person: MessagePerson
  /** the newest text in the conversation, from either side */
  latest: Message
  count: number
  /** the newest text was not delivered or failed */
  trouble: boolean
  /** the customer wrote and nobody has opened it (the red dot), or someone marked it unread */
  unread: boolean
}

/** The conversation is TEXTS, both ways (Jobber's: email is not in the thread, it stays in the customer page's Messages block). A message to a crew member is not part of a customer's conversation. */
const inThread = (m: Message) => !m.toName && m.channel === "sms"

/** One customer's texts, oldest first: the thread. */
export const threadOf = (messages: readonly Message[], clientId: string): Message[] => messages.filter((m) => m.clientId === clientId && inThread(m)).sort((a, b) => a.at.localeCompare(b.at))

/** The customer wrote the newest text: it waits for an answer. */
export const needsAnswer = (messages: readonly Message[], clientId: string): boolean => threadOf(messages, clientId).at(-1)?.direction === "in"

/** The conversations one person may read, newest first; `query` finds by name, street or phone, `unreadOnly` keeps the red dots. `unread` is the shared set of conversations nobody has opened since the customer wrote. */
export function conversationsOf(messages: readonly Message[], people: readonly MessagePerson[], viewer: FieldViewer, query = "", unread: ReadonlySet<string> = new Set(), unreadOnly = false): Conversation[] {
  const q = query.trim().toLowerCase()
  const digits = q.replace(/\D/g, "")
  return ownRows(people, (p) => p.customerId, viewer)
    .filter((p) => !q || `${p.name} ${p.street ?? ""}`.toLowerCase().includes(q) || (digits.length >= 3 && (p.phone ?? "").replace(/\D/g, "").includes(digits)))
    .flatMap((person): Conversation[] => {
      const thread = threadOf(messages, person.clientId)
      const latest = thread[thread.length - 1]
      return latest ? [{ person, latest, count: thread.length, trouble: isTrouble(latest), unread: unread.has(person.clientId) }] : []
    })
    .filter((c) => !unreadOnly || c.unread)
    .sort((a, b) => b.latest.at.localeCompare(a.latest.at))
}

/** The red dots this person may see: the number on the Messages tab. */
export const unreadCount = (messages: readonly Message[], people: readonly MessagePerson[], viewer: FieldViewer, unread: ReadonlySet<string>): number => conversationsOf(messages, people, viewer, "", unread, true).length

/** The conversations nobody has opened since the customer wrote, to start from. */
export const initialUnread = (messages: readonly Message[], people: readonly MessagePerson[], read: readonly string[]): Set<string> => new Set(people.map((p) => p.clientId).filter((id) => needsAnswer(messages, id) && !read.includes(id)))

/** Jobber's thread says who sent each message: the person who typed or pressed it, else the app. */
export const senderOf = (m: Pick<Message, "sentBy">): string => m.sentBy ?? "Trailhead"

/** The customer's newest word is STOP (and no START after it): the office's own refusal says so and the box is not drawn (`messages.send` refuses a customer who replied STOP). */
export const OPTED_OUT_LINE = "This customer replied STOP, so no texts can go until they reply START."
export const optedOut = (messages: readonly Message[], clientId: string): boolean => {
  // the backend's own reading of the reply (it knows more words than the two spelled out) wins over the text's own spelling
  const word = threadOf(messages, clientId).filter((m) => m.direction === "in").map((m) => m.keyword ?? m.body.trim().toLowerCase()).filter((b) => b === "stop" || b === "start").at(-1)
  return word === "stop"
}

/** A text from a number that is no customer's (the backend names it Unknown). */
export const isUnknown = (clientId: string): boolean => clientId.startsWith("unknown") || clientId.startsWith("phone:")

/** The words under a bubble are the message's own, never its address: a link is shown as the record button under the bubble (Jobber hides client-hub links in its message centre). The sent text is unchanged. */
const LEAD_IN = /\s*(?:(?:See your visit|Here are your details|Here are the details|Pay here|You can pay here|Take a look and approve here|Doesn't work\? Pick another day|Reply YES or pick another day|Pick another day|Your Trailhead account):|Need to move it\?(?: You can until [^:?]+:)?|Need a different time\?)\s*https?:\/\/\S+/g
export const readableBody = (body: string): string => body.replace(LEAD_IN, "").replace(/\s*https?:\/\/\S+/g, "").trim()

/** The first 120 characters of a text, as the backend words a reply's Home row. */
export const previewOf = (body: string): string => (body.length > 120 ? `${body.slice(0, 120)}` : body)

/** The newest thing the customer wrote. */
const newestIn = (messages: readonly Message[], clientId: string): Message | undefined => threadOf(messages, clientId).filter((m) => m.direction === "in").at(-1)

/** The Home row of a waiting reply, in the backend's words: "Nick Larson texted: Gate will be unlocked." One per red dot, so Home, the Activity bell and the Messages tab always count the same. It opens that conversation. */
export function replyRows(messages: readonly Message[], people: readonly MessagePerson[], viewer: ConversationViewer, unread: ReadonlySet<string>): Attention[] {
  return conversationsOf(messages, people, viewer, "", unread, true).map((c): Attention => {
    const said = newestIn(messages, c.person.clientId) ?? c.latest
    return { kind: "text-reply", key: c.person.clientId, message: `${c.person.name} texted: ${previewOf(readableBody(said.body))}`, since: said.at }
  })
}

/** Why a conversation has no reply box, in the office's own words (undefined when it has one): no mobile number, or the customer replied STOP. A number no customer has has no box either, but its answer is a button, not a sentence (`isUnknown`). */
export const blockedFor = (messages: readonly Message[], person: Pick<MessagePerson, "clientId" | "phone">): string | undefined => (isUnknown(person.clientId) ? undefined : !person.phone ? "No mobile number on file" : optedOut(messages, person.clientId) ? OPTED_OUT_LINE : undefined)
