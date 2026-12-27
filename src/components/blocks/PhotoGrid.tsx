import * as React from "react"
import { Grid } from "@/components/ui/grid"
import { cn } from "@/lib/utils"

// The one grid of photos and the one frame a photo sits in (Dec 27 2026, the component audit: the visit's Photos, the booking form's picker and the
// customer's "What we did" each typed their own). Two across on a phone; three from `sm`, or four from `md` where the grid has a whole panel (`wide`).
// A frame is the one corner, a hairline and a quiet fill while the picture loads; `ratio` is 4 to 3, or square for the office's thumbnails.
// With `href` the frame is a link that opens the picture.

export function PhotoGrid({ wide = false, ...props }: { wide?: boolean } & React.HTMLAttributes<HTMLElement>) {
  return <Grid as="ul" data-slot="photo-grid" cols={wide ? { base: 2, md: 4 } : { base: 2, sm: 3 }} gap="snug" align="stretch" {...props} />
}

const RATIO = { "4/3": "aspect-[4/3]", square: "aspect-square" } as const

export interface PhotoFrameProps {
  ratio?: keyof typeof RATIO
  /** opens the picture in a new tab */
  href?: string
  /** the link's accessible name */
  label?: string
  className?: string
  children: React.ReactNode
}

export function PhotoFrame({ ratio = "4/3", href, label, className, children }: PhotoFrameProps) {
  const cls = cn("relative block overflow-hidden rounded-lg border border-border bg-stone [&>img]:size-full [&>img]:object-cover", RATIO[ratio], className)
  if (href) return <a data-slot="photo-frame" href={href} target="_blank" rel="noopener" aria-label={label} className={cls}>{children}</a>
  return <div data-slot="photo-frame" className={cls}>{children}</div>
}
