import Image from "next/image"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { PASS_BENEFITS } from "@/lib/season-pass-benefits"
import { MIN_ZONES, SEASON_PASS_VISITS, seasonPassFrom, seasonPassPrice, type SeasonPassVisit } from "@/lib/season-pass"
import { cn } from "@/lib/utils"
import { REST_STYLE, Sheen } from "./PassCard"
import { CARD_ART } from "./pass-card-art"
import { Tick } from "./Tick"
import { COLUMNS } from "@/components/ui/grid"

// The Season Pass offer for a customer who holds none: the Season Pass tab, and Home when nothing is booked (docs/DESIGN.md, Patterns, "Home when nothing is booked").
// Hannah, Dec 26 2026, of the card it replaces (six lines of one weight, two price rules, a large flat picture): "really crappy. Clean this up, professional minimalism,
// but make it look and sound nice." So it is five things and no more: one heading, one sentence that says what the pass is, the three shared benefit lines
// (`src/lib/season-pass-benefits.ts`, one wording everywhere) as a ticked list, ONE price and one button. The picture is the pass itself, the holographic card a holder
// gets, at a modest size with the customer's first name and the season on it; it sits beside the words from `md` and is left out on a phone.
//
// The price is one true sentence, computed by `seasonPassPrice` from the visits Settings prices (`passVisitsFrom`), never a literal:
//   the yard's zones known (the account's one property)  ->  "Your yard, 7 zones" over "$250 for both visits": their own price, exact.
//   not known                                            ->  "Up to 6 zones" over "From $240 for both visits": the smallest yard's price (`seasonPassFrom`).
// The turn-on and the blowout include different zone counts, so no "then $10 a zone" figure is true for the pass as a whole, and the card gives none: the booking
// form asks the zones and shows each visit's exact price. Type by role; pure props, server-safe.

/** The two headings and sentences offered for Hannah's pick (Dec 26 2026). "a" keeps her own heading; "b" is the website's Season Pass heading. Delete the loser. */
export const PASS_SELL_WORDS = {
  a: { eyebrow: null, heading: "Become a Season Pass holder", sentence: "We turn your system on in spring and blow it out in fall." },
  b: { eyebrow: "Season Pass", heading: "Turn-on and blowout, on a schedule we keep for you", sentence: "A Season Pass is your spring turn-on and your fall blowout." },
} as const

export const PASS_SELL_BUTTON = "Get a Season Pass"

const zonesWords = (zones: number) => `${zones} ${zones === 1 ? "zone" : "zones"}`

/** The card's one price: the customer's own when their zones are known, else the smallest yard's. */
export function passSellPrice(zones: number | null | undefined, visits: readonly SeasonPassVisit[] = SEASON_PASS_VISITS): { label: string; from: boolean; amount: number } {
  if (zones && zones > 0) return { label: `Your yard, ${zonesWords(zones)}`, from: false, amount: seasonPassPrice(zones, false, visits) }
  return { label: `Up to ${zonesWords(MIN_ZONES)}`, from: true, amount: seasonPassFrom(visits) }
}

export interface PassSellCardProps {
  /** where "Get a Season Pass" goes */
  href?: string
  /** "outline" where the screen already has its one filled button (account Home with nothing booked, where Book a visit is it) */
  buttonVariant?: "default" | "outline"
  /** the pass's visits priced from the service rows Settings edits (`loadPassVisits` / `passVisitsFrom`); the defaults when absent (stories) */
  visits?: readonly SeasonPassVisit[]
  /** the zone count of the customer's own yard, when the account knows it: the price is then theirs */
  zones?: number | null
  /** on the picture of the pass: the customer's first name and the season a pass bought today is for */
  firstName?: string
  season?: number
  /** which heading and sentence (for review; see PASS_SELL_WORDS) */
  wording?: keyof typeof PASS_SELL_WORDS
  className?: string
}

export function PassSellCard({ href = "/season-pass", buttonVariant = "default", visits = SEASON_PASS_VISITS, zones, firstName, season, wording = "a", className }: PassSellCardProps) {
  const words = PASS_SELL_WORDS[wording]
  const price = passSellPrice(zones, visits)
  return (
    <Card data-slot="pass-sell" className={cn("overflow-hidden", className)}>
      <CardContent className={cn("grid items-center gap-8 p-6 md:gap-12 md:p-8", COLUMNS["picture-end"])}>
        <div className="max-w-xl">
          {words.eyebrow && <p className="type-caption mb-2 text-primary-deep">{words.eyebrow}</p>}
          <h2 className="type-heading text-navy">{words.heading}</h2>
          <p className="type-body mt-2 text-foreground">{words.sentence}</p>
          <ul className="mt-5 space-y-2">
            {PASS_BENEFITS.map((line) => (
              <li key={line} className="type-body flex items-start gap-2.5 leading-snug text-foreground">
                <Tick className="mt-1" />
                {line}
              </li>
            ))}
          </ul>
          <div data-slot="pass-sell-price" className="mt-6 border-t border-border pt-5">
            <p className="type-meta text-muted-foreground">{price.label}</p>
            <p className="type-body mt-1 text-foreground">
              {price.from && "From "}
              <span className="type-option tabular-nums text-navy">{`$${price.amount}`}</span>
              {" for both visits"}
            </p>
          </div>
          <Button asChild variant={buttonVariant} className="mt-6">
            <a href={href}>{PASS_SELL_BUTTON}</a>
          </Button>
        </div>
        <PassPicture firstName={firstName} season={season} />
      </CardContent>
    </Card>
  )
}

/** The pass as a holder has it: the card's own artwork and sheen (PassCard's, still), the name and the season. Decorative; not drawn on a phone. */
function PassPicture({ firstName, season }: { firstName?: string; season?: number }) {
  return (
    <div aria-hidden data-slot="pass-sell-picture" style={REST_STYLE} className="relative isolate hidden aspect-[8/5] w-72 -rotate-2 overflow-hidden rounded-lg bg-navy shadow-lg md:block lg:w-80">
      <Image src={CARD_ART.holo} alt="" fill sizes="320px" className="object-cover" />
      <Sheen art="holo" live={false} />
      <div className="absolute inset-0 bg-radial-[at_top_left] from-background/80 from-0% via-background/35 via-35% to-transparent to-65%" />
      <div className="absolute left-4 top-4">
        <p className="whitespace-nowrap text-[10px] font-semibold uppercase leading-tight tracking-[0.12em] text-navy">Trailhead Lawn &amp; Irrigation</p>
        {firstName && <p className="mt-1.5 font-display type-ui-3xl font-semibold leading-none text-navy">{firstName}</p>}
        <p className="mt-1 font-display type-ui-large leading-tight text-navy/80">{season ? `Season Pass ${season}` : "Season Pass"}</p>
      </div>
    </div>
  )
}
