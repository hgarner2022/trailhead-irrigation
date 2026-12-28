import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { PageContainer } from "./page-container"

const meta = { title: "UI/PageContainer", component: PageContainer, parameters: { layout: "fullscreen" } } satisfies Meta<typeof PageContainer>
export default meta
type Story = StoryObj<typeof meta>

const Box = ({ children }: { children: string }) => <div className="rounded-lg border border-border bg-stone p-4 text-base text-navy">{children}</div>

/** The three widths of a customer page, each centred with the page gutter: a form (640), a page that is read (768), two columns (1024). */
export const Widths: Story = {
  render: () => (
    <div className="space-y-6 bg-cream py-6">
      <PageContainer width="form">
        <Box>form: booking, pay, quote, a receipt</Box>
      </PageContainer>
      <PageContainer width="text">
        <Box>text: visits, details, the Season Pass</Box>
      </PageContainer>
      <PageContainer width="page">
        <Box>page: the account&apos;s Home</Box>
      </PageContainer>
    </div>
  ),
}
