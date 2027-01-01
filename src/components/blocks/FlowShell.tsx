import type { ReactNode } from "react"
import Image from "next/image"
import { X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { TrailProgress } from "./TrailProgress"

// The shell of a one-question-per-screen flow (docs/plans/2026-11-19-booking-form-design.md, "Navigation and close"). A header with the logo, which links back to the site, and a Close at the top
// right that leaves the form (a link to the site, or a button when the flow wants to ask first). Under it one white card in a 768px column: a real progress bar labelled "Step 3 of 7", the
// question in the display face as the page's one h1 (it takes focus when the step changes), the body, and at the card's foot Back
// and Continue as a pair, which stays at the bottom of the screen on every width. On a phone the card runs edge to edge and the pair is fixed to the bottom of the screen, 48px tall. Continue is never off for a missing answer (Hannah, Nov 25 2026); it is disabled only while busy. An optional line (`legal`) sits above the pair.
// The last screen has no Back and no Continue. Plain surface, no photo. Pure props; the flow owns the answers.

export interface FlowShellProps {
  /** the question in the display face, the page's one h1 (on the last screen a small label, see `done`) */
  question: string
  step: number
  total: number
  children: ReactNode
  onBack?: () => void
  onNext?: () => void
  nextLabel?: string
  /** one quiet line directly above the button bar, such as the terms an action agrees to */
  legal?: ReactNode
  busy?: boolean
  /** no Continue on this step: its own control moves the flow on (Stripe's card form saves the card and goes on), so the bar keeps only Back */
  hideNext?: boolean
  /** the last screen: no button pair, no progress bar, the question as a small label (a paragraph, not a heading: the body brings the page's h1) */
  done?: boolean
  /** kept for the Season Pass days story; the column is one width for every step now */
  wide?: boolean
  /** how the steps are drawn: the plain bar, or the trail (TrailProgress, what the booking form passes) */
  progress?: "bar" | "trail"
  /** where the logo and Close go; the site by default */
  homeHref?: string
  /** asks before leaving: Close is a button that calls this instead of a link */
  onClose?: () => void
  className?: string
}

const COLUMN = "mx-auto w-full max-w-(--page-form-wide)"
// The last screen stays 640: the booked card is a 640 picture, and a wider column would leave a hole beside it.
const DONE_COLUMN = "max-w-(--page-form)"

export function FlowShell({ question, step, total, children, onBack, onNext, nextLabel = "Continue", legal, busy, hideNext = false, done, progress = "bar", homeHref = "/", onClose, className }: FlowShellProps) {
  const closeClass = "inline-flex min-h-(--control-touch) min-w-11 cursor-pointer items-center justify-center gap-2 rounded-lg px-3 type-ui-body font-medium text-navy hover:bg-card focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
  const close = (
    <>
      <X aria-hidden className="size-5" />
      <span className="max-sm:sr-only">Close</span>
    </>
  )
  return (
    <div data-slot="flow-shell" data-step={step} className={cn("min-h-svh bg-stone text-foreground sm:flex sm:flex-col", className)}>
      <header className={cn(COLUMN, done && DONE_COLUMN, "flex items-center justify-between px-4 py-3 sm:px-0 sm:py-1")}>
        <a href={homeHref} aria-label="Trailhead Lawn & Irrigation, back to the website" className="inline-flex min-h-(--control-touch) items-center">
          <Image src="/images/logo-badge.png" alt="" width={102} height={72} priority className={"h-20 w-auto sm:h-14"} />
        </a>
        {onClose ? (
          <button type="button" onClick={onClose} aria-label="Close the booking form" className={closeClass}>
            {close}
          </button>
        ) : (
          <a href={homeHref} aria-label="Close the booking form" className={closeClass}>
            {close}
          </a>
        )}
      </header>
      {/* From sm a short step's card sits in the middle of the screen (the bottom padding is the header's height, so it is the screen's middle, not the middle of what is left under the header); a tall step fills from the top as before. */}
      <div className={cn(COLUMN, done && DONE_COLUMN, "pb-8 sm:flex sm:flex-1 sm:flex-col sm:justify-center sm:pb-16")}>
        <section data-slot="flow-surface" aria-labelledby="flow-heading" className="flex flex-col bg-background p-4 max-sm:min-h-[calc(100svh-8.5rem)] max-sm:border-y max-sm:border-border sm:rounded-lg sm:border sm:border-border sm:p-8 sm:shadow-sm">
          {!done && (
            <div data-slot="flow-progress" className="mb-6">
              {progress === "trail" ? (
                // the trail shows where you are, so the words are not drawn (Hannah, Dec 31 2026); they stay in the page for a screen reader, as they were beside the plain bar
                <>
                  <p data-slot="flow-step" className="sr-only">{`Step ${step} of ${total}`}</p>
                  <TrailProgress step={step} total={total} />
                </>
              ) : (
                <>
                  <p data-slot="flow-step" className="type-ui-small font-semibold text-primary-deep tabular-nums">
                    {`Step ${step} of ${total}`}
                  </p>
                  <div role="progressbar" aria-label="Booking progress" aria-valuemin={1} aria-valuemax={total} aria-valuenow={step} aria-valuetext={`Step ${step} of ${total}`} className="mt-2 h-1.5 overflow-hidden rounded-full bg-border">
                    <div className="h-full rounded-full bg-primary transition-[width] duration-300 ease-out motion-reduce:transition-none" style={{ width: `${(step / total) * 100}%` }} />
                  </div>
                </>
              )}
            </div>
          )}
          {done ? (
            // The last screen's own title ("Your repair is booked.") is the page's h1, in the body; this small label is a plain line that still takes the focus when the screen arrives.
            <p id="flow-heading" data-slot="flow-label" tabIndex={-1} className="type-caption text-primary-dark outline-none">
              {question}
            </p>
          ) : (
            <h1 id="flow-heading" tabIndex={-1} className="type-title text-navy outline-none">
              {question}
            </h1>
          )}
          <div className={cn("flex-1", done ? "mt-4" : "mt-8 pb-8 sm:mt-5 sm:pb-5 [&_:focus]:scroll-mb-28")}>{children}</div>
          {!done && (
            <div
              data-slot="flow-actions"
              className={cn(
                "flex flex-wrap items-center gap-3 max-sm:sticky max-sm:bottom-0 max-sm:z-10 max-sm:-mx-4 max-sm:-mb-4 max-sm:border-t max-sm:border-border max-sm:bg-background max-sm:px-4 max-sm:pt-3 max-sm:pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:justify-between sm:border-t sm:border-border sm:pt-6",
                !legal && "max-sm:flex-nowrap",
                "sm:sticky sm:bottom-0 sm:z-10 sm:-mx-8 sm:-mb-8 sm:rounded-b-lg sm:bg-background sm:px-8 sm:pb-4"
              )}
            >
              {legal}
              {step > 1 && (
                <Button type="button" variant="outline" size="lg" onClick={onBack} className="min-w-24">
                  Back
                </Button>
              )}
              {!hideNext && (
                <Button type="button" size="lg" disabled={busy} aria-busy={busy || undefined} onClick={onNext} className={cn("max-sm:flex-1 sm:min-w-44", step <= 1 && "sm:ml-auto")}>
                  {busy ? "One moment" : nextLabel}
                </Button>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
