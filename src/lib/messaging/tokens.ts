import "server-only"
import { createHmac, timingSafeEqual } from "node:crypto"
import { readEnv } from "@/lib/env"

type Purpose = "pass-image" | "visit-calendar" | "invoice-pay" | "quote-view" | "unsubscribe" | "report-photo"

/**
 * The signed token on a link in a message: an HMAC of the purpose and the row id with `API_KEY_PEPPER`, so a pass image or a
 * calendar file cannot be fetched by guessing an id, and a token for one purpose never opens another. It does not expire;
 * what it opens is a picture of the customer's own pass or one visit's day.
 */
export function signToken(purpose: Purpose, id: string): string {
  const { API_KEY_PEPPER } = readEnv(["API_KEY_PEPPER"])
  return createHmac("sha256", API_KEY_PEPPER).update(`${purpose}:${id}`).digest("base64url").slice(0, 32)
}

export function verifyToken(purpose: Purpose, id: string, token: string | null): boolean {
  if (!token) return false
  const want = Buffer.from(signToken(purpose, id))
  const given = Buffer.from(token)
  return given.length === want.length && timingSafeEqual(given, want)
}

/** The pass card in an email. New links sign the pass's job id; a link signed over an old pass id still verifies over that id as it arrives and is then resolved (`resolvePassJob`). */
export const passImageUrl = (origin: string, passId: string) => `${origin}/api/pass-image/${passId}?token=${signToken("pass-image", passId)}`
export const visitCalendarUrl = (origin: string, visitId: string) => `${origin}/api/visits/${visitId}/calendar.ics?token=${signToken("visit-calendar", visitId)}`

/** What a "What we did" photo link is bound to: the invoice or the payment whose report shows it. */
export type ReportSource = { invoiceId: string } | { paymentId: string }

const reportSourceKey = (source: ReportSource) => ("invoiceId" in source ? `invoice:${source.invoiceId}` : `payment:${source.paymentId}`)

/**
 * A photo of "What we did" on the pay page and in the invoice and receipt emails: our own serving route with the invoice (or payment) it belongs to and a
 * signature over the source AND the photo id, purpose `report-photo`. It opens that one photo, and only while the source's report still shows it (the route
 * recomputes the report, `findReportPhoto`); a guessed photo id, another photo's signature or another invoice's never opens anything.
 */
export function reportPhotoUrl(origin: string, source: ReportSource, photoId: string): string {
  const [param, id] = "invoiceId" in source ? ["invoice", source.invoiceId] : ["payment", source.paymentId]
  return `${origin}/api/photos/${photoId}?${param}=${encodeURIComponent(id)}&k=${signToken("report-photo", `${reportSourceKey(source)}:${photoId}`)}`
}

export const verifyReportPhoto = (source: ReportSource, photoId: string, token: string | null): boolean => verifyToken("report-photo", `${reportSourceKey(source)}:${photoId}`, token)

/** The pay link in an invoice: the pay page for that one invoice, with the token that stands in for signing in. It opens that invoice and nothing else. */
export const payUrl = (origin: string, invoiceId: string) => `${origin}/pay/${invoiceId}?token=${signToken("invoice-pay", invoiceId)}`

/**
 * The link in a quote message: the quote page, `/quote/<number>?token=`, with the token signed over the quote's id so it opens that one quote and nothing else. Like the
 * pay link it does not expire; a Replaced or Archived quote opens a page that says so.
 */
export const quoteUrl = (origin: string, quoteId: string, number: string) => `${origin}/quote/${number}?token=${signToken("quote-view", quoteId)}`

/** How long the link in a text about a visit keeps opening that visit's page. */
export const VISIT_LINK_DAYS = 30

const visitLinkSig = (visitId: string, customerId: string, exp: number) => {
  const { API_KEY_PEPPER } = readEnv(["API_KEY_PEPPER"])
  return createHmac("sha256", API_KEY_PEPPER).update(`visit-link:${visitId}:${customerId}:${exp}`).digest("base64url").slice(0, 32)
}

/**
 * The signed token on the link in a customer's text about one visit: `<expiry seconds>.<signature>`, the HMAC over the purpose, the visit id, the
 * customer id and the expiry, so it opens that one visit for that one customer, for 30 days, and nothing else. It stands in for signing in on that
 * visit's page only (`/account/visits/<id>?t=`); a token for one visit never opens another, and a token for another customer never opens this one.
 */
export function signVisitLink(visitId: string, customerId: string, now = new Date()): string {
  const exp = Math.floor(now.getTime() / 1000) + VISIT_LINK_DAYS * 86_400
  return `${exp}.${visitLinkSig(visitId, customerId, exp)}`
}

