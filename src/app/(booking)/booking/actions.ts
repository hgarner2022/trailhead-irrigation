"use server"

import { headers } from "next/headers"
import { after } from "next/server"
import { db } from "@/db"
import { ctxForCheckout } from "@/lib/admin/api-ctx"
import { beginBookingCard as begin, bookingOffers, holdBookingSlot, makeBooking } from "@/lib/booking/server/actions"
import type { DayTimeOffer } from "@/lib/booking/day-time"
import { drain } from "@/lib/queue"
import { handlers } from "@/lib/queue/handlers"
import { clientIpFrom } from "@/app/(checkout)/season-pass/checkout/client-ip"
import type { BookRequest, BookResult } from "./_screens/booking-form-types"

// The booking form's server actions. They run as the anonymous `public` principal (scope `checkout`), so they reach only the handlers that principal is allowed
// (src/api/core/call.ts), and each answers a problem for the screen instead of throwing. The logic is in src/lib/booking/server/actions.ts, tested without Next.

const ctx = async () => ctxForCheckout(undefined, { clientIp: clientIpFrom(await headers()) })

/** The open days and exact times for one service at this address. */
export async function loadOffers(q: { serviceKey: string; zones?: number; town: string; from?: string; until?: string }): Promise<DayTimeOffer[]> {
  return bookingOffers(await ctx(), q)
}

/** Holds the tapped time while the customer finishes booking. */
export async function holdSlot(q: { clientKey: string; serviceKey: string; zones?: number; town: string; day: string; start: string }): Promise<boolean> {
  return holdBookingSlot(await ctx(), q)
}

/** The card step's Stripe form, made for this booking. */
export async function beginBookingCard(q: { clientKey: string; email: string; firstName: string; lastName: string }) {
  return begin(await ctx(), q)
}

/** Book: the answers, then the messages queued by the booking go out after the response. */
export async function createBooking(request: BookRequest, clientKey: string, sessionId: string | null): Promise<BookResult> {
  const result = await makeBooking(await ctx(), request, clientKey, sessionId)
  if (result.ok) after(() => drain(db(), handlers))
  return result
}
