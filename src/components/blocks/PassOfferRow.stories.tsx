import { useState } from "react"
import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { PassOfferRow, type PassOfferRowProps } from "./PassOfferRow"

function Row(props: PassOfferRowProps) {
  const [on, setOn] = useState(props.on)
  return <PassOfferRow {...props} on={on} onChange={setOn} />
}

const meta = {
  title: "Blocks/PassOfferRow",
  component: PassOfferRow,
  render: (args) => <Row {...args} />,
  args: { on: false, onChange: () => {}, single: { name: "Spring turn-on", price: "$145" }, visits: [{ name: "Spring turn-on", price: "$145" }, { name: "Fall blowout", price: "$95" }] },
} satisfies Meta<typeof PassOfferRow>
export default meta
type Story = StoryObj<typeof meta>

export const Offered: Story = {}
export const Added: Story = { args: { on: true } }
/** In the fall a blowout's pass holds only that visit, so the row names no price. */
export const OneVisit: Story = { args: { single: { name: "Fall blowout", price: "$95" }, visits: [{ name: "Fall blowout", price: "$95" }] } }
