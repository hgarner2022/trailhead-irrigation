import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center rounded-lg border px-2.5 py-0.5 type-ui-fine font-medium",
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary-dark text-white",
        secondary: "border-transparent bg-stone text-foreground",
        outline: "border-border text-foreground",
        green: "border-transparent bg-success/10 text-success",
        // TONES, the app's status colours (docs/plans/2026-11-19-status-colours-research.md): a tint, an ink and an edge each. Orange is never a status.
        /** an outcome: done, paid */
        good: "border-positive/30 bg-positive/10 text-positive-deep",
        /** waiting on a person */
        waiting: "border-warning/40 bg-warning/14 text-warning-ink",
        /** wrong, or a warning about a person */
        bad: "border-destructive/30 bg-destructive/10 text-destructive",
        /** over, or not started */
        over: "border-border bg-stone text-muted-foreground",
        /** booked or happening */
        info: "border-navy/30 bg-navy/10 text-navy",
        /** in progress right now */
        progress: "border-navy bg-navy text-white",
      },
    },
    defaultVariants: { variant: "default" },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export type BadgeTone = "good" | "waiting" | "bad" | "over" | "info" | "progress"

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />
}
