import { JourneyList } from "./CustomerJourneys"
import { JOURNEYS_INTRO } from "./journeys"
import { CHANGED_SINCE_LAST_REVIEW, REVIEW_PARTS } from "./review-steps"

// The review guide's Docs page: Part 1 the customer's journeys (1 to 9), then the admin, requests and quotes, records as pages, the tech view, the messages and the admin's empty
// states, then what changed. Every link comes from review-steps.ts. The links open in the
// Storybook window (`target="_top"`), not inside the docs frame.

const href = (id: string) => `/?path=/story/${id}`
const AUDIT_PAGE = "/?path=/docs/audit-nov-30-2026--docs"
const full = (id: string) => `/iframe.html?id=${id}&viewMode=story`
const JOURNEYS_PAGE = "/?path=/docs/journeys-customer-journeys--docs"

export function ReviewGuide() {
  return (
    <div className="mx-auto max-w-3xl space-y-8 px-6 py-8 text-base leading-7 text-foreground">
      <header>
        <h1 className="font-display text-3xl font-semibold text-navy">Start here</h1>
        <p className="mt-2">Click through it. Each opens full screen.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <a href={full("customer-walkthrough-clickable--walkthrough")} target="_top" className="rounded-lg bg-primary-dark px-5 py-3 font-semibold text-white">Open the customer prototype</a>
          <a href={full("admin-walkthrough-clickable--walkthrough")} target="_top" className="rounded-lg bg-primary-dark px-5 py-3 font-semibold text-white">Open the admin prototype</a>
        </div>
        <p className="mt-4 text-muted-foreground">Below: every screen, in order, if you want to look at one.</p>
        <p className="mt-2">
          The audit of Nov 30 is its own page:{" "}
          <a href={AUDIT_PAGE} target="_top" className="font-semibold text-primary-dark underline underline-offset-2">Audit, Nov 30 2026</a>
          {". "}Your questions answered, what needs deciding, and every finding by area.
        </p>
      </header>
      <section aria-labelledby="journeys">
        <h2 id="journeys" className="font-display text-2xl font-semibold text-navy">Part 1: the customer&apos;s journeys</h2>
        <p className="mt-1 text-muted-foreground">
          {JOURNEYS_INTRO} The same journeys on one page:{" "}
          <a href={JOURNEYS_PAGE} target="_top" className="font-semibold text-primary-dark underline underline-offset-2">Customer journeys</a>.
        </p>
        <div className="mt-4">
          <JourneyList />
        </div>
      </section>
      {REVIEW_PARTS.map((part) => (
        <section key={part.title} aria-labelledby={part.title}>
          <h2 id={part.title} className="font-display text-2xl font-semibold text-navy">{part.title}</h2>
          <p className="mt-1 text-muted-foreground">{part.intro}</p>
          <ol className="mt-3 list-decimal space-y-2 pl-6">
            {part.steps.map((step, i) => (
              <li key={`${step.id}-${i}`}>
                <a href={href(step.id)} target="_top" className="font-semibold text-primary-dark underline underline-offset-2">{step.label}</a>
                {". "}
                {step.look}
              </li>
            ))}
          </ol>
        </section>
      ))}
      <section aria-labelledby="changed">
        <h2 id="changed" className="font-display text-2xl font-semibold text-navy">What changed since the last review</h2>
        <ul className="mt-3 list-disc space-y-1 pl-6">
          {CHANGED_SINCE_LAST_REVIEW.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </section>
    </div>
  )
}
