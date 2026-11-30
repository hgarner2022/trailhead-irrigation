import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card"
import { EmptyState } from "@/components/blocks/EmptyState"
import { SectionHeading } from "@/components/blocks/SectionHeading"
import { MonthBars } from "@/components/blocks/Chart"
import { PageHeader } from "@/components/blocks/PageHeader"
import { StatTile } from "@/components/blocks/StatTile"
import { cn } from "@/lib/utils"
import type { AdminData, Pass } from "@/lib/admin/types"
import { chargedSoFar, committedRevenue, formatMoney } from "@/lib/admin/metrics"
import { SEASON } from "./home-model"
import { seasonOf } from "./passes-model"
import { hasRenewals, outstanding, renewals, revenueContext, seriesFor, seriesWords, upcomingRows } from "./revenue-model"

// Revenue in two parts: paid invoices by month against the year before, and
// the Season Pass commitments for the coming season. Pure composition over
// `data` and a fixed `today`; the route's page.tsx supplies both. Server
// component. The Renewals card appears only once a pass from an earlier
// season exists; with none it is left out rather than shown empty.

export interface RevenueScreenProps {
  data: AdminData
  /** ISO datetime the upcoming charges are read from */
  today: string
  /** inside Reports, which has its own header */
  embedded?: boolean
}

const passesWord = (n: number) => (n === 1 ? "1 pass" : `${n} passes`)

function PassRow({ pass, trailing }: { pass: Pass; trailing: string }) {
  return (
    <li className="flex items-center gap-3 py-2.5 type-admin-body">
      <span className="min-w-0 flex-1 truncate text-foreground">
        {pass.firstName}
        <span className="text-muted-foreground"> · {pass.town}</span>
      </span>
      <span className="text-muted-foreground">{trailing}</span>
    </li>
  )
}

function Count({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <p className="font-display text-3xl font-semibold leading-none tabular-nums text-navy">{value}</p>
      <p className="mt-1 type-admin-body text-muted-foreground">{label}</p>
    </div>
  )
}

export function RevenueScreen({ data, today, embedded = false }: RevenueScreenProps) {
  const season = seasonOf(data.passes) ?? SEASON
  const active = data.passes.filter((p) => p.status === "active").length
  const series = seriesFor(data.monthTotals)
  const thisYear = series?.[0].year ?? season - 1
  const upcoming = upcomingRows(data.passes, today, 10)
  const pipeline = renewals(data.passes, season)
  const owing = outstanding(data)

  return (
    <div data-slot="revenue-screen" className="space-y-6">
      {!embedded && <PageHeader title="Revenue" context={revenueContext(series, thisYear, season)} />}

      <div className={cn("grid gap-4 sm:grid-cols-2", owing && "lg:grid-cols-3")}>
        <StatTile label={`Committed this season, ${passesWord(active)}`} value={formatMoney(committedRevenue(data.passes))} />
        <StatTile label="Paid so far" value={formatMoney(chargedSoFar(data.passes))} />
        {owing && <StatTile label={`Outstanding, ${owing.jobs === 1 ? "1 job" : `${owing.jobs} jobs`}`} value={formatMoney(owing.total)} href="/admin/schedule?view=list&money=owed,bill-sent" />}
      </div>

      <Card>
        <CardHeader>
          <SectionHeading level={2}>Revenue by month</SectionHeading>
          <CardDescription>
            {!series
              ? "Paid invoices by issue month."
              : series[1]
                ? `Paid invoices by issue month, ${seriesWords(series)}.`
                : `Paid invoices by issue month. ${thisYear - 1} isn't loaded yet, so only ${thisYear} shows.`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {series ? <MonthBars series={series} /> : <p className="type-admin-body text-muted-foreground">No paid invoices yet. The bars fill in as invoices are paid.</p>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <SectionHeading level={2}>Upcoming charges</SectionHeading>
          <CardDescription>The next pass visits that are booked and not yet charged.</CardDescription>
        </CardHeader>
        <CardContent>
          {upcoming.length === 0 ? (
            <EmptyState size="sm" title="No charges scheduled yet." />
          ) : (
            <ul className="divide-y divide-border">
              {upcoming.map((row) => (
                <li key={row.key} className="flex items-center gap-3 py-2.5 type-admin-body">
                  <span className="w-16 shrink-0 tabular-nums text-muted-foreground">{row.date}</span>
                  <span className="min-w-0 flex-1 truncate text-foreground">
                    {row.name}
                    <span className="text-muted-foreground"> · {row.town}</span>
                  </span>
                  <span className="hidden text-muted-foreground sm:inline">{row.visit}</span>
                  <span className="w-16 shrink-0 text-right tabular-nums text-foreground">{formatMoney(row.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {hasRenewals(data.passes, season) && (
        <Card>
          <CardHeader>
            <SectionHeading level={2}>Renewals</SectionHeading>
            <CardDescription>{`Where last season's passes stand for ${season}. Send the offer to the customers you haven't asked yet.`}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="flex flex-wrap gap-x-12 gap-y-4">
              <Count label="Renewed" value={pipeline.renewed.length} />
              <Count label="Expired" value={pipeline.lapsed.length} />
              <Count label="Not yet asked" value={pipeline.notYetAsked.length} />
            </div>
            {pipeline.notYetAsked.length === 0 ? (
              <p className="type-admin-body text-muted-foreground">Everyone from last season has renewed or expired.</p>
            ) : (
              <ul className="divide-y divide-border">
                {pipeline.notYetAsked.map((pass) => (
                  <PassRow key={pass.id} pass={pass} trailing={`Season ${pass.season}`} />
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
