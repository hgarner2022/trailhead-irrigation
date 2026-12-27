import { PassSellCard, type PassSellCardProps } from "@/components/blocks/PassSellCard"
import type { SeasonPassVisit } from "@/lib/season-pass"
import { PageContainer } from "@/components/ui/page-container"

// The Season Pass tab for a customer who holds no pass: the one place the pass is explained to them (docs/plans/2026-11-19-customer-side-design.md, "Account structure (Nov 22 2026)"). The page is the
// sell card and nothing else. `yard` is what the account knows of the customer (`passOfferFacts`): their zones price the card, their name and the season are on its picture. Server component.

export function PassEmptyScreen({ passVisits, yard, href }: { passVisits?: readonly SeasonPassVisit[]; yard?: Pick<PassSellCardProps, "zones" | "firstName" | "season">; href?: string } = {}) {
  return (
    <PageContainer as="main" width="text" data-slot="pass-empty" className="py-8">
      <h1 className="mb-6 type-title text-navy">Season Pass</h1>
      <PassSellCard visits={passVisits} href={href} {...yard} />
    </PageContainer>
  )
}
