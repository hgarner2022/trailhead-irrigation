import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { MessageStory } from "./MessageStory"
import { MESSAGES } from "./catalog"

// Requests and quotes: what a customer gets about a quote. Three messages are built (Dec 8 2026): the quote and its reminder, which go only when a person presses Send or Remind, and the
// confirmation of an approval. Nothing is sent when a request arrives and nothing when a customer declines (Hannah, Dec 8 2026). Nothing promises a time, a refund, a reassurance or an
// expiry. The two notes to the office are under To the crew. Each message has two stories: on a laptop (the text, then the Proposed email) and on a phone (the Proposed email and the text at 375px).

const meta = {
  title: "Messages/Requests and quotes",
  component: MessageStory,
  parameters: { layout: "padded", docs: { description: { component: "Your quote (the total, one link, sent only when a person presses Send), Quote reminder (only when a person presses Remind) and Quote approved (the confirmation of the customer's own approval). No message goes when a request arrives or a quote is declined." } } },
} satisfies Meta<typeof MessageStory>
export default meta
type Story = StoryObj<typeof meta>

const when = (id: string) => MESSAGES.find((m) => m.id === id)!.when
const laptop = (id: string): Story => ({ args: { id, view: "laptop" }, globals: { viewport: { value: "laptop", isRotated: false } }, parameters: { docs: { description: { story: when(id) } } } })
const phone = (id: string): Story => ({ args: { id, view: "phone" }, globals: { viewport: { value: "phone", isRotated: false } }, parameters: { docs: { description: { story: when(id) } } } })

export const Quote = laptop("quote")
export const QuoteOnAPhone = phone("quote")
export const QuoteReminder = laptop("quote-reminder")
export const QuoteReminderOnAPhone = phone("quote-reminder")
export const QuoteApproved = laptop("quote-approved")
export const QuoteApprovedOnAPhone = phone("quote-approved")
