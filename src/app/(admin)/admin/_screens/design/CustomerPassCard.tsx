"use client"

import { Stack } from "@/components/ui/grid"
import { HomeSwitcher } from "@/components/blocks/HomeSwitcher"
import { PassSeason } from "@/components/blocks/PassSeason"
import { SectionCard } from "@/components/blocks/SectionCard"
import { JobChip } from "./RecordChips"
import type { PassHome } from "./customer-types"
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
            <span className="flex flex-wrap items-center gap-x-2">
              {seasonChip(e, customer)}
              {e.at && <span className="text-muted-foreground">{e.at}</span>}
            </span>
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

/** One home's pass: the pass block and how it was renewed. */
function HomePass({ home, today, customer, idPrefix }: { home: PassHome; today: string; customer: string; idPrefix: string }) {
  return (
    <Stack gap="snug">
      <PassSeason variant="customer" idPrefix={idPrefix} pass={home.pass} today={today} facts={home.facts} card={home.card} visits={[]} charges={[]} className="sm:[&>div:first-child]:flex-col" />
      {home.renewedFrom && (
        <p className="flex flex-wrap items-center gap-x-2 type-ui-small text-muted-foreground">
          Renewed from {seasonChip(home.renewedFrom, customer)}
        </p>
      )}
      {home.renewedAs && (
        <p className="flex flex-wrap items-center gap-x-2 type-ui-small text-muted-foreground">
          Renewed as {seasonChip(home.renewedAs, customer)}
        </p>
      )}
    </Stack>
  )
}

/** The Season Pass block exists only for a customer who has one: a customer without a pass has no block at all (selling one is New job, then Season Pass, and More, then Sell a Season Pass). */
export function SeasonPassCard({ d, today }: { d: CustomerPageData; today: string }) {
  const { area } = d
  if (area.kind !== "pass") return null
  return (
    <SectionCard title="Season Pass" id="pass-h">
      <div className="flex flex-col gap-3">
        <HomeSwitcher homes={[area, ...(area.others ?? [])].map((h) => ({ id: h.jobId, street: h.pass.at ?? "", panel: <HomePass home={h} today={today} customer={d.name} idPrefix="cust-pass" /> }))} />
        <Earlier area={area} customer={d.name} />
      </div>
    </SectionCard>
  )
}

