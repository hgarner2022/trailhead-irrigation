import * as React from "react"
import { cn } from "@/lib/utils"

// Text beside a side card or a list, the shape every service page opens with (Dec 27 2026, the layout audit: eleven pages typed these
// classes by hand). One column on a phone; from `lg` two columns, the first a little wider (`wide="first"`, 1.1 to 0.9) or the second
// (`wide="second"`, 0.8 to 1.2, a short heading beside a long list). `wide="even"` is two equal columns, `wide="map"` the drawn map beside its words (1 to 1.2). The gap is the website's wide one, 48 then 64.
// A photo beside text is `SplitSection`, not this.
const WIDE = { first: "lg:grid-cols-[1.1fr_0.9fr]", second: "lg:grid-cols-[0.8fr_1.2fr]", even: "lg:grid-cols-2", map: "lg:grid-cols-[1fr_1.2fr]" } as const
const ALIGN = { stretch: "items-stretch", start: "items-start", center: "items-center" } as const

export interface SplitAsideProps extends React.HTMLAttributes<HTMLDivElement> {
  wide?: keyof typeof WIDE
  align?: keyof typeof ALIGN
}

export function SplitAside({ wide = "first", align = "stretch", className, ...props }: SplitAsideProps) {
  return <div data-slot="split-aside" className={cn("grid grid-cols-1 gap-12 lg:gap-16", WIDE[wide], ALIGN[align], className)} {...props} />
}
