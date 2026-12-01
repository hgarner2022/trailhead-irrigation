import { CalendarX } from "lucide-react"
import { EmptyState } from "@/components/blocks/EmptyState"
import { AdminErrorState } from "@/components/blocks/AdminErrorState"
import { DataGridEmpty } from "@/components/blocks/DataGridEmpty"
import { DsGroup, DsItem } from "./ds-kit"

// The admin's zero, empty, no-match, error and not-found states. The admin's states are words: no drawing, at most a small icon in a stone circle. "No X yet." with the period,
// never "Nothing here". Pure props.

export function AdminStates() {
  return (
    <>
      <DsGroup title="Zero states" line="One family on EmptyState. The phrase is always No X yet.">
        <DsItem name="DataGridEmpty, no rows" use="A whole list with nothing in it: the title and one line.">
          <DataGridEmpty hasData={false} noMatchTitle="No jobs match." emptyTitle="No jobs yet." emptyLine="Jobs show up here when you add one." onClear={() => undefined} />
        </DsItem>
        <DsItem name="DataGridEmpty, no match" use="Search or filters hide every row. Clear filters is the way back.">
          <DataGridEmpty hasData noMatchTitle="No jobs match." emptyTitle="No jobs yet." emptyLine="" onClear={() => undefined} />
        </DsItem>
        <DsItem name="EmptyState, small" use="One quiet line inside a card or panel that has its own heading.">
          <EmptyState size="sm" title="No payments yet." />
        </DsItem>
        <DsItem name="EmptyState, with an icon" use="A page-level empty with a small icon and one action.">
          <EmptyState icon={CalendarX} title="Nothing booked today." line="Jobs with no day wait on the Schedule." />
        </DsItem>
      </DsGroup>

      <DsGroup title="Errors and not found" line="The admin's own two. One line and one way on.">
        <DsItem name="AdminErrorState, error" use="A page broke. Try again re-renders the route.">
          <AdminErrorState kind="error" onRetry={() => undefined} />
        </DsItem>
        <DsItem name="AdminErrorState, not found" use="The address is not a page. Back to Home.">
          <AdminErrorState kind="not-found" />
        </DsItem>
      </DsGroup>
    </>
  )
}
