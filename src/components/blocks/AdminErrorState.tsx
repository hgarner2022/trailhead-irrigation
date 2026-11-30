import Link from "next/link"
import { Button } from "@/components/ui/button"
import { EmptyState } from "./EmptyState"

// What the admin shows when a screen cannot be read or the address is not a page (docs/DESIGN.md, Empty states): the one EmptyState, a single line
// and one way on. `error` offers Try again (the route's `reset`), `not-found` offers Back to Home. Pure props.

export interface AdminErrorStateProps {
  kind: "error" | "not-found"
  /** Try again, for `error`: the route's `reset` */
  onRetry?: () => void
}

export function AdminErrorState({ kind, onRetry }: AdminErrorStateProps) {
  if (kind === "error") {
    return (
      <div data-slot="admin-error" role="alert">
        <EmptyState
          title="This page could not load."
          action={
            <Button size="touch" variant="outline" onClick={onRetry}>
              Try again
            </Button>
          }
        />
      </div>
    )
  }
  return (
    <div data-slot="admin-not-found">
      <EmptyState
        title="That page is not here."
        action={
          <Button size="touch" variant="outline" asChild>
            <Link href="/admin">Back to Home</Link>
          </Button>
        }
      />
    </div>
  )
}
