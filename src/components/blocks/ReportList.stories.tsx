import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, within } from "storybook/test"
import { ReportList } from "./ReportList"

const GROUPS = [
  { title: "Money", reports: [{ id: "money-in", name: "Money in", line: "How much came in each month, against last year.", href: "/admin/reports/money-in" }, { id: "who-owes-us", name: "Who owes us", line: "Unpaid invoices and finished jobs, by how late they are.", href: "/admin/reports/who-owes-us" }] },
  { title: "Work", reports: [{ id: "work", name: "Work by service and town", line: "Which services and towns the work and the revenue come from.", href: "/admin/reports/work" }] },
  { title: "Team", reports: [] },
]

const meta = {
  title: "Blocks/ReportList",
  component: ReportList,
  parameters: { layout: "padded", docs: { description: { component: "The list of reports on the Reports home: groups, and in each group one row a report. The whole row is the link." } } },
  globals: { viewport: { value: "laptop", isRotated: false } },
  decorators: [(Story) => <div className="max-w-3xl bg-cream p-6"><Story /></div>],
  args: { groups: GROUPS },
} satisfies Meta<typeof ReportList>
export default meta
type Story = StoryObj<typeof meta>

/** Two groups with reports; Team has none designed, so it is not drawn. */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getAllByRole("link")).toHaveLength(3)
    await expect(canvas.getByRole("link", { name: /Who owes us/ })).toHaveAttribute("href", "/admin/reports/who-owes-us")
    await expect(canvas.queryByText("Team")).toBeNull()
  },
}

/** No reports at all: nothing is drawn. */
export const Empty: Story = { args: { groups: [] } }

export const Phone: Story = { globals: { viewport: { value: "phone", isRotated: false } }, decorators: [(Story) => <div className="bg-cream p-4"><Story /></div>] }
