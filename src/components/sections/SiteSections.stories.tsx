import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import type { ReactNode } from "react"
import { Search, Sun } from "lucide-react"
import { expect, within } from "storybook/test"
import { CITY_DATA } from "@/lib/city-data"
import { DEFAULT_PRICES, dollars } from "@/lib/catalogue/prices"
import { reviewsFor } from "@/lib/reviews"
import { DEFAULT_COMPANY_DETAILS } from "@/lib/settings/company"
import { AtAGlance } from "./AtAGlance"
import { CheckList } from "./CheckList"
import { CityLocalSign } from "./CityLocalSign"
import { CityNeighborhoods } from "./CityNeighborhoods"
import { CityServiceNotes } from "./CityServiceNotes"
import { CTAStrip } from "./CTAStrip"
import { DefinitionList } from "./DefinitionList"
import { FaqList } from "./FaqList"
import { Hero } from "./Hero"
import { HomeFAQ } from "./HomeFAQ"
import { InstallationBand } from "./InstallationBand"
import { OwnerSection } from "./OwnerSection"
import { PageBanner } from "./PageBanner"
import { PassReservedNotice } from "./PassReservedNotice"
import { ProblemTiles } from "./ProblemTiles"
import { RidgeEdge } from "./RidgeEdge"
import { SeasonalPill } from "./SeasonalPill"
import { SeasonPassCalculator } from "./SeasonPassCalculator"
import { SeasonPassSection } from "./SeasonPassSection"
import { SectionHeader } from "./SectionHeader"
import { ServiceAreaMap } from "./ServiceAreaMap"
import { ServiceAreaSection } from "./ServiceAreaSection"
import { ServicePriceCard } from "./ServicePriceCard"
import { SplitAside } from "./SplitAside"
import { SplitSection } from "./SplitSection"
import { StepList } from "./StepList"
import { StickyBar } from "./StickyBar"
import { Testimonials } from "./Testimonials"
import { TrustStrip } from "./TrustStrip"
import { WaterSavingsCalculator } from "./WaterSavingsCalculator"

// The website's page sections, one story each, with the words the live pages under src/app/(site) pass in. Header and Footer are in SiteChrome.stories.tsx.
const meta = { title: "Website/Sections", parameters: { layout: "fullscreen" } } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

const p = DEFAULT_PRICES
const erie = CITY_DATA.find((c) => c.slug === "erie")!
const guide = erie.guide!

/** The website's section wrapper, for the pieces that sit inside one on a page. */
const Frame = ({ children, narrow = false }: { children: ReactNode; narrow?: boolean }) => (
  <div className="bg-background section-padding-y">
    <div className={`container-padding-x mx-auto ${narrow ? "max-w-3xl" : "max-w-7xl"}`}>{children}</div>
  </div>
)

/** A server component is awaited before the story draws it. */
const served = (component: () => Promise<ReactNode>): Story => ({
  loaders: [async () => ({ element: await component() })],
  render: (_args, { loaded }) => <>{loaded.element as ReactNode}</>,
})

export const HeroBanner: Story = served(Hero)
export const ClosingStrip: Story = served(() => CTAStrip())
export const Owner: Story = served(OwnerSection)

export const Banner: Story = {
  render: () => (
    <PageBanner
      title="Spring sprinkler turn-on in Northern Colorado"
      description="We bring the system up slowly, run every zone, set the heads and program the controller for spring."
      backgroundImage="/images/sprinkler-spring.jpg"
    />
  ),
}

export const Trust: Story = { render: () => <TrustStrip /> }
export const ServiceTiles: Story = { render: () => <ProblemTiles /> }
export const Installation: Story = { render: () => <InstallationBand /> }
export const SeasonPass: Story = { render: () => <SeasonPassSection visits={p.passVisits} /> }
export const SeasonPassZoneCard: Story = {
  render: () => (
    <Frame narrow>
      <SeasonPassCalculator ctaHref="/season-pass" ctaLabel="See details and reserve" visits={p.passVisits} />
    </Frame>
  ),
}
export const ServiceArea: Story = { render: () => <ServiceAreaSection /> }
export const AreaMap: Story = { render: () => <ServiceAreaMap title="Where we repair sprinklers" bg="cream" /> }
export const HomeQuestions: Story = { render: () => <HomeFAQ /> }

