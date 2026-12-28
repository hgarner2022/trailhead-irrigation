import { Grid } from "@/components/ui/grid"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

/**
 * The card form's place while it is on its way: grey shapes of the form that is coming, no words (the customer loading pattern). Drawn while the session is made, and
 * by `StripeCard` over Stripe's own frame until that frame has drawn its form.
 */
export function CardLoading({ className }: { className?: string }) {
  return (
    <div data-slot="card-loading" aria-busy="true" aria-hidden className={cn("space-y-3 rounded-lg bg-background p-4 shadow-sm", className)}>
      <Skeleton className="h-11 w-full bg-border" />
      <Grid cols={{ base: 2 }} gap="snug" align="stretch">
        <Skeleton className="h-11 bg-border" />
        <Skeleton className="h-11 bg-border" />
      </Grid>
      <Skeleton className="h-11 w-full bg-border" />
    </div>
  )
}
