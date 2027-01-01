import { Grid } from "@/components/ui/grid"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { SectionHeading } from "@/components/blocks/SectionHeading"
import type { NeedsAttentionProps } from "@/components/blocks/NeedsAttention"
import { HomeNeeds } from "./HomeNeeds"
import type { AnswerTimeOff } from "./use-time-off-answer"
import { PageHeader } from "@/components/blocks/PageHeader"
import { TodayMoney } from "@/components/blocks/TodayMoney"
import { formatMoney } from "@/lib/admin/metrics"
import type { AdminData } from "@/lib/admin/types"
import type { VisitActions } from "./visit-actions-types"
import type { JobActions } from "./job-actions-types"
import { NewJobButton } from "./NewJob"
import { RecordHost } from "./RecordHost"
import { initialRecord } from "@/lib/admin/record-url"
import { longDate, todayMoney } from "./home-model"
import { weekView } from "./home-week"
import { todayView } from "./today-model"
import { visitPrice } from "./visit-panel-model"
import { HomeMap } from "./HomeMap"
import { TodayVisits } from "./TodayVisits"
import { routePeople } from "@/lib/admin/people"
import { jobIdOfPass } from "@/lib/admin/links"

// What Hannah opens to, as Today (17 Nov 2026, after Jobber's "Today's appointments": "a variation of this, today's visits in our
// language, a little bit more useful"; the words are docs/plans/2026-11-18-admin-holistic-design.md, 5.1): the header ("Today" over the date), then the Today money strip (what is on today, what is done, what is ahead,
// what the done visits owe, and View schedule), then today's jobs in three groups or by person beside the map, then Needs action
// ("what needs me"): one line per kind of work with its count, opening to its rows, and the news under it as Updates (Jan 1 2027); every row has its button and opens its record in the panel over Home. Reports keeps everything else. Pure composition over
// `data` and a fixed `today`; the route's page.tsx supplies both. Server component; the rows, the toggle and the map are client
// code. The map folds under the groups on a phone.

export interface HomeScreenProps {
  data: AdminData
  /** ISO datetime the greeting, the date, "updated" and the day shown are read from */
  today: string
  /** a tech sees the day and changes nothing: no row actions */
  readOnly?: boolean
  /** a tech's Home: no Dismiss on a Needs action row (`alerts.dismiss` is the office's) */
  tech?: boolean
  /** a Needs action row's button; a server action in the app */
  onAttentionAction?: NeedsAttentionProps["onAction"]
  /** Dismiss on a Needs action row, and its Undo; a server action in the app */
  onDismiss?: NeedsAttentionProps["onDismiss"]
  /** Approve or Decline on a time off request's Review; a server action in the app */
  onAnswerTimeOff?: AnswerTimeOff
  /** the visit panel a stop opens, and New job; server actions in the app */
  visitActions?: VisitActions
  /** the job panel a record opens; server actions in the app */
  jobActions?: JobActions
  /** the customer panel's marketing opt-out */
  /** rows drawn above the Needs action list (the prototype's request and quote rows, `RequestRows`); nothing in the app passes it yet */
  needsActionLead?: React.ReactNode
  /** Needs action as one line per kind with the news apart as Updates (docs/plans/2027-01-01-home-needs-action-research.md): the live page passes `{}`; a story fixes when Updates was last seen and which lines are open. Absent, the old flat list. */
  needs?: { updatesSeenAt?: string; defaultOpen?: readonly string[] }
  /** the record open on first render, from `?customer=`, `?job=` or `?visit=` in the address */
  defaultCustomerId?: string
  defaultJobId?: string
  defaultVisitId?: string
  /** a stop opens somewhere else (the prototype's job page) instead of the panel */
  onOpenVisit?: (visitId: string) => void
}

export function HomeScreen({ data, today, readOnly = false, tech = false, onAttentionAction, onDismiss, onAnswerTimeOff, visitActions, jobActions, needsActionLead, needs, defaultCustomerId, defaultJobId, defaultVisitId, onOpenVisit }: HomeScreenProps) {
  const view = todayView(data, today)
  const money = todayMoney(data.visits, (v) => visitPrice(data, v), today)
  // With nothing today the screen says when the next visits are, once, as a link to that day.
  const week = view.rows.length === 0 ? weekView(data, today) : null
  // A row that names only a pass opens that pass's job on Visits, so it carries the job.
  const attention = data.attention.map((a) => (a.passId && !a.jobId ? { ...a, jobId: jobIdOfPass(data, a.passId) } : a))
  return (
    <div data-slot="home-screen" className="space-y-6">
      <RecordHost onOpenVisit={onOpenVisit} data={data} today={today} readOnly={readOnly} visitActions={visitActions} jobActions={jobActions} initial={initialRecord({ customerId: defaultCustomerId, jobId: defaultJobId, visitId: defaultVisitId })}>
        <PageHeader title="Today" context={longDate(today)} actions={!readOnly && <NewJobButton data={data} today={today} actions={visitActions} />} />

        <TodayMoney
          figures={[
            { label: "Today", value: formatMoney(money.today) },
            { label: "Complete", value: formatMoney(money.done) },
            { label: "Ahead", value: formatMoney(money.ahead) },
            { label: "Unpaid", value: formatMoney(money.owed) },
          ]}
          scheduleHref={`/admin/schedule?day=${view.day}`}
          className="mb-6"
        />

        <Grid cols={{ lg: 5 }} gap="lg" align="stretch">
          <Card className="lg:col-span-3 lg:col-start-1 lg:row-start-1">
            <CardHeader>
              <SectionHeading level={2}>Today&rsquo;s jobs</SectionHeading>
            </CardHeader>
            <CardContent>
              <TodayVisits view={view} people={routePeople(data.settings.people)} next={week?.day ? { day: week.day, heading: week.heading } : undefined} />
            </CardContent>
          </Card>
          <HomeMap visits={view.stops} people={routePeople(data.settings.people)} className="lg:col-span-2 lg:col-start-4 lg:row-start-1" />
          <Card className="lg:col-span-5 lg:row-start-2">
            <CardHeader>
              <SectionHeading level={2}>Needs action</SectionHeading>
            </CardHeader>
            <CardContent>
              {needsActionLead}
              <HomeNeeds grouped={Boolean(needs)} updatesSeenAt={needs?.updatesSeenAt} defaultOpen={needs?.defaultOpen} requests={data.timeOffRequests} onAnswer={onAnswerTimeOff} items={attention} now={today} onAction={readOnly ? undefined : onAttentionAction} onDismiss={readOnly ? undefined : onDismiss} readOnly={readOnly} noDismiss={tech} />
            </CardContent>
          </Card>
        </Grid>
      </RecordHost>
    </div>
  )
}
