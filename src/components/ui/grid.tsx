import * as React from "react"
import { cn } from "@/lib/utils"

// The 12-column grid and the vertical stack the customer's screens are laid out on, adapted from the reference library's `ui/grid.tsx` (same names and props: `cols`, `gap`, `span`)
// in a server-safe, viewport-media-query form (no resize observer, so a server screen can use it). Spacing is the scale of docs/plans/2026-11-19-customer-side-polish-research.md:
// 4 between a label and its value (`xs`), 8 inside a group (`sm`), 12 between rows of one list (`snug`; Hannah, Dec 27 2026: 12 stays on the scale), 16 between facts and a button (`md`), 24 between cards (`lg`), 32 between sections (`xl`), 48 around a page (`2xl`). Breakpoints are `sm`, `md` and `lg`. Class names are enumerated so Tailwind sees them.

type Count = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 12
type Gap = "xs" | "sm" | "snug" | "md" | "lg" | "xl" | "2xl"
// `base` left out is a grid with no columns named below its first breakpoint (one column as wide as its content allows)
type Responsive<T> = { base?: T; sm?: T; md?: T; lg?: T }

const COLS: Record<Count, [string, string, string, string]> = {
  1: ["grid-cols-1", "sm:grid-cols-1", "md:grid-cols-1", "lg:grid-cols-1"],
  2: ["grid-cols-2", "sm:grid-cols-2", "md:grid-cols-2", "lg:grid-cols-2"],
  3: ["grid-cols-3", "sm:grid-cols-3", "md:grid-cols-3", "lg:grid-cols-3"],
  4: ["grid-cols-4", "sm:grid-cols-4", "md:grid-cols-4", "lg:grid-cols-4"],
  5: ["grid-cols-5", "sm:grid-cols-5", "md:grid-cols-5", "lg:grid-cols-5"],
  6: ["grid-cols-6", "sm:grid-cols-6", "md:grid-cols-6", "lg:grid-cols-6"],
  7: ["grid-cols-7", "sm:grid-cols-7", "md:grid-cols-7", "lg:grid-cols-7"],
  8: ["grid-cols-8", "sm:grid-cols-8", "md:grid-cols-8", "lg:grid-cols-8"],
  9: ["grid-cols-9", "sm:grid-cols-9", "md:grid-cols-9", "lg:grid-cols-9"],
  12: ["grid-cols-12", "sm:grid-cols-12", "md:grid-cols-12", "lg:grid-cols-12"],
}
const SPAN: Record<Count | "full", [string, string, string, string]> = {
  1: ["col-span-1", "sm:col-span-1", "md:col-span-1", "lg:col-span-1"],
  2: ["col-span-2", "sm:col-span-2", "md:col-span-2", "lg:col-span-2"],
  3: ["col-span-3", "sm:col-span-3", "md:col-span-3", "lg:col-span-3"],
  4: ["col-span-4", "sm:col-span-4", "md:col-span-4", "lg:col-span-4"],
  5: ["col-span-5", "sm:col-span-5", "md:col-span-5", "lg:col-span-5"],
  6: ["col-span-6", "sm:col-span-6", "md:col-span-6", "lg:col-span-6"],
  7: ["col-span-7", "sm:col-span-7", "md:col-span-7", "lg:col-span-7"],
  8: ["col-span-8", "sm:col-span-8", "md:col-span-8", "lg:col-span-8"],
  9: ["col-span-9", "sm:col-span-9", "md:col-span-9", "lg:col-span-9"],
  12: ["col-span-12", "sm:col-span-12", "md:col-span-12", "lg:col-span-12"],
  full: ["col-span-full", "sm:col-span-full", "md:col-span-full", "lg:col-span-full"],
}
// The column shapes that are not N equal columns, one name each. This map is the only place such a shape is typed: a screen or a block
// names one (`<Grid columns="label-wide">`), or, on an element the Grid cannot be (a button, a link, a row), adds `COLUMNS[name]` beside `grid`.
const COLUMNS = {
  /** a label beside its value */
  "label-auto": "grid-cols-[auto_1fr]",
  "label-short": "grid-cols-[6.5rem_1fr]",
  "label-tiny": "sm:grid-cols-[3rem_1fr]",
  /** the one label column the records use (`--label-col`) */
  "label-column": "sm:grid-cols-[var(--label-col)_1fr]",
  "label-field": "sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)]",
  /** words, then what sits at the right of them */
  "value-end": "grid-cols-[minmax(0,1fr)_auto]",
  "picture-end": "md:grid-cols-[minmax(0,1fr)_auto]",
  /** a second button gets one part to the main button's two */
  "one-two": "grid-cols-[1fr_2fr]",
  /** a long box beside a short one (City beside Zip code) */
  "short-end": "sm:grid-cols-[1fr_8rem]",
  /** page shapes */
  rail: "lg:grid-cols-[14rem_minmax(0,1fr)]",
  "record-aside": "lg:grid-cols-[minmax(0,1fr)_320px]",
  /** rows with more than two parts */
  "find-row": "grid-cols-[minmax(0,1fr)_auto] @lg:grid-cols-[6.5rem_8.5rem_minmax(0,1fr)_auto]",
  "service-row": "grid-cols-[1fr_auto] md:grid-cols-[1.1fr_1.4fr_auto_auto]",
  "token-row": "grid-cols-[minmax(0,11rem)_minmax(0,1fr)] sm:grid-cols-[13rem_14rem_minmax(0,1fr)]",
  "type-row": "sm:grid-cols-[9rem_1fr_14rem]",
} as const

