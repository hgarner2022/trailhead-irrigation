"use client"

import { Grid } from "@/components/ui/grid"
import { Bell, CalendarDays, Home, Menu, MessageSquare, Plus, Search, type LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { DsGroup, DsPage } from "./ds-kit"
import { BUILT_WORDS, RYAN_JOBS, RYAN_MAP, RYAN_SCREENS, RYAN_TABS, STATE_SCREENS, TECH_JOBS, TECH_MAP, TECH_SCREENS, TECH_TABS, type Built, type MapPlace, type MapScreen } from "./field-whole-map"

// "Team phone app: the whole app" (docs/plans/2026-12-02-field-app-holistic-design.md): the two people and their jobs, the two tab bars, the screen map, and every screen of each role in journey order as a live thumbnail of
// its story. It shows the DESIGN's structure over TODAY's build: a screen that is not built says so, and nothing here changes a screen. `live` false (the story test) draws the frames without loading the stories.

const ICONS: Record<string, LucideIcon> = { Home, Schedule: CalendarDays, Search, Messages: MessageSquare }
const story = (id: string) => `/?path=/story/${id}`
const frame = (id: string) => `iframe.html?id=${id}&viewMode=story`

function Bar({ who, tabs, header }: { who: string; tabs: readonly string[]; header: string }) {
  return (
    <figure className="w-full max-w-sm">
      <figcaption className="text-sm font-semibold text-foreground">{who}</figcaption>
      <div className="mt-2 overflow-hidden rounded-lg border border-border bg-cream">
        <div className="flex items-center justify-between gap-2 px-4 py-3" aria-hidden>
          <span className="flex size-9 items-center justify-center rounded-lg border border-border bg-background text-navy"><Menu className="size-4" /></span>
          <span className="font-display text-xl font-semibold text-navy">Good morning</span>
          <span className="flex size-9 items-center justify-center rounded-lg border border-border bg-background text-navy"><Bell className="size-4" /></span>
        </div>
        <div className="relative h-10" aria-hidden>
          <span className="absolute right-3 bottom-2 flex size-8 items-center justify-center rounded-full bg-primary-dark text-white"><Plus className="size-4" /></span>
        </div>
        <ul aria-label={`${who}: the tabs`} className="flex justify-around bg-navy px-2 py-2">
          {tabs.map((tab, i) => {
            const Icon = ICONS[tab]!
            return (
              <li key={tab} className="flex min-w-14 flex-col items-center gap-1 text-xs text-white">
                <span className={cn("flex h-7 w-12 items-center justify-center rounded-full", i === 0 && "bg-primary-dark")}><Icon className="size-4" aria-hidden /></span>
                {tab}
              </li>
            )
          })}
        </ul>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">{header}</p>
    </figure>
  )
}

function Jobs({ rows }: { rows: [string, string, string][] }) {
  return (
    <table className="w-full text-left text-sm">
      <thead>
        <tr className="border-b border-border text-muted-foreground">
          <th scope="col" className="py-2 pr-3 font-semibold">Job</th>
          <th scope="col" className="py-2 pr-3 font-semibold">In their words</th>
          <th scope="col" className="py-2 font-semibold">Its home</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([n, job, home]) => (
          <tr key={n} className="border-b border-border align-top">
            <th scope="row" className="py-2 pr-3 font-semibold whitespace-nowrap text-navy">{n}</th>
            <td className="py-2 pr-3 text-foreground">{job}</td>
            <td className="py-2 text-foreground">{home}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** The screen map: one column per tab, the tab on top and what is under it hanging from one line. */
function Map({ who, places }: { who: string; places: MapPlace[] }) {
  return (
    <div data-slot="whole-map" role="group" aria-label={`${who}: screen map`}>
      <div className="flex flex-wrap gap-x-4 gap-y-6">
        {places.map((p) => (
          <div key={p.tab} className="w-44">
            <div className="rounded-lg bg-navy px-3 py-2 text-white">
              <p className="font-display text-lg font-semibold">{p.tab}</p>
              <p className="text-xs">{p.job}</p>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">Badge: {p.badge}</p>
            <ul className="mt-2 ml-3 space-y-2 border-l-2 border-border pl-3">
              {p.children.map((c) => (
                <li key={c} className="rounded-lg border border-border bg-background px-2 py-1.5 text-sm text-foreground">{c}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  )
}

const TONE: Record<Built, string> = { built: "bg-positive/10 text-positive-deep", rework: "bg-warning/14 text-warning-ink", missing: "bg-destructive/10 text-destructive", proposal: "bg-navy/10 text-navy" }

function Thumb({ n, screen, live }: { n: number; screen: MapScreen; live: boolean }) {
  const inner = screen.id ? (
    live ? (
      <iframe src={frame(screen.id)} title={`${screen.name}, as built today`} loading="lazy" tabIndex={-1} className="pointer-events-none h-203 w-93.75 max-w-none origin-top-left scale-50 border-0" />
    ) : (
      <span className="flex h-full items-center justify-center px-3 text-center text-sm text-muted-foreground">{screen.id}</span>
    )
  ) : (
    <span className="flex h-full items-center justify-center px-4 text-center text-sm font-semibold text-navy">{BUILT_WORDS[screen.built]}</span>
  )
  const box = <span className={cn("block h-101.5 w-47 overflow-hidden rounded-lg border border-border", screen.id ? "bg-cream" : "border-dashed bg-stone")}>{inner}</span>
  return (
    <li data-slot="whole-thumb" className="w-47">
      {screen.id ? (
        <a href={story(screen.id)} target="_top" aria-label={`Open the story: ${screen.name}`} className="block rounded-lg outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
          {box}
        </a>
      ) : (
        box
      )}
      <p className="mt-2 text-sm font-semibold text-foreground">
        {n}. {screen.name}
      </p>
      <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
        <span className={cn("rounded-full px-2 py-0.5 font-semibold", TONE[screen.built])}>{BUILT_WORDS[screen.built]}</span>
        {screen.jobs && <span className="text-muted-foreground">{screen.jobs}</span>}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">{screen.note}</p>
    </li>
  )
}

function Strip({ label, screens, live }: { label: string; screens: MapScreen[]; live: boolean }) {
  return (
    <ol aria-label={label} className="flex flex-wrap gap-x-5 gap-y-8">
      {screens.map((sc, i) => (
        <Thumb key={sc.name} n={i + 1} screen={sc} live={live} />
      ))}
    </ol>
  )
}

export function FieldWhole({ live = true }: { live?: boolean }) {
  return (
    <DsPage
      title="Team phone app: the whole app"
      intro="One page for the whole app: the two people and their jobs, the two tab bars, the screen map, and every screen in the order of a day. The thumbnails are today's build; the labels say what the design changes. The design is docs/plans/2026-12-02-field-app-holistic-design.md."
      groups={["The two people", "The two bars", "Screen map", "Ryan's day, screen by screen", "A tech's day, screen by screen", "States"]}
    >
      <DsGroup title="The two people" line="Ryan answers for everyone and for his own stops. A tech answers only for his own stops. Every screen serves one of these jobs.">
        <Grid cols={{ lg: 2 }} gap="xl" align="stretch">
          <div>
            <h3 className="font-sans text-base font-semibold text-foreground">Ryan (admin)</h3>
            <Jobs rows={RYAN_JOBS} />
          </div>
          <div>
            <h3 className="font-sans text-base font-semibold text-foreground">A tech</h3>
            <Jobs rows={TECH_JOBS} />
          </div>
        </Grid>
      </DsGroup>
      <DsGroup title="The two bars" line="Every tab is an icon and a label, one active style, no tab drawn as a button. The same four tabs for both roles, in Jobber's order (Dec 3 2026); the round + is at the bottom right, More and the bell are on Home.">
        <div className="flex flex-wrap gap-8">
          <Bar who="Ryan" tabs={RYAN_TABS} header="Lands on Home. Home has More (left) and the Activity bell (right); the round + is at the bottom right of every root screen." />
          <Bar who="A tech" tabs={TECH_TABS} header="The same four tabs and the same + (Jobber's order). His own visits, customers and threads only; no money totals, no People." />
        </div>
      </DsGroup>
      <DsGroup title="Screen map" line="Each place, its one job, what its badge counts and what is under it. A stop, a customer, a job, a quote and an invoice are the same page from wherever they are reached.">
        <div>
          <h3 className="mb-3 font-sans text-base font-semibold text-foreground">Ryan</h3>
          <Map who="Ryan" places={RYAN_MAP} />
        </div>
        <div>
          <h3 className="mb-3 font-sans text-base font-semibold text-foreground">A tech</h3>
          <Map who="A tech" places={TECH_MAP} />
        </div>
      </DsGroup>
      <DsGroup title="Ryan's day, screen by screen" line="In the order of his day. Press a thumbnail to open its story.">
        <Strip label="Ryan's screens" screens={RYAN_SCREENS} live={live} />
      </DsGroup>
      <DsGroup title="A tech's day, screen by screen" line="The stop, Paid? and Paid are the same screens Ryan has.">
        <Strip label="A tech's screens" screens={TECH_SCREENS} live={live} />
      </DsGroup>
      <DsGroup title="States" line="Defined once, used on every screen.">
        <Strip label="States" screens={STATE_SCREENS} live={live} />
      </DsGroup>
    </DsPage>
  )
}
