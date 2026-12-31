import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, within } from "storybook/test"
import { ReportList } from "./ReportList"

const GROUPS = [
  { title: "Financial reports", reports: [{ id: "revenue", name: "Revenue", line: "What came in each month, against last year.", href: "/admin/reports/revenue" }, { id: "aged-receivables", name: "Aged receivables", line: "Unpaid invoices and finished jobs, by how late they are.", href: "/admin/reports/aged-receivables" }] },
  { title: "Work reports", reports: [{ id: "products-services", name: "Products and services", line: "Which services and cities the work comes from.", href: "/admin/reports/products-and-services" }] },
  { title: "Client reports", reports: [] },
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

/** Two groups with reports; a group with none (Client reports here) is not drawn. */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getAllByRole("link")).toHaveLength(3)
    await expect(canvas.getByRole("link", { name: /Aged receivables/ })).toHaveAttribute("href", "/admin/reports/aged-receivables")
    await expect(canvas.queryByText("Client reports")).toBeNull()
  },
}

/** No reports at all: nothing is drawn. */
export const Empty: Story = { args: { groups: [] } }

export const Phone: Story = { globals: { viewport: { value: "phone", isRotated: false } }, decorators: [(Story) => <div className="bg-cream p-4"><Story /></div>] }
