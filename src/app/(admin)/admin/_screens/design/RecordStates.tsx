import { Grid } from "@/components/ui/grid"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { EmptyState } from "@/components/blocks/EmptyState"
import { TextLink } from "@/components/blocks/TextLink"
import { listCrumb } from "@/components/blocks/admin-nav"

// What a job or customer page shows before it has its record (docs/plans/2026-11-30-panels-to-pages-plan.md, section 6, item 4). Not found: the page's
// own crumb to its list, then the admin's one not-found block (`AdminErrorState`'s words, "That page is not here.") with one way on, back to the list
// the record would have been in. A technician who opens a job that is not one of their own visits gets the same page: a refusal and a missing record
// read alike. Loading: grey shapes in the page's own frame (crumb, title, the four band tiles, the main column and the aside), the admin's
// `loading.tsx` pattern, so nothing jumps when the record arrives. Pure render.

type Section = "jobs" | "customers" | "requests" | "quotes"

/** "Back to Jobs" or "Back to Customers": the list the crumb also names. */
const BACK: Record<Section, string> = { jobs: "Back to Jobs", customers: "Back to Customers", requests: "Back to Requests", quotes: "Back to Quotes" }

export function RecordNotFound({ section }: { section: Section }) {
  const crumb = listCrumb(section)
  return (
    <article data-slot="record-not-found" className="mx-auto flex w-full max-w-(--page-wide) flex-col gap-4 px-4 py-4 sm:px-6">
      <TextLink href={crumb.href} className="-ml-1 flex w-fit gap-0 px-1 type-admin-body">
        <span aria-hidden>‹&nbsp;</span>
        {crumb.label}
      </TextLink>
      <EmptyState
        title="That page is not here."
        action={
          <Button variant="outline" asChild>
            <Link href={crumb.href}>{BACK[section]}</Link>
          </Button>
        }
      />
    </article>
  )
}

const SHAPE = "bg-border"

function CardShape({ rows }: { rows: number }) {
  return (
    <div className="space-y-3 rounded-lg border border-border bg-card p-5 shadow-sm">
      <Skeleton className={`h-5 w-32 ${SHAPE}`} />
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className={`h-4 w-full ${SHAPE}`} />
      ))}
    </div>
  )
}

export function RecordPageLoading() {
  return (
    <div data-slot="record-page-loading" role="status" aria-label="Loading" aria-busy="true" className="mx-auto flex w-full max-w-(--page-wide) flex-col gap-4 px-4 py-4 sm:px-6">
      <Skeleton className={`h-4 w-16 ${SHAPE}`} />
      <Skeleton className={`h-9 w-64 ${SHAPE}`} />
      <Skeleton className={`h-4 w-48 ${SHAPE}`} />
      <Grid cols={{ base: 2, lg: 4 }} gap="snug" align="stretch">
        {[0, 1, 2, 3].map((n) => (
          <Skeleton key={n} className={`h-20 ${SHAPE}`} />
        ))}
      </Grid>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex flex-col gap-4">
          <CardShape rows={3} />
          <CardShape rows={4} />
        </div>
        <div className="flex flex-col gap-4">
          <CardShape rows={2} />
          <CardShape rows={3} />
        </div>
      </div>
    </div>
  )
}
