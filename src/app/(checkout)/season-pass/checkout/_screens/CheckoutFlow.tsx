"use client"

import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent } from "react"
import Image from "next/image"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import type { Pass } from "@/lib/admin/types"
import type { SeasonPassVisit } from "@/lib/season-pass"
import { STEPS, STEP_COUNT, canContinue, toPass, type CheckoutFields, type CheckoutState } from "./checkout-state"
import type { PlaceProvider } from "@/lib/places"
import { AddressStep } from "./checkout-address"
import { TermsLine } from "./checkout-consent"
import { DoneStep } from "./checkout-done"
import { ContactStep, ZonesStep, useReveal } from "./checkout-steps"
import { useCheckoutState } from "./use-checkout-state"
import { renewalAnswers } from "./checkout-renewal"
import { useCheckoutServer } from "./use-checkout-server"
import { useCheckoutStorage } from "./use-checkout-storage"
import { CardStep } from "./checkout-card"
import type { BeginCheckout, FinishCheckout, HoldDays, OfferQuery, RenewCheckout, RenewalPrefill } from "./checkout-submit"
import { savePassImage } from "@/lib/pass-card-image"
import { InspectionStep } from "./checkout-inspection"
import { visitsOnSale } from "@/lib/season-pass"
import { DaysStep } from "./checkout-days-step"
import { exactKindsOf, type DayKind, type Offers } from "./checkout-days"
import { useCheckoutHolds } from "./use-checkout-holds"
import { useCheckoutOffers } from "./use-checkout-offers"
import { ownsKeys } from "./checkout-keys"

// The Season Pass checkout as seven full-screen questions, one input each , the way Typeform paces a form: a thin orange line across the top for progress,
// the question in the display face, the trail photo faint behind the cream
// canvas, Enter to continue and the arrow keys to move. Only the current step
// is rendered, so there is no page to scroll between questions. State is the
// reducer in checkout-state.ts. Wired (a Stripe key plus onBegin and onFinish,
// which the page passes from the server actions) the contact step makes the
// pending pass and the card form's session, the card step mounts Stripe's
// embedded form, and Stripe's completion activates
// the pass; unwired (stories, the prototype) the card step is a placeholder and
// nothing fetches. Either way the terms box ends the contact step and gates Continue.
// Client component.

export interface CheckoutFlowProps {
  season: number
  /** carried in from the Season Pass calculator */
  initialZones?: number
  /** open on this step; stories use it with `prefill` */
  initialStep?: number
  prefill?: Omit<Partial<CheckoutState>, "step">
  /** finds addresses as the customer types; the fixture until Google Places is wired */
  places?: PlaceProvider
  /** YYYY-MM-DD in Mountain time; which visits are still on sale this season. Defaults to the day the page opens. */
  today?: string
  /** the pass's visits priced from the service rows (`loadPassVisits`); the defaults when left out */
  passVisits?: readonly SeasonPassVisit[]
  /** finds the days to offer for each visit; the fixture days until the server is wired */
  onOffer?: (query: OfferQuery) => Promise<Offers>
  /** a renewal: the checkout opens filled in from the last pass (address, zones, add-on, contact) */
  renewal?: RenewalPrefill
  /** reserves the next season on the card on file; without it the prototype just moves to Done */
  onRenew?: RenewCheckout
  /** called once, when the card step is passed; Done is terminal, so the card step is never passed twice */
  onComplete?: (pass: Pass) => void
  /** saves the pass card as an image; defaults to rendering the card on screen to a PNG download */
  onSaveImage?: (pass: Pass) => void
  onDone?: () => void
  /** the publishable key of Stripe's embedded card form; with the two actions below it wires the flow, without them the card step is the placeholder */
  stripeKey?: string
  /** holds the times tapped on the days step while the customer finishes (best effort); without it nothing is held */
  onHold?: HoldDays
  /** called when the contact step passes: makes the pending pass and the card form's session */
  onBegin?: BeginCheckout
  /** called when Stripe says the card is saved: activates the pass */
  onFinish?: FinishCheckout
}

const BACKDROP = "/images/trail-mountain-meadow.jpg"
const LOGO = "/images/logo-badge.png"
const COLUMN = "mx-auto w-full max-w-2xl container-padding-x"
/** The reserved moment gets the long rise; a step change gets a short one; the first question opens still. */
const REVEAL_MS = { step: 300, done: 600 }

function StepBody({ duration, enabled, children }: { duration: number; enabled: boolean; children: React.ReactNode }) {
  const ref = useReveal<HTMLDivElement>(duration, enabled)
  return <div ref={ref}>{children}</div>
}

