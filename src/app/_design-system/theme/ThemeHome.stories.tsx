import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, within } from "storybook/test"
import { Footer } from "@/components/sections/Footer"
import { Header } from "@/components/sections/Header"
import { PageBanner } from "@/components/sections/PageBanner"
import { InstallationBand } from "@/components/sections/InstallationBand"
import { ProblemTiles } from "@/components/sections/ProblemTiles"
import { SeasonPassSection } from "@/components/sections/SeasonPassSection"
import { DEFAULT_COMPANY_DETAILS } from "@/lib/settings/company"
import { TrustStrip } from "@/components/sections/TrustStrip"

// The website's homepage, built from its own sections, so the theme can be seen on the marketing site.
const meta = { title: "Design system/Theme samples", parameters: { layout: "fullscreen" } } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

/** The homepage's sections under a page banner: header, banner, trust strip, service tiles, installation band, Season Pass, footer. */
export const WebsiteHome: Story = {
  name: "Website home",
  // The marketing site's small orange eyebrows (text-primary on white and cream, about 3.2 to 1) are under the 4.5 floor on the LIVE site today, in every
  // theme. This story shows the site as it is, so the rule is off here; the fix is the marketing type conversion (docs/plans/2026-12-27-design-tokens-research.md, section 5).
  parameters: { a11y: { config: { rules: [{ id: "color-contrast", enabled: false }] } } },
  render: () => (
    <>
      <Header company={DEFAULT_COMPANY_DETAILS} />
      <main>
        {/* the hero and the closing strip read settings on the server, so they cannot be drawn here; the page banner stands in for a title */}
        <PageBanner title="Sprinkler service in Northern Colorado" description="Repair, installation, spring turn-ons and fall blowouts." />
        <TrustStrip />
        <ProblemTiles />
        <InstallationBand />
        <SeasonPassSection />
      </main>
      <Footer company={DEFAULT_COMPANY_DETAILS} />
    </>
  ),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("heading", { level: 1 })).toBeInTheDocument()
  },
}
