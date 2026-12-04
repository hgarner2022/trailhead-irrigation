// Messages in the field, pure (Hannah, Dec 2 2026: the app is built around messages, jobs and completing jobs). One row per customer with the last thing they were sent, and one thread per customer. The data is the
// office's own (`Message`, the Messages block's rows from `message_log`), the words are the office's (`messageMeta`, `statusWords`, `deliveryWords`), and the scope is the field's one rule (`field-search.ts`: a tech reads
// the conversations of the customers tied to their own visits, an admin everyone's). Messages are ONE-WAY in the office today (`src/lib/messaging/inbound.ts` acts only on STOP and START), so there is no inbound reply and no
// unread state to show: a conversation that needs a person is one whose last message had trouble (Not delivered, Failed), and those come first.
import type { Message } from "@/lib/admin/types"
import { isTrouble } from "@/components/blocks/MessageThread"
import { ownRows, type FieldViewer } from "./field-search"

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
