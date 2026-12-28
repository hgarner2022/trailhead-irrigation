import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import type { SettingsChange } from "@/lib/admin/types"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { SectionHeading } from "./SectionHeading"
import { ChangeLog } from "./ChangeLog"

// The four changes in the snapshot: two by Hannah, one by Ryan, one more by
// Hannah, from November 5 to 11, shown newest first.
const changes = snapshot.settingsChanges as SettingsChange[]

const meta = {
  title: "Blocks/ChangeLog",
  component: ChangeLog,
  parameters: { layout: "padded" },
  args: { changes },
} satisfies Meta<typeof ChangeLog>
export default meta
type Story = StoryObj<typeof meta>

const narrow = (story: React.ReactNode) => <div className="max-w-2xl">{story}</div>

export const Default: Story = {
  render: (args) => narrow(<ChangeLog {...args} />),
}

// More than five: the table shows five and pages through the rest.
const many: SettingsChange[] = Array.from({ length: 12 }, (_, i) => ({ ...changes[i % changes.length], id: `many-${i}`, at: new Date(Date.UTC(2026, 10, 12 - i, 17, 5 * i)).toISOString() }))

export const Paged: Story = {
  args: { changes: many },
  render: (args) => narrow(<ChangeLog {...args} />),
}

export const PhonePaged: Story = {
  args: { changes: many },
  globals: { viewport: { value: "phone", isRotated: false } },
  render: (args) => (
    <div className="w-[360px] max-w-full">
      <ChangeLog {...args} />
    </div>
  ),
}

export const Empty: Story = {
  args: { changes: [] },
  render: (args) => narrow(<ChangeLog {...args} />),
}

export const InCard: Story = {
  render: (args) => (
    <Card className="max-w-2xl">
      <CardHeader>
        <SectionHeading level={2}>Change log</SectionHeading>
      </CardHeader>
      <CardContent>
        <ChangeLog {...args} />
      </CardContent>
    </Card>
  ),
}

export const Phone: Story = {
  globals: { viewport: { value: "phone", isRotated: false } },
  render: (args) => (
    <div className="w-[360px] max-w-full">
      <ChangeLog {...args} />
    </div>
  ),
}
