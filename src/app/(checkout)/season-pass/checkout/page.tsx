import { redirect } from "next/navigation"
import { MAX_ZONES, MIN_ZONES } from "@/lib/season-pass"
import { carriesZones, loadBookLinks, seasonPassLink } from "@/lib/site/book-links"
import { withZones } from "@/lib/booking-links"

// The old Season Pass checkout is off (the owner, Dec 31 2026). Its address, an old `?renew=` link included, goes where the Season Pass card goes:
// the booking form's Season Pass with the zones while the form sells it, else /contact. The screens and actions beside this file are legacy and kept.
export const dynamic = "force-dynamic"

export default async function CheckoutPage({ searchParams }: { searchParams: Promise<{ zones?: string }> }) {
  const zones = Number((await searchParams).zones)
  const href = seasonPassLink(await loadBookLinks())
  redirect(carriesZones(href) && Number.isInteger(zones) && zones >= MIN_ZONES && zones <= MAX_ZONES ? withZones(href, zones) : href)
}
