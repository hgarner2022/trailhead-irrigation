"use client"

import { PassSeason } from "@/components/blocks/PassSeason"
import { SectionCard } from "@/components/blocks/SectionCard"
import { JobChip } from "./RecordChips"
import type { CustomerPageData, PassArea, SeasonLink } from "./customer-fixtures"

// The Season Pass card of the customer page (split from `CustomerPage.tsx` for its file cap): the pass block, how it was renewed and the earlier seasons folded below it.

const seasonChip = (s: SeasonLink, customer: string) => <JobChip id={s.jobId} name={`Season Pass ${s.season}, ${s.number}`} customer={customer} status="done" />

function Earlier({ area, customer }: { area: PassArea; customer: string }) {
  if (!area.earlier.length) return null
  return (
    <details className="type-ui-small">
      <summary className="min-h-(--control-touch) cursor-pointer content-center font-medium text-muted-foreground">Earlier seasons ({area.earlier.length})</summary>
      <ul className="flex flex-col gap-1 pb-1">
        {area.earlier.map((e) => (
          <li key={e.number} className="flex flex-wrap items-center justify-between gap-x-3">
            {seasonChip(e, customer)}
            <span className="flex flex-wrap items-center gap-x-1 text-muted-foreground">
              {e.state}
              {e.renewedAs && (
                <>
                  <span>, renewed as</span>
                  {seasonChip(e.renewedAs, customer)}
                </>
              )}
            </span>
          </li>
        ))}
      </ul>
    </details>
  )
}

/** The Season Pass block exists only for a customer who has one: a customer without a pass has no block at all (selling one is New job, then Season Pass, and More, then Sell a Season Pass). */
export function SeasonPassCard({ d, today }: { d: CustomerPageData; today: string }) {
  const { area } = d
  if (area.kind !== "pass") return null
  return (
    <SectionCard title="Season Pass" id="pass-h">
      <div className="flex flex-col gap-3">
        <PassSeason variant="customer" idPrefix="cust-pass" pass={area.pass} today={today} facts={area.facts} card={area.card} visits={[]} charges={[]} className="sm:[&>div:first-child]:flex-col" />
        {area.renewedFrom && (
          <p className="flex flex-wrap items-center gap-x-2 type-ui-small text-muted-foreground">
            Renewed from {seasonChip(area.renewedFrom, d.name)}
          </p>
        )}
        {area.renewedAs && (
          <p className="flex flex-wrap items-center gap-x-2 type-ui-small text-muted-foreground">
            Renewed as {seasonChip(area.renewedAs, d.name)}
          </p>
        )}
        <Earlier area={area} customer={d.name} />
      </div>
    </SectionCard>
  )
}

