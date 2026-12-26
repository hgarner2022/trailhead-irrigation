import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { loadCatalogue } from "@/lib/catalogue/load"
import { loadSeasonTiming } from "@/lib/settings/server/season-timing"
import { readOptionalEnv } from "@/lib/env"
import { bookingFormEnabled } from "@/lib/flags"
import { BOOKING_KEYS } from "@/lib/nav"
import { mountainDay } from "@/api/v1/shared"
import { photosConfigured } from "@/lib/photos/store"
import { loadAccountOnFile } from "@/lib/booking/server/account"
import { BookingClient } from "./BookingClient"

// The new booking form, on its own address and served only while APP_BOOKING_FORM=on (not-found otherwise). Nothing on the website links here, it is not in the sitemap, llms.txt or robots.txt,
// and it asks search engines to keep away. The website's Book Online still goes to /book, the Jobber embed. Dynamic so the flag and the open days are read on every request.
export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Book Online", robots: { index: false, follow: false } }

export default async function BookingPage({ searchParams }: { searchParams: Promise<{ service?: string; zones?: string }> }) {
  if (!bookingFormEnabled()) notFound()
  const { service, zones } = await searchParams
  
  const services = await loadCatalogue()
  const timing = await loadSeasonTiming()
  // a signed-in customer's own address and details; null for anyone else, who sees the form as it always was
  const account = await loadAccountOnFile()
  const wanted = (BOOKING_KEYS as readonly string[]).includes(service ?? "") && service !== "season-pass" ? service : undefined
  const parsed = Number(zones)
  return <BookingClient account={account} services={services} today={mountainDay(new Date())} stripeKey={readOptionalEnv("NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY") ?? undefined} timing={timing} passEntry={service === "season-pass"} initialService={wanted} initialZones={Number.isInteger(parsed) && parsed >= 1 && parsed <= 16 ? parsed : undefined} photosOn={photosConfigured()} />
}
