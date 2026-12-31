import Link from "next/link"
import { Card, CardContent } from "@/components/ui/card"
import { buttonVariants } from "@/components/ui/button"
import { CheckList } from "@/components/sections/CheckList"

/** The two trust facts every card ends with (the homepage trust strip states the same two). */
export const TRUST_POINTS = ["5.0 on Google", "Licensed and insured"]

/** A headline that is a price ("$145", "$3,000") is drawn at the display size; a word ("Quoted") is not. */
const isPrice = (headline: string) => /^\$\d/.test(headline)

type AtAGlanceProps = {
  /** The big line: a price ("$145") or "Quoted". */
  headline: string
  /** The words beside it: "for up to 8 zones", "an hour, plus parts", "for your yard". */
  sub: string
  /** Reasons to book, each a positive fact about what the customer gets. The two trust facts are added after them. */
  points: string[]
  cta: { href: string; label: string }
  /** Book Online hides below lg, where the sticky bar carries it; a quote button always shows. */
  ctaOnPhone?: boolean
  /** Stands where the button was (the blowout while it is not bookable online). */
  notice?: React.ReactNode
}

/**
 * The "At a glance" card on every service page (Hannah, Dec 16 2026): always positive, only what would make someone press the
 * button. The price or "Quoted", a short check list of what you get, the two trust facts, the one button. No timing, no "repairs"
 * row, no label and value pairs. One component so the seven pages cannot drift.
 */
export function AtAGlance({ headline, sub, points, cta, ctaOnPhone = false, notice }: AtAGlanceProps) {
  return (
    <Card className="bg-cream h-full">
      <CardContent className="p-6 flex flex-col h-full">
        <p className="type-site-fine font-semibold uppercase tracking-widest text-primary-dark">At a glance</p>
        {isPrice(headline) ? (
          <p className="mt-3 flex flex-wrap items-baseline gap-x-2">
            <span className="type-site-figure text-navy">{headline}</span>
            <span className="text-muted-foreground">{sub}</span>
          </p>
        ) : (
          // A word in place of a price ("Quoted for your yard") reads as one calm phrase at heading size; the big display size is for a real price only (Hannah, Dec 26 2026).
          <p data-slot="at-a-glance-words" className="mt-3 type-site-heading text-navy">
            {headline} {sub}
          </p>
        )}
        <CheckList items={[...points, ...TRUST_POINTS]} className="mt-6 border-t border-border pt-6" />
        <div className={ctaOnPhone ? "mt-auto pt-6" : "mt-auto pt-6 hidden lg:block"}>
          {notice ?? (
            <Link href={cta.href} className={buttonVariants({ size: "lg", className: "w-full" })}>
              {cta.label}
            </Link>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
