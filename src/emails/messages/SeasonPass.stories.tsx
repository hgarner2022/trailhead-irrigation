import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { MessageStory } from "./MessageStory"
import { MESSAGES } from "./catalog"

// Season Pass: the purchase confirmation, the preference request (a prototype) and the cancel message. Each message has two stories: on a laptop (the text, then the email) and on a phone (the text and the email at 375px).

const meta = {
  title: "Messages/Season Pass",
  component: MessageStory,
  parameters: { layout: "padded" },
} satisfies Meta<typeof MessageStory>
export default meta
type Story = StoryObj<typeof meta>

const when = (id: string) => MESSAGES.find((m) => m.id === id)!.when
const laptop = (id: string): Story => ({ args: { id, view: "laptop" }, globals: { viewport: { value: "laptop", isRotated: false } }, parameters: { docs: { description: { story: when(id) } } } })
const phone = (id: string): Story => ({ args: { id, view: "phone" }, globals: { viewport: { value: "phone", isRotated: false } }, parameters: { docs: { description: { story: when(id) } } } })

export const PurchaseConfirmation = laptop("purchase-confirmation")
export const PurchaseConfirmationOnAPhone = phone("purchase-confirmation")
export const PurchaseConfirmationOneDay = laptop("purchase-confirmation-one-day")
export const PurchaseConfirmationOneDayOnAPhone = phone("purchase-confirmation-one-day")
export const PurchaseConfirmationPreferences = laptop("purchase-confirmation-preferences")
export const PurchaseConfirmationPreferencesOnAPhone = phone("purchase-confirmation-preferences")
export const PreferenceRequest = laptop("preference-request")
export const PreferenceRequestOnAPhone = phone("preference-request")
export const SeasonPassCanceled = laptop("cancelled")
export const SeasonPassCanceledOnAPhone = phone("cancelled")
