import { CUSTOMER_JOURNEYS, JOURNEYS_INTRO } from "./journeys"
import type { Journey, JourneyNote, ReviewStep } from "./review-steps"

// The customer's journeys as numbered steps: the Docs page Journeys / Customer journeys, and Part 1 of Start here (`JourneyList`). Every link and note comes from journeys.ts; the links open
// in the Storybook window (`target="_top"`), not inside the docs frame. Pure: data in, a page out.

const href = (id: string) => `/?path=/story/${id}`
const AUDIT_DOC = "docs/audit/2026-11-30/customer-journeys.md"

function Note({ note }: { note: JourneyNote }) {
  const fixed = note.state === "Fixed"
  return (
    <p data-slot="journey-note" data-state={note.state} className="mt-1 text-sm">
      <span className={fixed ? "mr-2 rounded-full border border-border bg-stone px-2 py-0.5 font-semibold text-navy" : "mr-2 rounded-full bg-primary/10 px-2 py-0.5 font-semibold text-primary-deep"}>{note.state}</span>
      {note.text}
    </p>
  )
}

function Step({ step, n, rail }: { step: ReviewStep; n: number; rail: boolean }) {
  return (
    <li className="relative flex gap-4 pb-5">
      {rail && <span aria-hidden className="absolute left-4 top-9 bottom-0 w-px bg-border" />}
      <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-full bg-navy text-sm font-semibold text-white">
        {n}
      </span>
      <div className="min-w-0 pt-1">
        <a href={href(step.id)} target="_top" className="font-semibold text-primary-dark underline underline-offset-2">
          {step.label}
        </a>
        {". "}
        {step.look}
        {step.note && <Note note={step.note} />}
      </div>
    </li>
  )
}

/** One journey: its title, what the customer is doing, then its screens as a numbered vertical list. */
export function JourneyBlock({ journey, level = "h2" }: { journey: Journey; level?: "h2" | "h3" }) {
  const Heading = level
  const id = `journey-${Number.parseInt(journey.title, 10)}`
  return (
    <section aria-labelledby={id}>
      <Heading id={id} className={level === "h2" ? "font-display text-2xl font-semibold text-navy" : "font-display text-xl font-semibold text-navy"}>
        {journey.title}
      </Heading>
      <p className="mt-1 text-muted-foreground">{journey.doing}</p>
      <ol className="mt-4" aria-label={`${journey.title}, its screens in order`}>
        {journey.steps.map((step, i) => (
          <Step key={`${step.id}-${i}`} step={step} n={i + 1} rail={i < journey.steps.length - 1} />
        ))}
      </ol>
    </section>
  )
}

/** Every journey, for Start here. */
export function JourneyList() {
  return (
    <div className="space-y-6">
      {CUSTOMER_JOURNEYS.map((j) => (
        <JourneyBlock key={j.title} journey={j} level="h3" />
      ))}
    </div>
  )
}

export function CustomerJourneys() {
  const notes = CUSTOMER_JOURNEYS.flatMap((j) => j.steps).flatMap((s) => (s.note ? [s.note.state] : []))
  return (
    <div className="mx-auto max-w-3xl space-y-10 px-6 py-8 text-base leading-7 text-foreground">
      <header>
        <h1 className="font-display text-3xl font-semibold text-navy">Customer journeys</h1>
        <p className="mt-2">{JOURNEYS_INTRO}</p>
        <p className="mt-2 text-muted-foreground">
          {notes.filter((s) => s === "Fixed").length} fixed and {notes.filter((s) => s === "Open").length} open on these screens; every finding, with its severity and the top 10, is in {AUDIT_DOC}.
        </p>
      </header>
      {CUSTOMER_JOURNEYS.map((j) => (
        <JourneyBlock key={j.title} journey={j} />
      ))}
    </div>
  )
}
