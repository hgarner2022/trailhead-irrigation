// The geometry of the trail that stands in for a step bar (TrailProgress). Pure: no React, no DOM.
// The trail is one waypoint per step, climbing from the lower left to the summit at the upper right with a small
// swing from side to side, joined by S-curves whose ends are level (a cubic with both control points at the middle x),
// so the path a walker follows and the path that is drawn are the same curve. Every number is a percent of the
// trail's own box, which is why the strip can be any width.

export interface TrailPoint {
  x: number
  y: number
}

/** where the trail starts and where the summit is, in percent of the box's height (0 is the top) */
const START_Y = 80
const SUMMIT_Y = 30
/** how far a waypoint swings off the straight climb, in percent of the height */
const SWING = 12

/** one waypoint per step; the first at the left edge, the last (the summit) at the right edge */
export function trailPoints(total: number): TrailPoint[] {
  const n = Math.max(2, Math.floor(total))
  return Array.from({ length: n }, (_, i) => {
    const f = i / (n - 1)
    const ends = i === 0 || i === n - 1
    const swing = ends ? 0 : i % 2 === 1 ? -SWING : SWING
    return { x: f * 100, y: START_Y + (SUMMIT_Y - START_Y) * f + swing }
  })
}

/** the whole trail as an SVG path in a 0 to 100 box */
export function trailPath(points: TrailPoint[]): string {
  return points
    .map((p, i) => {
      if (i === 0) return `M${p.x},${p.y}`
      const mid = (points[i - 1].x + p.x) / 2
      return `C${mid},${points[i - 1].y} ${mid},${p.y} ${p.x},${p.y}`
    })
    .join(" ")
}

const bez = (a: number, b: number, c: number, d: number, t: number) => {
  const u = 1 - t
  return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d
}

/** the point on the trail at a position counted in steps: 1 is the first waypoint, 2.5 is halfway along the second stretch */
export function trailAt(points: TrailPoint[], position: number): TrailPoint {
  const p = Math.min(points.length, Math.max(1, position)) - 1
  const i = Math.min(points.length - 2, Math.floor(p))
  const t = p - i
  const a = points[i]
  const b = points[i + 1]
  const mid = (a.x + b.x) / 2
  return { x: bez(a.x, mid, mid, b.x, t), y: bez(a.y, a.y, b.y, b.y, t) }
}

/** how many small hops the dog takes between one waypoint and the next */
const HOPS = 3

/** how high the dog is off the trail at a position, 0 (on it, as at every whole step) to 1 (the top of a hop) */
export function trailHop(position: number): number {
  return Math.abs(Math.sin(position * Math.PI * HOPS))
}

/** how far the dog's legs swing at a position, -1 to 1, level (0) at every whole step: two strides to a hop */
export function trailStride(position: number): number {
  return Math.sin(position * Math.PI * HOPS * 2)
}

/** the sun's rays as line ends around a centre, fanned over the top like the badge's: [x1, y1, x2, y2] each */
export function sunRays(cx: number, cy: number, from: number, to: number): [number, number, number, number][] {
  return [30, 60, 90, 120, 150].map((deg) => {
    const a = (deg * Math.PI) / 180
    const r = (n: number) => Math.round(n * 10) / 10
    return [r(cx + Math.cos(a) * from), r(cy - Math.sin(a) * from), r(cx + Math.cos(a) * to), r(cy - Math.sin(a) * to)]
  })
}

/** how far along the whole trail a position is, 0 at the first step and 1 at the summit */
export function trailShare(total: number, position: number): number {
  const n = Math.max(2, Math.floor(total))
  return Math.min(1, Math.max(0, (position - 1) / (n - 1)))
}

/** how far up the sun is, 0 hidden behind the peak and 1 up: it stays down until the last two steps, so it is never a
 * speck at the foot of the peak (Hannah, Jan 1 2027), and eases out, so on the step before the last it is clearly a rising sun */
export function sunRise(total: number, position: number): number {
  const n = Math.max(2, Math.floor(total))
  const t = Math.min(1, Math.max(0, (position - (n - 2)) / 2))
  return 1 - (1 - t) * (1 - t)
}

/** a CSS `cubic-bezier(a, b, c, d)` as a function of time, so the walk eases on the theme's own easing token; anything else reads as linear */
export function easingOf(css: string): (time: number) => number {
  const m = /cubic-bezier\(([^)]+)\)/.exec(css)
  const v = m ? m[1].split(",").map((s) => Number(s.trim())) : []
  if (v.length !== 4 || v.some((x) => !Number.isFinite(x))) return (time) => time
  const [x1, y1, x2, y2] = v
  return (time) => {
    if (time <= 0) return 0
    if (time >= 1) return 1
    let lo = 0
    let hi = 1
    for (let k = 0; k < 24; k++) {
      const t = (lo + hi) / 2
      if (bez(0, x1, x2, 1, t) < time) lo = t
      else hi = t
    }
    return bez(0, y1, y2, 1, (lo + hi) / 2)
  }
}

/** "900ms" or "0.9s" in milliseconds; 0 when it cannot be read */
export function msOf(css: string): number {
  const m = /^\s*([\d.]+)(ms|s)\s*$/.exec(css)
  if (!m) return 0
  return Number(m[1]) * (m[2] === "s" ? 1000 : 1)
}
