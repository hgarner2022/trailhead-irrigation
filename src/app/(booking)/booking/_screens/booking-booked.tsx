"use client"

import { textLinkClass } from "@/components/blocks/TextLink"
import Link from "next/link"
import { AddToCalendarLinks } from "@/components/blocks/AddToCalendarLinks"
import { BookedCard, type BookedVisitLine } from "@/components/blocks/BookedCard"
import { PassVisitsList } from "./booking-pass-visits"
import { channelWords, receiptLine, type ContactChannel } from "@/lib/portal/channel-words"
import { photoCount } from "@/components/blocks/PhotoPicker"
import { DAYS_FULL, clock12, type DayTimePick } from "@/lib/booking/day-time"
import { QUOTE_DONE } from "@/lib/booking/services"
import { useCompany } from "@/components/blocks/company-context"
import { fillTemplate } from "@/emails/editable"
import { whoIsComingFirst } from "@/emails/format"
import { longDay } from "@/lib/portal/words"
import { CARD_NONE, PAY_AT_VISIT, phoneWords } from "./booking-form-model"
import type { BookedVisitFacts } from "./booking-form-types"

// The last screen: its title ("Your repair is booked.") is the page's h1; the shell's small label above it ("Booked", "Request sent") is a plain line. No Back and no Continue, because there is nothing to go back to. A booking shows the booked card with the exact time, "You added 2 photos", what happens next on a trail line,
// Add to calendar, the way into your Trailhead account. A request (a service we quote, or a booking with no open day) has no card and no day: "Thanks. We've got your
// request." and the contact the customer gave, never a time we do not know; a request for a quote adds Ryan's number as plain help. The words follow how the customer asked to be reached. Pure props.

// 44px tall, as every account link is (min-h-(--control-touch))
const LINK = textLinkClass({ touch: "inline", weight: "medium", className: "inline-flex min-h-(--control-touch) items-center" })

/** Who is coming in the day-before reminder's own words (Settings › Messages, "{who} is coming tomorrow at {time}"): the first name of the person on the visit, else "The Trailhead crew" (`whoIsComingFirst`, the emails' rule). */
const coming = (who: string | null, time: string | null, service?: string) => fillTemplate(`{who} is coming tomorrow at {time}${service ? " for your {service}" : ""}.`, { who: whoIsComingFirst({ who }), time, service })

/** The calendar row for one booked visit: the stories draw sample links; the live form has the visit's own (Google's link and the signed .ics), and none when it was not given. */
function Calendar({ facts, sample }: { facts?: BookedVisitFacts; sample: boolean }) {
  const calendar = facts?.calendar ?? (sample ? { googleHref: "https://calendar.google.com/calendar/render?action=TEMPLATE", icsHref: "/api/visits/v1/calendar.ics?token=t" } : null)
  return calendar ? (
    <div className="mt-6">
      <AddToCalendarLinks googleHref={calendar.googleHref} icsHref={calendar.icsHref} />
    </div>
  ) : null
}

/** What happens after a visit paid by the card saved here: the same line the Season Pass uses, the receipt by the customer's channel. */
const cardCharged = (c: ContactChannel) => `Your card is charged and we send your receipt by ${channelWords(c)}.`

