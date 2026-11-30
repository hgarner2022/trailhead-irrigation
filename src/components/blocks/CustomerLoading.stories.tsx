import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect } from "storybook/test"
import { AccountLoading, CheckoutLoading, PayLoading } from "./CustomerLoading"

// What each customer route shows while it loads: grey shapes in the layout of the page that is coming. No words; the pulse is off under reduced motion. At 375.
const meta = { title: "Blocks/CustomerLoading", component: AccountLoading, parameters: { layout: "fullscreen" } } satisfies Meta<typeof AccountLoading>
export default meta
type Story = StoryObj<typeof meta>

const phone = { globals: { viewport: { value: "phone", isRotated: false } } }
const busy: Story["play"] = async ({ canvasElement }) => {
  await expect(canvasElement.querySelector("[aria-busy=true]")).not.toBeNull()
}

export const AccountHomePhone: Story = { ...phone, args: { page: "home" }, play: busy }
export const AccountVisitsPhone: Story = { ...phone, args: { page: "visits" }, play: busy }
export const AccountPassPhone: Story = { ...phone, args: { page: "pass" }, play: busy }
export const AccountDetailsPhone: Story = { ...phone, args: { page: "details" }, play: busy }
export const PayPhone: Story = { ...phone, args: { page: "home" }, render: () => <PayLoading />, play: busy }
export const CheckoutPhone: Story = { ...phone, args: { page: "home" }, render: () => <CheckoutLoading />, play: busy }

const laptop = { globals: { viewport: { value: "laptop", isRotated: false } } }
export const AccountHomeLaptop: Story = { ...laptop, args: { page: "home" }, play: busy }
export const PayLaptop: Story = { ...laptop, args: { page: "home" }, render: () => <PayLoading />, play: busy }
