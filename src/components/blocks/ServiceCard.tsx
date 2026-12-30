"use client"

import { useEffect, useId, useRef, useState, type CSSProperties } from "react"
import { Clock, Tag } from "lucide-react"
import type { ServiceEntry } from "@/lib/booking/services"
import { cn } from "@/lib/utils"
import { PriceLines } from "./PriceLines"
import { ServiceIcon, iconFor } from "@/components/ui/ServiceIcon"
import { Tick } from "./Tick"
import { useKeyboardFocus } from "./keyboard-focus"
import { optionClass, optionDetailClass, optionFocusKeyboard } from "./option-styles"
import { metaLine, panelOf } from "./service-card-model"

// One service card of the booking form's Service step (Hannah, Nov 25 2026: "redesign it, do better"; the research, the decision and the pictures are in docs/review/2026-11-26-service-card-redesign).
// THE WHOLE CARD IS THE CHOICE: its header is one toggle button (aria-pressed). One press chooses the service; a second press removes the choice; choosing another card replaces it.
// THERE IS NO MARK ON IT, chosen or not: no check, no ring, no dot, no badge, no chevron. What says "press me" is the card itself: it sits a little above the page on a soft shadow, lifts and
// darkens its edge under a pointer, gives and settles onto the page under a press, and its icon draws on first view. What says "chosen" is the card's own body: the header fills navy with white
// words (the one selected state of every option on the customer's screens, optionClass), the card rises on a deeper shadow and opens by itself to show what is included, the length and the price
// rule, read from the catalogue. Filled against unfilled and open against closed are differences of lightness and shape, not of hue, so the choice reads without colour too. Every card is white
// until chosen, the Season Pass too (an orange tile and a thin orange rule along its top set it apart). The orange focus ring is for the KEYBOARD only (useKeyboardFocus): a tap, a click or the
// step's own focus on load never draws a second edge round the card. The motion is in app/base.css (`.svc-*`), each piece once, in answer to a press, and off under prefers-reduced-motion.

export interface ServiceCardProps {
  entry: ServiceEntry
  /** its place in the list: staggers the icon's first drawing */
  index?: number
  selected: boolean
  /** chooses the service, or removes the choice when it is the chosen one */
  onToggle: () => void
}

const line = (i: number) => ({ "data-line": true, style: { "--i": i } as CSSProperties })

export function ServiceCard({ entry, index = 0, selected, onToggle }: ServiceCardProps) {
  const id = useId()
  const ref = useRef<HTMLLIElement>(null)
  // The icon draws once on first appearance and, with a small spring, once more on each press.
  const [play, setPlay] = useState(0)
  const kbd = useKeyboardFocus()
  const pass = entry.kind === "pass"
  const meta = metaLine(entry)
  const { lead, benefits, items, facts } = panelOf(entry)

  // The chosen card opens; once it HAS opened (the panel's own transition has ended, so the card is its full height) it comes into view, clear of the Continue bar.
  // A timer alone measures a half-open card on a slow phone. Nothing moves on the first render.
  const panel = useRef<HTMLDivElement>(null)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) return void (first.current = false)
    if (!selected) return
    const el = panel.current
    const reduce = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
    let shown = false
    const show = () => {
      if (shown) return
      shown = true
      ref.current?.scrollIntoView?.({ block: "nearest", behavior: reduce ? "auto" : "smooth" })
    }
    const opened = (e: TransitionEvent) => {
      if (e.target === el && e.propertyName === "grid-template-rows") show()
    }
    el?.addEventListener("transitionend", opened)
    // With no motion there is no transition to wait for. Otherwise this is the net under a transition that never started; one still running is left to report its own end.
    const t = setTimeout(() => !el?.getAnimations?.().length && show(), reduce ? 0 : 400)
    return () => {
      el?.removeEventListener("transitionend", opened)
      clearTimeout(t)
    }
  }, [selected])

  return (
    <li
      ref={ref}
      data-slot="service-entry"
      data-kind={entry.kind}
      data-selected={selected || undefined}
      data-kbd={kbd.shown || undefined}
      className={cn(
        "svc-card relative scroll-mt-4 scroll-mb-28 overflow-hidden rounded-lg border bg-background sm:scroll-mb-6",
        optionFocusKeyboard,
        selected ? "border-navy shadow-lg shadow-navy/15" : "border-border shadow-sm hover:border-navy/40 hover:shadow-md",
      )}
    >
      {pass && <span aria-hidden data-slot="service-rule" className={cn("svc-rule pointer-events-none absolute inset-x-0 top-0 z-10 h-0.5 bg-primary", selected && "opacity-0")} />}
      <button
        type="button"
        aria-pressed={selected}
        aria-controls={`${id}-panel`}
        onClick={() => {
          setPlay((n) => n + 1)
          onToggle()
        }}
        data-slot="service-head"
        data-autofocus={selected || undefined}
        {...kbd.handlers}
        className={cn(optionClass({ selected, settle: false }), "flex min-h-[5.5rem] w-full items-center gap-4 rounded-none border-0 p-4 text-left focus-visible:ring-0 focus-visible:ring-offset-0")}
      >
        <span data-slot="service-tile" className={cn("svc-fade flex size-14 shrink-0 items-center justify-center rounded-lg", selected ? "bg-background" : pass ? "bg-primary/10" : "bg-stone")}>
          <span key={play} className={cn("flex", play > 0 && "svc-spring")}>
            <ServiceIcon name={iconFor(entry.key)} delay={play === 0 ? index * 40 : 0} />
          </span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block type-option text-balance">{entry.name}</span>
          {meta && <span className={cn("svc-fade mt-1 block type-meta whitespace-nowrap tabular-nums", optionDetailClass(selected))}>{meta}</span>}
        </span>
      </button>
      <div ref={panel} id={`${id}-panel`} role="region" aria-label={entry.name} aria-hidden={!selected} inert={!selected} data-slot="service-panel" data-open={selected || undefined} className="svc-panel">
        <div>
          <div className="space-y-4 p-4">
            {lead && (
              <p {...line(0)} className="type-ui-body leading-relaxed text-foreground">
                {lead}
              </p>
            )}
            {benefits && (
              <div {...line(0)} className="space-y-2">
                {benefits.map((b) => (
                  <p key={b} className="type-ui-body leading-relaxed text-foreground">
                    {b}
                  </p>
                ))}
              </div>
            )}
            {items.length > 0 &&
              (pass ? (
                // the pass's two visits are money: the one line-item block every customer screen lists money through
                <div data-slot="service-included" {...line(1)}>
                  <PriceLines className="border-b-0 [&>div:last-child]:pb-0" lines={items.map((item) => ({ name: item.text, value: item.price ?? "" }))} />
                </div>
              ) : (
                <ul data-slot="service-included" className="space-y-2">
                  {items.map((item, i) => (
                    <li key={item.text} {...line(i + 1)} className="flex items-start gap-2 type-ui-body leading-snug text-foreground">
                      <Tick className="mt-1" />
                      <span className="flex-1">{item.text}</span>
                    </li>
                  ))}
                </ul>
              ))}
            {(facts.length || facts.rule) && (
              <ul data-slot="service-facts" {...line(items.length + 1)} className="space-y-2 type-ui-small text-navy">
                {facts.length && (
                  <li className="flex items-center gap-2">
                    <Clock aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                    {facts.length}
                  </li>
                )}
                {facts.rule && (
                  <li className="flex items-center gap-2 font-semibold tabular-nums">
                    <Tag aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                    {facts.rule}
                  </li>
                )}
              </ul>
            )}
          </div>
        </div>
      </div>
    </li>
  )
}
