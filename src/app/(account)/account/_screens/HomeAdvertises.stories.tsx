import type { ComponentProps } from "react"
import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, within } from "storybook/test"
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import { AccountNav } from "@/components/blocks/AccountNav"
import type { Pass } from "@/lib/admin/types"
import { bookingCatalogue } from "@/lib/booking/services"
import { SERVICE_LIST } from "@/lib/services"
import { andrea, dana, invoicedJob, passJobAllDone, repairJob, passOf } from "./account-fixtures"
import { filledButtons } from "./filled-buttons"
import { HomeScreen } from "./HomeScreen"

// Account Home when nothing is coming up (Ryan, Nov 30 2026: an empty Home advertises his services; docs/DESIGN.md, Patterns, "Home when nothing is booked"). What is offered is
// `homeOffers` on the catalogue and the day: the season's visit (the turn-on March to May, the blowout September to November) and repair all year, up to three cards, each whole
// card a link to its service page; Book a visit is the one filled button; the Season Pass sell card follows for someone holding no pass, its button an outline. An unpaid invoice
// still comes first, and then Pay now is the one filled button and Book a visit an outline. Each at 375 and 1280.
const phone = { globals: { viewport: { value: "phone", isRotated: false } } } as const
const laptop = { globals: { viewport: { value: "laptop", isRotated: false } } } as const
const nothingOnOffer = bookingCatalogue(SERVICE_LIST, { repair: "off", "spring-turn-on": "off", "fall-blowout": "off" })

const meta = {
  title: "Screens/Account Home, nothing booked",
  parameters: { layout: "fullscreen" },
  decorators: [
    (Story, { args }) => (
      <div className="min-h-svh bg-stone">
        <AccountNav firstName={(args as { firstName?: string }).firstName ?? "Dana"} current="/account" />
        <Story />
      </div>
    ),
  ],
} satisfies Meta
export default meta
type Story = StoryObj

const home = (props: ComponentProps<typeof HomeScreen>) => {
  const Home = () => <HomeScreen {...props} />
  return Home
}

/** The one filled button on the page is Book a visit, or Pay now while an invoice waits (Book a visit is then an outline); every offer is one link. */
async function oneFilledButton(canvasElement: HTMLElement, names: string[], primary = "Book a visit") {
  const canvas = within(canvasElement)
  await expect(canvas.getByRole("link", { name: "Book a visit" })).toBeInTheDocument()
  await expect(filledButtons(canvasElement)).toEqual([primary])
  for (const name of names) await expect(canvas.getByRole("link", { name: new RegExp(`^${name}`) })).toBeInTheDocument()
  await expect(canvas.queryByRole("heading", { name: "Nothing booked right now." })).toBeNull()
}

/** A new customer in April: the spring turn-on, repair, then the Season Pass at her own yard's price (8 zones on the property: $145 and $115, so $260 for both visits). */
const newCustomer = home({ customer: dana, jobs: [], today: "2027-04-02" })
export const NewCustomerPhone: Story = {
  ...phone,
  render: newCustomer,
  play: async ({ canvasElement }) => {
    await oneFilledButton(canvasElement, ["Spring turn-on", "Sprinkler repair"])
    const card = within(canvasElement.querySelector<HTMLElement>("[data-slot=pass-sell]")!)
    await expect(card.getByText("Your yard, 8 zones")).toBeInTheDocument()
    await expect(card.getByText("$260")).toBeInTheDocument()
    await expect(card.getByRole("link", { name: "Get a Season Pass" })).toHaveAttribute("href", "/book?service=season-pass")
  },
}
export const NewCustomerLaptop: Story = { ...laptop, render: newCustomer }

/** The same customer when the account does not know her zones: the Season Pass gives the smallest yard's price, "From $240". */
const unknownYard = home({ customer: { ...dana, properties: [{ ...dana.properties[0]!, zones: null }] }, jobs: [], today: "2027-04-02" })
export const UnknownYardPhone: Story = {
  ...phone,
  render: unknownYard,
  play: async ({ canvasElement }) => {
    const card = within(canvasElement.querySelector<HTMLElement>("[data-slot=pass-sell]")!)
    await expect(card.getByText("Up to 6 zones")).toBeInTheDocument()
    await expect(card.getByText("$240")).toBeInTheDocument()
  },
}
export const UnknownYardLaptop: Story = { ...laptop, render: unknownYard }

/** A returning one-off customer in October, one repair done last fall: the fall blowout, repair and the Season Pass. */
const returning = home({ customer: dana, jobs: [repairJob], today: "2027-10-06" })
export const ReturningOneOffPhone: Story = { ...phone, render: returning, play: ({ canvasElement }) => oneFilledButton(canvasElement, ["Fall blowout", "Sprinkler repair"]) }
export const ReturningOneOffLaptop: Story = { ...laptop, render: returning }

/** A Season Pass holder in November with both visits done: repair beside the pass card, no blowout, no sell card (the pass renews by itself). */
const passDone = home({ customer: andrea, jobs: [passJobAllDone], today: "2027-11-20", pass: passOf(passJobAllDone) })
export const PassHolderAllDonePhone: Story = {
  ...phone,
  args: { firstName: "Andrea" },
  render: passDone,
  play: async ({ canvasElement }) => {
    await oneFilledButton(canvasElement, ["Sprinkler repair"])
    await expect(within(canvasElement).queryByRole("link", { name: /^Fall blowout/ })).toBeNull()
    await expect(within(canvasElement).queryByRole("heading", { name: "Become a Season Pass holder" })).toBeNull()
  },
}
export const PassHolderAllDoneLaptop: Story = { ...laptop, args: { firstName: "Andrea" }, render: passDone }

/** Off season (January): repair alone, then the Season Pass. */
const offSeason = home({ customer: dana, jobs: [repairJob], today: "2028-01-12" })
export const OffSeasonPhone: Story = { ...phone, render: offSeason, play: ({ canvasElement }) => oneFilledButton(canvasElement, ["Sprinkler repair"]) }
export const OffSeasonLaptop: Story = { ...laptop, render: offSeason }

/** An unpaid invoice still comes first, then the offers. */
const invoice = home({ customer: dana, jobs: [invoicedJob], today: "2027-10-06" })
export const UnpaidInvoicePhone: Story = {
  ...phone,
  render: invoice,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole("link", { name: "Pay now" })).toBeInTheDocument()
    await oneFilledButton(canvasElement, ["Fall blowout"], "Pay now")
  },
}
export const UnpaidInvoiceLaptop: Story = { ...laptop, render: invoice }

/** Nothing on offer (every service off in Settings): the empty card with the trail drawing and Book a visit stays. */
const nothing = home({ customer: dana, jobs: [], today: "2027-04-02", catalogue: nothingOnOffer })
export const NothingOnOfferPhone: Story = {
  ...phone,
  render: nothing,
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("heading", { name: "Nothing booked right now." })).toBeInTheDocument()
  },
}
export const NothingOnOfferLaptop: Story = { ...laptop, render: nothing }
