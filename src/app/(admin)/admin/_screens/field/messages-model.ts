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
  /** the newest message to the customer */
  latest: Message
  count: number
  /** the newest message was not delivered or failed */
  trouble: boolean
}

/** A message to the customer (a text to a crew member is not part of a customer's conversation). */
const toCustomer = (m: Message) => !m.toName

/** One customer's messages, oldest first: the thread. */
export const threadOf = (messages: readonly Message[], clientId: string): Message[] => messages.filter((m) => m.clientId === clientId && toCustomer(m)).sort((a, b) => a.at.localeCompare(b.at))

/** The conversations one person may read: trouble first, then the newest; `query` finds by name, street or phone. */
export function conversationsOf(messages: readonly Message[], people: readonly MessagePerson[], viewer: FieldViewer, query = ""): Conversation[] {
  const q = query.trim().toLowerCase()
  const digits = q.replace(/\D/g, "")
  return ownRows(people, (p) => p.customerId, viewer)
    .filter((p) => !q || `${p.name} ${p.street ?? ""}`.toLowerCase().includes(q) || (digits.length >= 3 && (p.phone ?? "").replace(/\D/g, "").includes(digits)))
    .flatMap((person): Conversation[] => {
      const thread = threadOf(messages, person.clientId)
      const latest = thread[thread.length - 1]
      return latest ? [{ person, latest, count: thread.length, trouble: isTrouble(latest) }] : []
    })
    .sort((a, b) => Number(b.trouble) - Number(a.trouble) || b.latest.at.localeCompare(a.latest.at))
}

/** The message a person wrote (a text from the office, On my way): a bubble. Everything else is the app's own (date set, reminder, receipt): a quiet row. */
export const isWritten = (m: Pick<Message, "kind">): boolean => m.kind === "note" || m.kind === "on-the-way"