export function CheckoutFlow({ season, initialZones, initialStep, prefill, places, today, passVisits, onOffer, renewal, onRenew, onComplete, onSaveImage, onDone, stripeKey, onBegin, onFinish, onHold }: CheckoutFlowProps) {
  const [state, dispatch] = useCheckoutState({ ...(initialZones ? { zones: initialZones } : {}), ...(today ? { today } : {}), ...(passVisits ? { passVisits } : {}), ...(renewal ? renewalAnswers(renewal) : {}), ...prefill, ...(initialStep ? { step: initialStep } : {}) })
  // The step on which Continue (or Enter) was pressed too early, so it shows every field's problem; `n` counts the presses so each one moves focus again.
  const [attempt, setAttempt] = useState<{ step: number; n: number } | null>(null)
  const section = useRef<HTMLElement>(null)
  const questionId = useId()
  // Set on the first move, so opening the page does not animate; Done always rises.
  const [moved, setMoved] = useState(false)
  const { step } = state
  const current = STEPS[step - 1]
  const done = current.key === "done"
  const valid = canContinue(state)
  // A renewal has no contact or card step: five steps, and Done is the fifth.
  const total = state.skipCard ? STEP_COUNT - 2 : STEP_COUNT
  const shown = state.skipCard && done ? total : step
  const attempted = attempt?.step === step
  const wired = Boolean(stripeKey && onBegin && onFinish)
  const markMoved = useCallback(() => setMoved(true), [])
  const { busy, begin, finishCard, retry, reserve } = useCheckoutServer({ state, dispatch, onBegin, onFinish, onComplete, onRenew, renewal, season, moved: markMoved })
  useCheckoutStorage(state, dispatch, wired && !renewal)

  const onDays = current.key === "days"
  const offersLoading = state.offers === null
  useCheckoutOffers(state, dispatch, onDays, season, onOffer)
  useCheckoutHolds(state, onDays || current.key === "contact", season, onHold)

  const set = <K extends keyof CheckoutFields>(field: K, value: CheckoutFields[K]) => dispatch({ type: "set", field, value })
  const next = async () => {
    // On the wired card step only Stripe's own form saves the card; Enter and the arrows must not skip it.
    if (busy || (wired && current.key === "card")) return
    if (!valid) {
      setAttempt((prev) => ({ step, n: (prev?.n ?? 0) + 1 }))
      return
    }
    if (wired && current.key === "contact") {
      await begin()
      return
    }
    // A renewal has its card: the last question reserves the season, with no contact or card step after it.
    if (state.skipCard && current.key === "days") {
      await reserve()
      return
    }
    if (current.key === "card") onComplete?.(toPass({ ...state, cardSaved: true }, season))
    dispatch({ type: "next" })
    setMoved(true)
  }
  const back = () => {
    dispatch({ type: "back" })
    setMoved(true)
  }

  // Each step opens with its input focused, or the section itself where there is none to type in.
  useEffect(() => {
    const el = section.current
    const target = el?.querySelector<HTMLElement>("[data-autofocus]") ?? el
    target?.focus({ preventScroll: true })
    // On the days step the radios arrive after the offers do, so the first one takes focus then.
  }, [step, offersLoading])

  // A press that could not pass puts focus on the first field with a problem, once its message is on screen.
  useEffect(() => {
    if (!attempt) return
    section.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid="true"]')?.focus()
  }, [attempt])

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const target = event.target as HTMLElement
    if (done || event.nativeEvent.isComposing || ownsKeys(target) || event.altKey || event.metaKey || event.ctrlKey) return
    const nav = target.closest("[data-nav]")
    // the arrows (and Page Up and Down) of a day calendar move its focus: they never skip a step
    const typing = target.tagName === "INPUT" || Boolean(target.closest('[data-slot="day-calendar"]'))
    if (event.key === "Enter") {
      // A button answers Enter itself; a pressed pill or timing choice already holds its answer, so Enter moves on.
      if (nav || (target.tagName === "BUTTON" && target.getAttribute("aria-pressed") !== "true")) return
      event.preventDefault()
      next()
    } else if (event.key === "ArrowDown" && !typing) {
      event.preventDefault()
      if (valid) next()
    } else if (event.key === "ArrowUp" && !typing) {
      event.preventDefault()
      if (step > 1) back()
    }
  }

  let body: React.ReactNode
  switch (current.key) {
    case "address":
      body = (
        <AddressStep
          state={state}
          attempted={attempted}
          places={places}
          onType={(text) => dispatch({ type: "typeAddress", text })}
          onPick={(place) => dispatch({ type: "pickPlace", place })}
          set={set}
        />
      )
      break
    case "zones":
      body = <ZonesStep state={state} set={set} />
      break
    case "inspection":
      body = <InspectionStep state={state} set={set} />
      break
    case "days":
      body = <DaysStep state={state} offers={state.offers} set={set} renewal={state.skipCard ? renewal : undefined} attempted={attempted} />
      break
    case "contact":
      body = <ContactStep state={state} set={set} attempted={attempted} />
      break
    case "card":
      body = <CardStep state={state} set={set} stripeKey={wired ? stripeKey : undefined} clientSecret={state.clientSecret} onCardComplete={finishCard} />
      break
    default: {
      const pass = state.pass ?? toPass(state, season)
      body = <DoneStep pass={pass} email={state.email} phone={state.phone} chosen={state.days} preferred={visitsOnSale(state.inspection, state.today).map((v) => v.key as DayKind).filter((k) => !exactKindsOf(state.inspection, state.today).includes(k))} onSaveImage={() => (onSaveImage ?? savePassImage)(pass)} onDone={onDone} />
    }
  }

  return (
    <div data-slot="checkout-flow" data-step={current.key} className="relative isolate min-h-svh bg-cream text-foreground">
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <Image src={BACKDROP} alt="" fill sizes="100vw" quality={40} className="object-cover opacity-[0.07]" />
      </div>

      <div
        role="progressbar"
        aria-label="Checkout progress"
        aria-valuemin={1}
        aria-valuemax={total}
        aria-valuenow={shown}
        aria-valuetext={`Step ${shown} of ${total}`}
        className="fixed inset-x-0 top-0 z-20 h-1 bg-border/60"
      >
        <div data-slot="checkout-progress" className="h-full bg-primary transition-[width] duration-300 ease-out motion-reduce:transition-none" style={{ width: `${(shown / total) * 100}%` }} />
      </div>
      <header className="fixed inset-x-0 top-1 z-10 flex items-center justify-between container-padding-x py-3">
        <Image src={LOGO} alt="Trailhead Lawn & Irrigation" width={102} height={72} priority className="h-14 w-auto sm:h-[4.5rem]" />
        {/* A small "2 of 6", not a numbered stepper (the PRD's rule); hidden from
            readers because the progress bar's valuetext already says it. A point
            for Hannah: keep it, or let the orange line stand alone. */}
        <span data-slot="checkout-counter" aria-hidden="true" className="text-xs text-muted-foreground tabular-nums">{`${shown} of ${total}`}</span>
      </header>
      {/* The one announcement per step. The section is not named, so focusing it stays quiet. */}
      <p aria-live="polite" className="sr-only">{`Step ${shown} of ${total}, ${current.question}`}</p>

      <section key={step} ref={section} tabIndex={-1} onKeyDown={onKeyDown} className="flex min-h-svh flex-col outline-none">
        <div className={cn(COLUMN, "flex flex-1 flex-col justify-center pt-20 pb-8", current.key === "days" && "lg:max-w-3xl")}>
          <StepBody duration={done ? REVEAL_MS.done : REVEAL_MS.step} enabled={done || moved}>
            <h1
              id={questionId}
              className={cn(
                done
                  ? "type-caption text-primary-dark"
                  : "type-title text-navy",
              )}
            >
              {current.question}
            </h1>
            <div className={done ? "mt-5" : "mt-8"}>{body}</div>
            {state.notice && (
              <p role="status" data-slot="checkout-notice" className="mt-6 text-base text-muted-foreground">
                {state.notice}
              </p>
            )}
            {state.failure && (
              <div role="alert" data-slot="checkout-failure" className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 text-base text-destructive">
                <p>{state.failure}</p>
                {state.retry && (
                  <Button variant="outline" size="sm" data-nav disabled={busy} onClick={retry}>
                    Try again
                  </Button>
                )}
              </div>
            )}
          </StepBody>
        </div>
        {!done && (
          // Sticky, so Continue is always on screen however tall the step is at 375px; the padding clears the phone's home indicator.
          <div data-slot="checkout-actions" className="sticky bottom-0 z-10 max-sm:border-t max-sm:border-border/60 max-sm:bg-cream/95 max-sm:backdrop-blur-sm">
            <div className={cn(COLUMN, "flex flex-wrap items-center justify-between gap-y-3 pb-8 max-sm:pt-3 max-sm:pb-[max(1rem,env(safe-area-inset-bottom))]", current.key === "days" && "lg:max-w-3xl")}>
              {/* Pressing Continue on the contact step (or Reserve on a renewal's days) agrees to the terms, said in one line above the buttons; there is no box (Nov 25 2026, kept Nov 30 2026). */}
              {(current.key === "contact" || (state.skipCard && onDays)) && <TermsLine terms="season-pass" />}
              {step > 1 ? (
                <Button variant="ghost" data-nav onClick={back}>
                  Back
                </Button>
              ) : (
                <span />
              )}
              {!(wired && current.key === "card") && (
                <Button size="lg" data-nav disabled={busy} aria-busy={busy || undefined} onClick={next}>
                  {busy ? "One moment" : state.skipCard && onDays ? `Reserve ${season}` : current.action}
                </Button>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
