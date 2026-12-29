import { asc } from "drizzle-orm"
import { NextResponse } from "next/server"
import { placesCallAllowed } from "@/api/core/public-rate"
import { clientIpFrom } from "@/app/(checkout)/season-pass/checkout/client-ip"
import { db } from "@/db"
import * as s from "@/db/schema"
import { readOptionalEnv } from "@/lib/env"
import { MIN_QUERY } from "@/lib/places"
import { autocomplete, placeDetails } from "@/lib/places/google-server"
import { reserve } from "@/lib/scheduling/server/provider-usage"

// The checkout's address lookup. `?q=` answers up to five suggestions from
// Google Places, `?id=` the whole address behind one of them. The key stays
// here on the server; without it `q` answers none and `id` answers 404, and
// the checkout falls back to its typed fields. Nothing is cached or stored.
// Every call to Google is on the business's bill, so two guards come first and each answers exactly as "no key" does: a brake per client address
// (`placesCallAllowed`, in memory) and the month's counter (`reserve`, product `google-places`, one unit a call, the stop in `provider-limits.ts`). A counter that
// cannot be read refuses, as it does for Mapbox.

const MAX_QUERY = 200
const NO_STORE = { "Cache-Control": "no-store" }

/** True when this call to Google is within the month's stop; it is counted whatever Google then answers. */
async function withinMonth(now: Date): Promise<boolean> {
  try {
    const database = db()
    const [org] = await database.select({ id: s.organization.id }).from(s.organization).orderBy(asc(s.organization.createdAt)).limit(1)
    return org ? await reserve(database, org.id, "google-places", 1, now, { homeRow: false }) : false
  } catch {
    return false
  }
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const key = readOptionalEnv("GOOGLE_PLACES_KEY")
  // The key is restricted to the website in Google Cloud, so the server names the site as the referer.
  const google = key ? { key, referer: readOptionalEnv("APP_URL") ?? "https://www.trailheadirrigation.com" } : null
  const id = params.get("id")
  const q = (params.get("q") ?? "").trim().slice(0, MAX_QUERY)
  const now = new Date()
  // Asked only for a call that would reach Google, so a short query or a missing key costs nothing and counts nothing.
  const asks = google !== null && (id !== null || q.length >= MIN_QUERY)
  const allowed = asks && placesCallAllowed(clientIpFrom(request.headers), now) && (await withinMonth(now)) ? google : null
  if (id !== null) {
    const place = allowed ? await placeDetails(allowed, id) : null
    return place ? NextResponse.json(place, { headers: NO_STORE }) : NextResponse.json({ error: "No such address" }, { status: 404, headers: NO_STORE })
  }
  const found = allowed && q.length >= MIN_QUERY ? await autocomplete(allowed, q) : []
  return NextResponse.json(found, { headers: NO_STORE })
}
