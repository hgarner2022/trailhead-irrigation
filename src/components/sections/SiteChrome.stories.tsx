import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { DEFAULT_COMPANY_DETAILS } from "@/lib/settings/company"
import { expect, within } from "storybook/test"
import { Footer } from "./Footer"
import { Header } from "./Header"

const meta = { title: "Marketing/Header and footer", parameters: { layout: "fullscreen" } } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

/** The top bar holds the logo, the nav, the phone and the one Book Online button; Sign in is not in it. */
export const TopBar: Story = {
  render: () => <Header company={DEFAULT_COMPANY_DETAILS} />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement)
    await expect(c.queryByRole("link", { name: "Sign in" })).toBeNull()
    await expect(c.getAllByRole("link", { name: "Book Online" })).toHaveLength(1)
  },
}

/** The account link sits in the footer's Company column. */
export const FooterWithSignIn: Story = {
  render: () => <Footer company={DEFAULT_COMPANY_DETAILS} />,
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/account/sign-in")
  },
}