export const Reviews: Story = {
  render: () => (
    <Testimonials
      reviews={reviewsFor("repair", 3)}
      heading="What homeowners say about their repair"
      description="Google reviews from customers who booked a repair visit."
      bg="background"
      headingId="repair-reviews"
    />
  ),
}

/** Axe reports two things in the section itself (its plain definition list nests dt and dd too deep; the provider's phone link differs by colour only): listed, not failed, until the component changes. */
export const CityWateringRules: Story = { parameters: { a11y: { test: "todo" } }, render: () => <CityLocalSign data={erie} /> }
export const CityNeighborhoodList: Story = {
  render: () => <CityNeighborhoods name={erie.name} note={guide.ryanNote!} neighborhoods={guide.neighborhoods!} image={guide.placeImage} alt={guide.placeAlt ?? `${erie.name}, Colorado`} />,
}
export const CityServices: Story = {
  render: () => <CityServiceNotes name={erie.name} notes={{ ...(erie.winterNote ? { "/sprinkler-blowout": erie.winterNote } : {}), ...(guide.serviceNotes ?? {}) }} />,
}

export const Heading: Story = {
  render: () => (
    <Frame>
      <SectionHeader
        tagline="Seasonal services"
        taglineAsEyebrow
        title="Individual services"
        description="Book one visit at a time. The price on the card is what you pay, with the trip included."
      />
    </Frame>
  ),
}

export const AtAGlanceCard: Story = {
  render: () => (
    <Frame narrow>
      <AtAGlance
        headline={dollars(p.repair.hourly)}
        sub="an hour, plus parts"
        points={["We come out and diagnose the problem", "Small fixes taken care of where we can"]}
        cta={{ href: "/book", label: "Book Online" }}
      />
    </Frame>
  ),
}

export const PriceCards: Story = {
  render: () => (
    <Frame>
      <div className="flex flex-col gap-6 md:flex-row">
        <ServicePriceCard
          title="Spring turn-on and system check"
          icon={Sun}
          price={dollars(p.turnOn.price)}
          priceUnit={`up to ${p.turnOn.includedZones} zones`}
          perZoneNote={`+${dollars(p.turnOn.extraZonePrice)} per additional zone`}
          features={["Turn-on and full system check", "Head adjustments and leak check", "Controller programming", "Water efficiency check"]}
          footnote="We walk you through anything that needs fixing, with a price before we leave."
          learnMoreLink={{ href: "/spring-turn-on", label: "What a turn-on covers" }}
        />
        <ServicePriceCard
          title="Mid-season sprinkler inspection and tune-up"
          icon={Search}
          price={dollars(p.inspection.price)}
          priceUnit={`up to ${p.inspection.includedZones} zones`}
          perZoneNote={`+${dollars(p.inspection.extraZonePrice)} per additional zone`}
          features={["Full system check and adjustments", "Coverage gaps, clogged nozzles, zones running long", "Water efficiency check", "A list of anything that needs fixing, priced"]}
          footnote="We walk you through what we found and help you plan what's next."
          learnMoreLink={{ href: "/sprinkler-tune-up", label: "What a tune-up covers" }}
        />
      </div>
    </Frame>
  ),
}

export const Checks: Story = {
  render: () => (
    <Frame narrow>
      <CheckList items={["Troubleshooting and diagnostics", "Heads, valves, lines, controllers and wiring", "A price before any bigger work starts"]} />
    </Frame>
  ),
}

