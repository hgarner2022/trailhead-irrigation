import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, screen, userEvent, within } from "storybook/test"
import type { Visit } from "@/lib/admin/types"
import { TextsPausedProvider } from "./texts-paused"
import { CancelVisitDialog } from "./VisitEditText"

// The Cancel visit dialog, with the choice Move has (docs/plans/2026-11-20-customer-messages-inventory.md row 8): "Cancel and text the customer" is the primary
// and "Cancel without texting" sits under the caret, with one optional line. When the message would go by email (no mobile, or texts paused) the words say email;
// a customer nobody can reach gets the plain Cancel visit. For a job's only visit (`wholeJob`) the same dialog cancels the whole job. The confirm stays in the destructive colour. The catalog's actions only log; nothing is ever sent.

const visit: Visit = {
  id: "v1", clientId: "c1", clientName: "Dana Reed", town: "Erie", kind: "repair", status: "scheduled", isPass: false, jobberUrl: "", jobId: "j1",
  scheduledOn: "2026-11-20", startAt: "2026-11-20T16:00:00Z", price: 145, minutes: 120, personId: "person_truck-1", personName: "Ryan Garner",
}

const meta = {
  title: "Screens/CancelVisitDialog",
  component: CancelVisitDialog,
  parameters: { layout: "fullscreen" },
  args: { visit, client: { id: "c1", phone: "+13035550111", email: "dana@example.com" }, open: true, onOpenChange: () => undefined },
  globals: { viewport: { value: "laptop", isRotated: false } },
  play: async () => {
    await expect(await screen.findByRole("dialog")).toBeInTheDocument()
  },
} satisfies Meta<typeof CancelVisitDialog>
export default meta
type Story = StoryObj<typeof meta>

/** The customer has a mobile: Cancel and text the customer, with Cancel without texting under the caret and one optional line. */
export const CanText: Story = {
  play: async () => {
    const dialog = within(await screen.findByRole("dialog"))
    await expect(dialog.getByRole("button", { name: "Cancel and text the customer" })).toBeEnabled()
    await expect(dialog.getByLabelText("A line for the text")).toBeInTheDocument()
    await userEvent.click(dialog.getByRole("button", { name: "More ways to cancel" }))
    await expect(await screen.findByRole("menuitem", { name: "Cancel without texting" })).toBeInTheDocument()
  },
}

/** No mobile number: it goes by email, so no word on the buttons says text. */
export const EmailOnly: Story = {
  args: { client: { id: "c1", email: "dana@example.com" } },
  play: async () => {
    const dialog = within(await screen.findByRole("dialog"))
    await expect(dialog.getByRole("button", { name: "Cancel and email the customer" })).toBeEnabled()
    await expect(dialog.getByText("Goes by email to dana@example.com.")).toBeInTheDocument()
    await expect(dialog.getByLabelText("A line for the email")).toBeInTheDocument()
  },
}

/** Texts are paused: the same words the Send a text dialog uses, and the buttons say email. */
export const TextsPaused: Story = {
  decorators: [(Story) => <TextsPausedProvider value><Story /></TextsPausedProvider>],
  play: async () => {
    const dialog = within(await screen.findByRole("dialog"))
    await expect(dialog.getByText("Texts are paused. This goes by email to dana@example.com.")).toBeInTheDocument()
    await expect(dialog.getByRole("button", { name: "Cancel and email the customer" })).toBeEnabled()
  },
}

/** Neither a mobile nor an email: nobody can be told, so there is no choice, only Cancel visit. */
export const CannotBeReached: Story = {
  args: { client: { id: "c1" } },
  play: async () => {
    const dialog = within(await screen.findByRole("dialog"))
    await expect(dialog.getByRole("button", { name: "Cancel visit" })).toBeEnabled()
    await expect(dialog.queryByLabelText(/A line for/)).toBeNull()
  },
}

/** The job's only visit: the same dialog cancels the whole job, so its plain button (nobody to tell) reads Cancel job; with someone to tell, the same two ways. */
export const WholeJob: Story = {
  args: { wholeJob: { jobId: "j1", held: 0 } },
  play: async () => {
    const dialog = within(await screen.findByRole("dialog"))
    await expect(dialog.getByRole("button", { name: "Cancel and text the customer" })).toBeEnabled()
    await expect(dialog.getByText(/\$145 will not be charged/)).toBeInTheDocument()
  },
}
export const WholeJobPhone: Story = { ...WholeJob, globals: { viewport: { value: "phone", isRotated: false } } }
/** The job holds a payment: it cannot be canceled, in the words Cancel job has always used, and there is only Keep it. */
export const WholeJobHoldsPayment: Story = {
  args: { wholeJob: { jobId: "j1", held: 145 } },
  play: async () => {
    const dialog = within(await screen.findByRole("dialog"))
    await expect(dialog.getByText("This job has a payment. Refund it first.")).toBeInTheDocument()
    await expect(dialog.queryByRole("button", { name: /^Cancel / })).toBeNull()
    await expect(dialog.queryByLabelText(/A line for/)).toBeNull()
  },
}
export const WholeJobHoldsPaymentPhone: Story = { ...WholeJobHoldsPayment, globals: { viewport: { value: "phone", isRotated: false } } }

/** The same dialog on a phone: the buttons stack and stay 44 px tall. */
export const Phone: Story = {
  globals: { viewport: { value: "phone", isRotated: false } },
  play: async () => {
    const dialog = within(await screen.findByRole("dialog"))
    await userEvent.type(dialog.getByLabelText("A line for the text"), "Rain on Tuesday")
    const button = dialog.getByRole("button", { name: "Cancel and text the customer" })
    await expect(button.getBoundingClientRect().height).toBeGreaterThanOrEqual(44)
  },
}

/** The email-only wording on a phone. */
export const EmailOnlyPhone: Story = { ...EmailOnly, globals: { viewport: { value: "phone", isRotated: false } } }