const dayBefore = (iso: string) => {
  const d = new Date(`${iso}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() - 1)
  return d.toISOString().slice(0, 10)
}

function Trail({ lines }: { lines: { key: string; lead: string; text: string }[] }) {
  return (
    <section data-slot="done-next" aria-labelledby="done-next-heading" className="mt-10">
      <h2 id="done-next-heading" className="type-heading text-navy">
        What happens next
      </h2>
      <ol className="mt-5 ml-1.5 border-l-2 border-navy/15">
        {lines.map((l) => (
          <li key={l.key} className="relative pb-6 pl-6 last:pb-0">
            <span aria-hidden className="absolute top-[0.55rem] -left-[0.4375rem] size-3 rounded-full border-2 border-background bg-primary" />
            <p className="type-option text-navy">{l.lead}</p>
            <p className="mt-1.5 type-body text-foreground">{l.text}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}

/** A Season Pass bought on a date: its name, one card line per visit (the day or the preference), and the visits that have a day for the reminder and the calendar. */
export interface BookedPass {
  name: string
  /** "Erie · 8 zones": the town and zones on the card */
  detail?: string
  lines: BookedVisitLine[]
  /** the pass visits booked on a day and a time (the far visit holds only its preference), for the reminder and the calendar */
  exact: { kind?: string; name: string; day: string; start?: string | null }[]
}

export interface BookingBookedProps {
  service: string
  where: string
  channel: ContactChannel
  phone: string
  email: string
  /** the booked day and time; absent for a request or a booking with no open day */
  pick?: DayTimePick
  photos: number
  /** no day was offered or taken: a request about a day */
  callback?: boolean
  quote?: boolean
  onOpenAccount?: () => void
  /** a Season Pass: the card lists every visit */
  pass?: BookedPass
  /** "Visa ending 4242" or "No card" */
  card?: string
  /** the live form: what the booking answered for each visit it booked on a day (who is coming, the calendar links); absent in the stories, which show Ryan and sample links */
  visits?: BookedVisitFacts[]
}

export function BookingBooked({ service, where, channel, phone, email, pick, photos, callback, quote, onOpenAccount, pass, card, visits }: BookingBookedProps) {
  const company = useCompany()
  const sample = visits === undefined
  const whoOf = (kind?: string) => (sample ? "Ryan" : ((kind ? visits.find((v) => v.kind === kind) : visits[0])?.who ?? null))
  const links = (
    <div data-slot="done-links" className="mt-8 flex flex-col items-start">
      <p data-slot="done-account" className="type-body text-muted-foreground">
        {"Pick another day, see receipts and pay in "}
        <Link href="/account" onClick={onOpenAccount ? (e) => (e.preventDefault(), onOpenAccount()) : undefined} className={LINK}>
          your Trailhead account
        </Link>
        .
      </p>
    </div>
  )
  const cardLine = card && (
    <div data-slot="done-card" className="mt-4">
      <p className="type-meta text-muted-foreground">Card</p>
      <p className="type-body text-foreground">{card}</p>
    </div>
  )
  const photoLine = photos > 0 && <p data-slot="done-photos" className="mt-4 type-body text-foreground">{`You added ${photoCount(photos)}.`}</p>
  if (pass && !quote && !callback) {
    // A pass whose visits all wait on a preference has no day to text: only the confirmation email goes (the owner, Dec 26 2026, was told a text was coming and none exists), so the line says the email alone.
    const sent = pass.exact.length === 0 ? `We're emailing your confirmation to ${email}.` : channel === "text" ? `We're texting your confirmation to ${phoneWords(phone)}.` : channel === "email" ? `We're emailing your confirmation to ${email}.` : `We're texting your confirmation to ${phoneWords(phone)} and emailing it to ${email}.`
    return (
      <div>
        <h1 className="mb-5 type-title text-navy">{`Your ${pass.name} is reserved.`}</h1>
        <BookedCard service={pass.name} detail={pass.detail} where={where} status="Reserved" />
        <PassVisitsList lines={pass.lines} where={where} who={whoOf(pass.exact[0]?.kind)} />
        {photoLine}
        {cardLine}
        <Trail
          lines={[
            { key: "now", lead: "Now", text: sent },
            ...pass.exact.map((v) => ({ key: v.name, lead: longDay(dayBefore(v.day)), text: `A reminder by ${channelWords(channel)}: ${coming(whoOf(v.kind), v.start ? clock12(v.start) : null, v.name.toLowerCase())}` })),
            { key: "after", lead: "After each visit", text: cardCharged(channel) },
          ]}
        />
        {/* one visit on a day has its calendar row; with two there would be two rows nobody could tell apart, so the live form leaves them to the confirmation email */}
        {pass.exact.length === 1 && <Calendar facts={sample ? undefined : visits.find((v) => v.kind === pass.exact[0]!.kind)} sample={sample} />}
        {links}
      </div>
    )
  }
  if (quote || callback || !pick?.day || !pick.start) {
    const dest = channel === "email" ? email : channel === "text" ? phoneWords(phone) : `${phoneWords(phone)} and ${email}`
    return (
      <div>
        <h1 className="type-title text-navy">{QUOTE_DONE}</h1>
        <p className="mt-3 type-body text-foreground">{`${service} at ${where}.`}</p>
        {photoLine}
        <p data-slot="done-contact" className="mt-4 type-body text-foreground">
          {quote ? `We'll use ${dest} to get back to you about your quote.` : DAYS_FULL}
        </p>
        {quote && (
          <p data-slot="done-help" className="mt-4 type-body text-muted-foreground">
            {`Questions? Call ${company.contactName} at `}
            <a href={company.phoneTel} className={LINK}>
              {company.phoneDisplay}
            </a>
            .
          </p>
        )}
      </div>
    )
  }
  const now = channel === "text" ? `We're texting your confirmation to ${phoneWords(phone)}.` : channel === "email" ? `We're emailing your confirmation to ${email}.` : `We're texting your confirmation to ${phoneWords(phone)} and emailing it to ${email}.`
  return (
    <div>
      <h1 className="mb-5 type-title text-navy">{`Your ${service.toLowerCase()} is booked.`}</h1>
      <BookedCard service={service} day={longDay(pick.day)} time={clock12(pick.start)} where={where} who={whoOf()} />
      {photoLine}
      {cardLine}
      <Trail
        lines={[
          { key: "now", lead: "Now", text: now },
          { key: "before", lead: longDay(dayBefore(pick.day)), text: `A reminder by ${channelWords(channel)}: ${coming(whoOf(), clock12(pick.start))}` },
          // A saved card is charged after the visit, as the card step said; with no card the customer pays as they like.
          { key: "after", lead: "After the visit", text: card && card !== CARD_NONE ? cardCharged(channel) : `${PAY_AT_VISIT} ${receiptLine(channel)}` },
        ]}
      />
      <Calendar facts={sample ? undefined : visits[0]} sample={sample} />
      {links}
    </div>
  )
}