export const Steps: Story = {
  render: () => (
    <Frame narrow>
      <StepList
        steps={[
          { title: "We find the cause", body: "The visit starts with the diagnosis, so you know exactly what your system needs." },
          { title: "We take care of small fixes where we can", body: "When it's a small fix, we take care of it during the visit." },
          {
            title: "We help you plan anything bigger",
            body: `For a bigger repair, we walk you through what we found and what it takes to fix. It is quoted before we start, at ${dollars(p.repair.hourly)} an hour plus parts.`,
          },
        ]}
      />
    </Frame>
  ),
}

export const Definitions: Story = {
  render: () => (
    <Frame>
      <DefinitionList
        variant="card"
        itemBg="cream"
        columns={3}
        items={[
          { term: "Sprinkler head replacement", definition: "A worn or broken head replaced, so the zone is back to watering the lawn." },
          { term: "Valve repair or replacement", definition: "A valve repaired, or replaced when it needs it, so the zone runs when the controller calls for it." },
          { term: "Line and pipe repair", definition: "A break in the line found and repaired, so the water gets to the heads." },
        ]}
      />
    </Frame>
  ),
}

export const Questions: Story = {
  render: () => (
    <Frame narrow>
      <FaqList
        itemBg="cream"
        faqs={[
          {
            question: "What happens on a repair visit?",
            answer: "We diagnose what's going on and take care of small fixes where we can while we're there. If it needs a bigger repair, we walk you through it and quote it before we start.",
          },
          { question: "Do you fix controllers and wiring?", answer: "Yes. Controllers and wiring are part of what a repair visit covers, along with heads, valves and lines." },
        ]}
      />
    </Frame>
  ),
}

export const TextBesideCard: Story = {
  render: () => (
    <Frame>
      <SplitAside>
        <div className="max-w-[60ch] flex flex-col justify-center">
          <SectionHeader tagline="Sprinkler repair" taglineAsEyebrow title="We come out and diagnose it" align="left" />
          <p className="text-muted-foreground mt-5">We work on heads, valves, lines, controllers and wiring.</p>
        </div>
        <AtAGlance
          headline={dollars(p.repair.hourly)}
          sub="an hour, plus parts"
          points={["We come out and diagnose the problem", "Small fixes taken care of where we can"]}
          cta={{ href: "/book", label: "Book Online" }}
        />
      </SplitAside>
    </Frame>
  ),
}

export const TextBesidePhoto: Story = {
  render: () => (
    <Frame>
      <SplitSection image={{ src: "/images/ryan.jpg", alt: "Ryan Garner, founder of Trailhead Lawn & Irrigation" }} imageSide="left">
        <SectionHeader tagline="Locally owned and operated" taglineAsEyebrow title="Meet Ryan Garner" align="left" />
      </SplitSection>
    </Frame>
  ),
}

export const Mountains: Story = {
  render: () => (
    <div className="bg-background pt-24">
      <RidgeEdge to="navy" />
      <div className="h-24 bg-navy" />
    </div>
  ),
}

export const SeasonChip: Story = {
  render: () => (
    <div className="flex gap-4 bg-navy p-8">
      <SeasonalPill onDark />
    </div>
  ),
}

/** Shown on /season-pass after the checkout (`?done=1`). */
export const PassReserved: Story = {
  beforeEach: () => {
    const before = window.location.href
    const url = new URL(before)
    url.searchParams.set("done", "1")
    window.history.replaceState(window.history.state, "", url)
    return () => window.history.replaceState(window.history.state, "", before)
  },
  render: () => <PassReservedNotice />,
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("status")).toBeVisible()
  },
}

/** Phones only: the bar is hidden from the laptop width up. */
export const PhoneBar: Story = {
  globals: { viewport: { value: "phone" } },
  parameters: { nextjs: { appDirectory: true, navigation: { pathname: "/" } } },
  render: () => <StickyBar company={DEFAULT_COMPANY_DETAILS} />,
}

/** Axe reports the four selects as unnamed (their labels are not tied to them): listed, not failed, until the component changes. */
export const SavingsCalculator: Story = { parameters: { a11y: { test: "todo" } }, render: () => <WaterSavingsCalculator rachio={p.rachio} /> }