const GAP: Record<Gap, string> = { xs: "gap-1", sm: "gap-2", snug: "gap-3", md: "gap-4", lg: "gap-6", xl: "gap-8", "2xl": "gap-12" }
const GAP_X: Record<Gap, string> = { xs: "gap-x-1", sm: "gap-x-2", snug: "gap-x-3", md: "gap-x-4", lg: "gap-x-6", xl: "gap-x-8", "2xl": "gap-x-12" }
const GAP_Y: Record<Gap, string> = { xs: "gap-y-1", sm: "gap-y-2", snug: "gap-y-3", md: "gap-y-4", lg: "gap-y-6", xl: "gap-y-8", "2xl": "gap-y-12" }
const STACK: Record<Gap, string> = { xs: "space-y-1", sm: "space-y-2", snug: "space-y-3", md: "space-y-4", lg: "space-y-6", xl: "space-y-8", "2xl": "space-y-12" }

const pick = <T extends string | number>(map: Record<T, [string, string, string, string]>, v: Responsive<T>) => {
  const out: string[] = v.base === undefined ? [] : [map[v.base][0]]
  let last: T | undefined = v.base
  ;([["sm", 1], ["md", 2], ["lg", 3]] as const).forEach(([bp, i]) => {
    const at = v[bp]
    if (at !== undefined && at !== last) {
      out.push(map[at][i])
      last = at
    }
  })
  return out
}

type GridTag = "div" | "ul" | "ol" | "dl" | "section" | "nav"

export interface GridProps extends React.HTMLAttributes<HTMLElement> {
  /** columns at each breakpoint; `base` is the phone */
  cols?: Responsive<Count>
  /** one gap for rows and columns; `none` for cells that touch */
  gap?: Gap | "none"
  /** the gap between columns and between rows, when they differ (give both, or one with the other left at none) */
  gapX?: Gap
  gapY?: Gap
  /** a named shape from COLUMNS in place of `cols`; it adds no gap and no alignment of its own */
  columns?: keyof typeof COLUMNS
  /** `start` keeps a short column from stretching to its neighbour's height */
  align?: "start" | "stretch"
  /** a list of like things is a list: `ul`, `ol`, `dl`; a region `section` or `nav` */
  as?: GridTag
}

function Grid({ className, cols = { base: 1 }, columns, gap, gapX, gapY, align = columns ? undefined : "start", as: Tag = "div", ...props }: GridProps) {
  const both = gap ?? (gapX || gapY || columns ? "none" : "lg")
  // createElement, because one props type cannot be every list and region element's at once
  return React.createElement(Tag, {
    "data-slot": "grid",
    className: cn("grid", columns ? COLUMNS[columns] : pick(COLS, cols), both === "none" ? "" : GAP[both], gapX && GAP_X[gapX], gapY && GAP_Y[gapY], align && (align === "start" ? "items-start" : "items-stretch"), className),
    ...props,
  })
}

export interface GridColProps extends React.HTMLAttributes<HTMLDivElement> {
  span?: Responsive<Count | "full">
}

function GridCol({ className, span = { base: "full" }, ...props }: GridColProps) {
  return <div data-slot="grid-col" className={cn("min-w-0", pick(SPAN, span), className)} {...props} />
}

export interface StackProps extends React.HTMLAttributes<HTMLDivElement> {
  gap?: Gap
}

/** Children one under another with one gap from the scale; the one place a screen sets vertical rhythm. */
function Stack({ className, gap = "lg", ...props }: StackProps) {
  return <div data-slot="stack" className={cn(STACK[gap], className)} {...props} />
}

export { Grid, GridCol, Stack, COLUMNS }
