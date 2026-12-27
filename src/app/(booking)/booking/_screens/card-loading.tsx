import { Grid } from "@/components/ui/grid"
import { Skeleton } from "@/components/ui/skeleton"

/** The card form's place while its session is made: grey shapes of the form that is coming, no words (the customer loading pattern). */
export function CardLoading() {
  return (
    <div data-slot="card-loading" aria-busy="true" aria-hidden className="space-y-3 rounded-lg bg-background p-4 shadow-sm">
      <Skeleton className="h-11 w-full bg-border" />
      <Grid cols={{ base: 2 }} gap="snug" align="stretch">
        <Skeleton className="h-11 bg-border" />
        <Skeleton className="h-11 bg-border" />
      </Grid>
      <Skeleton className="h-11 w-full bg-border" />
    </div>
  )
}
