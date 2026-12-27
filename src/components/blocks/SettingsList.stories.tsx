import { useState } from "react"
import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, within } from "storybook/test"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { FormRow } from "./FormRow"
import { SettingsList } from "./SettingsList"

const LAPTOP = { viewport: { value: "laptop", isRotated: false } }
const PHONE = { viewport: { value: "phone", isRotated: false } }

const row = (id: string, name: string, email: string) => ({
  id,
  title: name,
  subtitle: email,
  aside: <Button variant="ghost" size="sm">Remove</Button>,
  children: (
    <>
      <FormRow label="Name" inline>
        <Input className="min-h-(--control-touch)" defaultValue={name} />
      </FormRow>
      <FormRow label="Email" inline hint="How they sign in">
        <Input className="min-h-(--control-touch)" defaultValue={email} />
      </FormRow>
    </>
  ),
})

const meta = {
  title: "Blocks/SettingsList",
  component: SettingsList,
  parameters: { layout: "padded" },
  args: {
    title: "People",
    description: "Who works here and how they are scheduled.",
    action: <Button variant="outline">Add person</Button>,
    rows: [row("p1", "Ryan Garner", "ryan@example.com"), row("p2", "Sam Torres", "sam@example.com")],
    changes: [{ id: "c1", at: "2026-11-12T19:56:30Z", who: "Hannah", field: "Sam Torres role", from: "Tech", to: "Admin" }],
  },
  globals: LAPTOP,
} satisfies Meta<typeof SettingsList>
export default meta
type Story = StoryObj<typeof meta>

/** One row per person, the facts in two columns with 112px labels, the change log under the list. */
export const Default: Story = {}

/** No rows: the entry's empty state, and an empty log. */
export const Empty: Story = { args: { rows: [], changes: [], empty: { title: "No people yet", line: "Add a person and the Schedule has someone to give visits to." } } }

/** On a phone the label sits above its control and the facts run in one column. */
export const Phone: Story = { globals: PHONE }

function OneOpen(args: React.ComponentProps<typeof SettingsList>) {
  const [openId, setOpenId] = useState<string | null>(null)
  return <SettingsList {...args} openId={openId} onOpenChange={setOpenId} />
}

/** One row open at a time (Settings, Services): each row is a line with its summary at the right; pressing it opens its facts and closes the other. */
export const OneOpenAtATime: Story = {
  args: {
    title: "Services",
    description: "What you sell.",
    action: <Button variant="outline">Add a service</Button>,
    changes: undefined,
    rows: [
      { ...row("s1", "Fall blowout", "$95 up to 6 zones · 30 min"), aside: undefined, summary: "Book online" },
      { ...row("s2", "Core aeration", "No price yet · 1 hr"), aside: undefined, summary: "Not offered", quiet: true },
    ],
  },
  render: (args) => <OneOpen {...args} />,
  play: async ({ canvasElement, userEvent }) => {
    const canvas = within(canvasElement)
    await expect(canvas.queryByLabelText("Name")).toBeNull()
    await userEvent.click(canvas.getByRole("button", { name: "Fall blowout" }))
    await expect(canvas.getByLabelText("Name")).toHaveValue("Fall blowout")
    await userEvent.click(canvas.getByRole("button", { name: "Core aeration" }))
    await expect(canvas.getByLabelText("Name")).toHaveValue("Core aeration")
  },
}

/** The same on a phone. */
export const OneOpenAtATimePhone: Story = { ...OneOpenAtATime, globals: PHONE }
