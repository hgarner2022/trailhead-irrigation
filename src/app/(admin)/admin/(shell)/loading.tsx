import { Grid } from "@/components/ui/grid"
import { Skeleton } from "@/components/ui/skeleton"

/** Shown inside the shell while a page reads its data. */
export default function Loading() {
  return (
    <div data-slot="admin-loading" role="status" aria-label="Loading" className="space-y-6">
      <Skeleton className="h-9 w-56" />
      <Grid cols={{ base: 2, lg: 4 }} gap="md" align="stretch">
        {[0, 1, 2, 3].map((n) => (
          <Skeleton key={n} className="h-24" />
        ))}
      </Grid>
      <Skeleton className="h-64" />
    </div>
  )
}