export function verifyVisitLink(visitId: string, customerId: string, token: string | null | undefined, now = new Date()): boolean {
  if (!token) return false
  const [expText, sig = ""] = token.split(".")
  const exp = Number(expText)
  if (!Number.isInteger(exp) || exp * 1000 < now.getTime()) return false
  const want = Buffer.from(visitLinkSig(visitId, customerId, exp))
  const given = Buffer.from(sig)
  return given.length === want.length && timingSafeEqual(given, want)
}

const photoGrantSig = (kind: string, id: string, exp: number) => {
  const { API_KEY_PEPPER } = readEnv(["API_KEY_PEPPER"])
  return createHmac("sha256", API_KEY_PEPPER).update(`photo-grant:${kind}:${id}:${exp}`).digest("base64url").slice(0, 32)
}

/**
 * The upload grant a booking hands back to the browser that made it: `<kind>.<id>.<expiry seconds>.<signature>`, an HMAC over the purpose, the target (one visit the booking made, or one
 * request) and the expiry. It lets that browser add photos to that one record for a short while and nothing else: it reads nothing (not the visit, the customer or a photo), opens no
 * page, and a grant for one record never fits another. It is made only after the booking or request exists, so a stranger can never write to the store without one.
 */
export function signPhotoGrant(target: { kind: "visit" | "request"; id: string }, now = new Date(), minutes = 30): string {
  const exp = Math.floor(now.getTime() / 1000) + minutes * 60
  return `${target.kind}.${target.id}.${exp}.${photoGrantSig(target.kind, target.id, exp)}`
}

/** The record a valid, unexpired grant names, or null for a wrong, forged, expired or another purpose's token. */
export function readPhotoGrant(grant: string | null | undefined, now = new Date()): { kind: "visit" | "request"; id: string } | null {
  if (!grant || grant.length > 300) return null
  const parts = grant.split(".")
  if (parts.length < 4) return null
  const kind = parts[0]
  const sig = parts[parts.length - 1]!
  const exp = Number(parts[parts.length - 2])
  const id = parts.slice(1, -2).join(".")
  if ((kind !== "visit" && kind !== "request") || !id || !Number.isInteger(exp) || exp * 1000 < now.getTime()) return null
  const want = Buffer.from(photoGrantSig(kind, id, exp))
  const given = Buffer.from(sig)
  return given.length === want.length && timingSafeEqual(given, want) ? { kind, id } : null
}

/** When a visit link's token stops working, read off the token itself (not verified here); null for something that is not one. */
export function visitLinkExpiry(token: string): Date | null {
  const exp = Number(token.split(".")[0])
  return Number.isInteger(exp) && exp > 0 ? new Date(exp * 1000) : null
}

/**
 * The link in a message about a visit: that visit's page, already signed in as its customer. Signed from the start of the (UTC) day, so every link made for a visit on one day is the
 * same address and its short link is reused (`shortLinkFor`); it opens the page for `VISIT_LINK_DAYS` days counted from that midnight.
 */
export const visitLinkUrl = (origin: string, visitId: string, customerId: string, now = new Date()) => `${origin}/account/visits/${visitId}?t=${signVisitLink(visitId, customerId, new Date(Math.floor(now.getTime() / 86_400_000) * 86_400_000))}`

/**
 * The link in a marketing email's footer: `/unsubscribe?token=<customer id>.<signature>`. The token carries the customer id (so no id sits in the address Google Analytics sees: `stripSecretParams`
 * removes the whole `token`) and a signature over the purpose `unsubscribe` and that id, so it opens one customer's opt-out and nothing else, and a pay or quote token never opens it. It
 * does not expire: an opt-out link in an old email must keep working, and all it can do is turn that customer's marketing email off, which the customer may always do.
 */
export const unsubscribeToken = (customerId: string) => `${customerId}.${signToken("unsubscribe", customerId)}`
export const unsubscribeUrl = (origin: string, customerId: string) => `${origin}/unsubscribe?token=${unsubscribeToken(customerId)}`
/** The same token as an address the mail provider can POST to (RFC 8058 one-click): the `List-Unsubscribe` header's address. */
export const unsubscribePostUrl = (origin: string, customerId: string) => `${origin}/api/unsubscribe?token=${unsubscribeToken(customerId)}`

/** The customer id a valid unsubscribe token names, or null for a wrong, forged or another purpose's token. */
export function customerOfUnsubscribeToken(token: string | null | undefined): string | null {
  if (!token) return null
  const dot = token.lastIndexOf(".")
  if (dot < 1) return null
  const id = token.slice(0, dot)
  return verifyToken("unsubscribe", id, token.slice(dot + 1)) ? id : null
}
