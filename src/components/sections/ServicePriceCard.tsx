import Link from "next/link"
import { BOOK_LINKS_OFF, bookLink } from "@/lib/booking-links"
import type { LucideIcon } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { buttonVariants } from "@/components/ui/button"
import { CheckList } from "@/components/sections/CheckList"
import { cn } from "@/lib/utils"
import { TAP_44 } from "@/components/sections/tap-target"

type ServicePriceCardProps = {
  title: string
  icon: LucideIcon
  /** Tailwind classes for the icon's circle background (e.g. "bg-primary/10"). */
  iconBgClass?: string
  /** Tailwind class for the icon color (e.g. "text-primary"). */
  iconColorClass?: string
  /** Big price (e.g. "$145"). */
  price: string
  /** Small qualifier next to the price (e.g. "up to 8 zones"). */
  priceUnit?: string
  /** Orange line below the price (e.g. "+$10 per additional zone"). Optional. */
  perZoneNote?: string
  /** Bullet features, rendered with check icons. */
  features: string[]
  /** Small note in muted color above the CTA (e.g. "Materials not included if repairs are needed."). */
  footnote?: string
  /** Booking link: the one booking helper's (`bookLink`, src/lib/booking-links.ts), handed in by the page. Defaults to today's, /book. */
  bookHref?: string
  /** Stands where the button was (the blowout while it is not bookable online). */
  notice?: React.ReactNode
  /** CTA button text. Defaults to "Book Online". */
  ctaLabel?: string
  /** Optional "Learn more" secondary link rendered above the booking CTA. */
  learnMoreLink?: { href: string; label: string }
  className?: string
}

// Standardized service-pricing card. Replaces three copy-pasted card
// implementations on /pricing and is reusable for new services.

export function ServicePriceCard({
  title,
  icon: Icon,
  iconBgClass = "bg-primary/10",
  iconColorClass = "text-primary",
  price,
  priceUnit,
  perZoneNote,
  features,
  footnote,
  bookHref = bookLink(BOOK_LINKS_OFF),
  ctaLabel = "Book Online",
  learnMoreLink,
  notice,
  className,
}: ServicePriceCardProps) {
  return (
    <Card
      className={cn(
        "relative overflow-hidden border-border hover:border-primary/30 transition-colors flex flex-col",
        className
      )}
    >
      <CardHeader className="pb-3">
        <div className="flex items-center gap-3 mb-2">
          <div
            className={cn(
              "flex items-center justify-center w-10 h-10 rounded-full",
              iconBgClass
            )}
          >
            <Icon className={cn("w-5 h-5", iconColorClass)} />
          </div>
          <CardTitle className="type-site-large">{title}</CardTitle>
        </div>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-4">
        <div>
          <div className="flex items-baseline gap-1">
            <span className="type-site-figure text-foreground">{price}</span>
            {priceUnit && (
              <span className="text-muted-foreground type-site-small">{priceUnit}</span>
            )}
          </div>
          {perZoneNote && (
            <p className="type-site-small text-primary-dark font-semibold mt-1">
              {perZoneNote}
            </p>
          )}
        </div>
        <CheckList items={features} size="sm" />
        {footnote && (
          <p className="type-site-fine text-muted-foreground mt-2">{footnote}</p>
        )}
        {learnMoreLink && (
          <Link
            href={learnMoreLink.href}
            className={cn(TAP_44, "type-site-small text-primary-dark hover:underline font-semibold mt-auto")}
          >
            {learnMoreLink.label}
          </Link>
        )}
        {notice ? (
          <div className={cn(!learnMoreLink && "mt-auto")}>{notice}</div>
        ) : (
          <Link
            href={bookHref}
            className={cn(
              buttonVariants({ size: "sm" }),
              // 44 high with 14 text on a phone (it is the card's one action); the small 32 button from md
              "w-full max-md:h-11 max-md:type-site-small",
              !learnMoreLink && "mt-auto"
            )}
          >
            {ctaLabel}
          </Link>
        )}
      </CardContent>
    </Card>
  )
}
