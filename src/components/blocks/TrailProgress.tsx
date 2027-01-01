"use client"

import { useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"
import { easingOf, msOf, sunRays, sunRise, trailAt, trailHop, trailPath, trailPoints, trailStride } from "./trail-progress-model"

// A step bar drawn as a trail (Hannah, Dec 31 2026: "like you're going through a trail"). One waypoint per step climbs
// from the lower left to a summit at the right; the stretch already walked is orange, a small dog trots the curve to the
// present step when the step changes, and the badge's sun stays behind the peak until the last two steps and then rises, so it is
// up when the last step is reached. It is still a real progress bar to a screen reader ("Step 2 of 7") and nothing
// in it is a control. Plays once per step, never loops; under prefers-reduced-motion the dog is simply at its step.
// The time and easing are tokens (--motion-trail, --motion-ease), read when a walk starts.
// Small moments around the walk (the rules and their reasons are in base.css, "The trail step bar"): the dog takes little
// hops as it goes, each waypoint pops as it is passed, the dog wags its tail where it stops, and at the summit the sun
// swells, its five rays come out and the dog jumps (Hannah chose the dog over a round marker, Dec 31 2026).

/** the sun's five rays, in the summit scene's own 80 by 60 box: the sun, when up, is centred at 48, 28, to the right of the summit so whatever stands there is clear of it */
const RAYS = sunRays(48, 28, 15, 20)

export interface TrailProgressProps {
  step: number
  total: number
  /** the accessible name of the bar */
  label?: string
  className?: string
}

/** the position along the trail, in steps, eased from where it was to `step` */
function useWalk(step: number, host: React.RefObject<HTMLElement | null>) {
  const [position, setPosition] = useState(step)
  const [back, setBack] = useState(false)
  const at = useRef(step)
  useEffect(() => {
    const from = at.current
    const el = host.current
    const still = typeof window === "undefined" || !el || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    const style = still ? null : getComputedStyle(el)
    const ms = style ? msOf(style.getPropertyValue("--motion-trail")) : 0
    if (from === step || !style || ms <= 0) {
      at.current = step
      setPosition(step)
      return
    }
    const ease = easingOf(style.getPropertyValue("--motion-ease"))
    setBack(step < from)
    let frame = 0
    let start = 0
    const tick = (now: number) => {
      start ||= now
      const t = Math.min(1, (now - start) / ms)
      at.current = from + (step - from) * ease(t)
      setPosition(at.current)
      if (t < 1) frame = requestAnimationFrame(tick)
      else setBack(false)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [step, host])
  return { position, back }
}

export function TrailProgress({ step, total, label = "Booking progress", className }: TrailProgressProps) {
  const host = useRef<HTMLDivElement>(null)
  const { position, back } = useWalk(step, host)
  const points = trailPoints(total)
  const d = trailPath(points)
  const here = trailAt(points, position)
  const rise = sunRise(total, position)
  const summit = points[points.length - 1]
  const arrived = Math.abs(position - step) < 0.001
  const atSummit = arrived && step >= points.length
  return (
    <div
      ref={host}
      data-slot="trail-progress"
      role="progressbar"
      aria-label={label}
      aria-valuemin={1}
      aria-valuemax={total}
      aria-valuenow={step}
      aria-valuetext={`Step ${step} of ${total}`}
      className={cn("relative h-14 pr-8 pl-4", className)}
    >
      <div className="relative h-full">
        {/* the summit scene, hung so the peak's tip is the last waypoint: the sun comes up from behind the ridge over the last two steps, and the box cuts it off at the foot of the peak */}
        <div aria-hidden data-slot="trail-summit" className="absolute h-15 w-20 overflow-hidden" style={{ left: "calc(100% - var(--spacing) * 8)", top: `calc(${summit.y}% - var(--spacing) * 6)` }}>
          {atSummit && (
            <svg data-slot="trail-rays" viewBox="0 0 80 60" className="absolute inset-0 size-full fill-none stroke-primary-light stroke-2">
              {RAYS.map(([x1, y1, x2, y2], i) => (
                <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} pathLength={1} strokeLinecap="round" className="trail-ray" style={{ "--i": i } as React.CSSProperties} />
              ))}
            </svg>
          )}
          <span data-slot="trail-sun" data-up={atSummit || undefined} className="trail-sun absolute left-9 size-6 rounded-full bg-primary-light" style={{ top: `calc(var(--spacing) * ${13.5 - rise * 9.5})` }} />
          <svg viewBox="0 0 64 40" className="absolute bottom-0 left-0 h-10 w-16 fill-navy">
            <path d="M0,40 L14,22 L20,27 L32,4 L40,16 L46,11 L64,40 Z" />
          </svg>
        </div>
        {/* the trail, then the stretch already walked over it */}
        <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible fill-none">
          <path d={d} vectorEffect="non-scaling-stroke" strokeLinecap="round" strokeDasharray="1 7" className="stroke-muted-ink stroke-2" />
        </svg>
        <svg
          aria-hidden
          data-slot="trail-walked"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 size-full overflow-visible fill-none"
          style={{ clipPath: `inset(-50% ${100 - here.x}% -50% -5%)` }}
        >
          <path d={d} vectorEffect="non-scaling-stroke" strokeLinecap="round" className="stroke-primary stroke-2" />
        </svg>
        {points.slice(0, -1).map((p, i) => (
          <span
            key={i}
            aria-hidden
            data-slot="trail-waypoint"
            data-passed={i + 1 <= position || undefined}
            className="trail-dot absolute size-2 -translate-1/2 rounded-full border-2 border-muted-ink bg-background data-passed:border-primary data-passed:bg-primary"
            style={{ left: `${p.x}%`, top: `${p.y}%`, "--i": i } as React.CSSProperties}
          />
        ))}
        <TrailDog arrived={arrived} jump={atSummit} back={back} stride={arrived ? 0 : trailStride(position)} hop={arrived ? 0 : trailHop(position)} style={{ left: `${here.x}%`, top: arrived ? `${here.y}%` : `calc(${here.y}% - var(--spacing) * ${trailHop(position)})` }} />
      </div>
    </div>
  )
}

/** how far a leg swings at the top of a stride, and how far the ear lifts at the top of a hop, in degrees */
const SWING_DEG = 24
const EAR_DEG = 28

// The trail's dog, drawn in the brand's own colours to read at 32 by 28: an orange dog with a slate ear, saddle and
// collar. It stands with its feet on the trail and faces the way it is going. Its walk is a trot (a two-beat gait:
// the diagonal legs move together and the body bobs as they pass, which is the hop), the head stays level, and the
// ear and tail follow through: the ear lifts at the top of each hop, the tail wags where the dog stops, and at the
// summit it gives one happy jump. Sources: the trot's diagonal pairs and level head (University of Minnesota,
// "Gaits: trot"), body bob and follow-through on tail and ears (Animation Mentor, "How to animate a quadruped walk cycle").
function TrailDog({ arrived, jump, back, stride, hop, style }: { arrived: boolean; jump: boolean; back: boolean; stride: number; hop: number; style: React.CSSProperties }) {
  const a = stride * SWING_DEG
  const leg = (x: number, swing: number, far: boolean) => (
    <g transform={`rotate(${swing} ${x + 1.5} 18)`}>
      <rect x={x} y="16" width="3" height="11" rx="1.5" className={far ? "fill-primary-dark" : "fill-primary"} />
    </g>
  )
  return (
    <div aria-hidden data-slot="trail-walker" data-walker="dog" className="absolute h-7 w-8 -translate-x-1/2 -translate-y-full" style={style}>
      <svg key={jump ? "jump" : "stand"} viewBox="0 0 32 28" data-jump={jump || undefined} className={cn("trail-dog size-full overflow-visible", back && "-scale-x-100")}>
        <path className="trail-tail fill-none stroke-primary stroke-3" data-wag={arrived || undefined} strokeLinecap="round" d="M7,14.5 Q4,12 3.5,6.5" />
        {leg(9.5, -a, true)}
        {leg(20.5, a, true)}
        <rect x="5.5" y="10.5" width="19" height="10" rx="5" className="fill-primary" />
        <ellipse cx="12" cy="12.6" rx="4.4" ry="2.1" className="fill-navy" />
        {leg(7, a, false)}
        {leg(18, -a, false)}
        <path d="M19.4,11.6 L23,16.2" strokeLinecap="round" className="fill-none stroke-navy stroke-2" />
        <circle cx="24" cy="9" r="6" className="fill-primary" />
        <ellipse cx="28.4" cy="11" rx="3.4" ry="2.7" className="fill-primary-light" />
        <circle cx="30.8" cy="9.7" r="1.3" className="fill-navy" />
        <circle cx="25.6" cy="7.3" r="1.1" className="fill-navy" />
        <path d="M26.6,13.2 Q28,14.4 29.6,13.5" strokeLinecap="round" className="fill-none stroke-navy stroke-1" />
        <g transform={`rotate(${hop * EAR_DEG} 21.5 4)`}>
          <path d="M22,3.2 Q17.2,2.8 17.4,8.6 Q17.8,12.4 20.4,11.6 Q22.6,8.4 23.6,4.6 Z" className="fill-navy" />
        </g>
      </svg>
    </div>
  )
}
