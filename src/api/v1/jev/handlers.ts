import "server-only"
import { and, eq, inArray, isNull } from "drizzle-orm"
import { z } from "zod"
import * as s from "@/db/schema"
import type { Ctx } from "../../core/context"
import { callApi } from "../../core/call"
import { ApiError } from "../../core/errors"
import { defineHandler } from "../../core/handler"
import { Day, Id, today, Town } from "../shared"
import { scheduleCheck, scheduleFindTime } from "../schedule/find"
import { scheduleSuggest, type SuggestedDay } from "../schedule/suggest"
import { jevMode } from "@/lib/flags"
import { jevAvailable } from "@/lib/jev/door"
import { logSuggestions } from "@/lib/jev/log"
import { labels, reasonOf, shownTimes, type OpenTime } from "@/lib/jev/options"
import { runJev, ToolRefusal, type JevTool } from "@/lib/jev/run"

/**
 * Jev, the scheduling helper (docs/JEV.md). Jev chooses among times the engine says are open and does nothing else: the tools below only read, each through `callApi` as the person who asked, and both
 * calls answer a proposal that a person acts on with the buttons they already have. Nothing here holds, books, moves, records an event or sends. Each question leaves its rows in Jev's own log
 * (`logSuggestions`), and in `shadow` that is all it does: the answer is no pick, so the screens are as they are with Jev off.
 *
 * These two are deliberately NOT in the registry (`v1/index.ts`), as the `public.*` lookups are not: the OpenAPI document, the MCP tools and the HTTPS routes are the same with Jev on or off.
 */

/** The most Unscheduled visits one run looks at. */
export const MAX_JEV_VISITS = 20

const Pick = z.object({
  day: Day,
  start: z.string().describe("HH:MM, Mountain."),
  end: z.string(),
  personId: Id,
  personName: z.string(),
  added: z.number().describe("Minutes of drive this start adds to the person's day, from the engine."),
  reason: z.string().nullable().describe("Jev's one line of why, for the office only. Never shown to a customer."),
})

const RULES = `You help the office of a sprinkler company choose appointment times. Software has already worked out which times are open and how many minutes of driving each adds; you choose between them.
Only choose a time a tool returned, by its label. Copy numbers from the tools and never calculate one.
Weigh these together: sooner is better, less added driving is better, and visits in the same town are better on the same day for the same person. The time marked engine_choice is the software's own choice; choose another only when it is clearly better.
A reason is one plain sentence of at most 160 characters for the office. It names no label.`

const notAvailable = () => new ApiError("not_found", "Not found")

type Shown = ReturnType<typeof shownTimes<OpenTime>>

/** `schedule.check` as a tool: only for a time already shown, and only the names of the rules it breaks (the words can hold another customer's street). */
const checkTool = (shown: Shown, check: (found: { time: OpenTime; scope: string }) => Promise<Checked>): JevTool =>
  ({
    name: "check_time",
    description: "Checks one time again against every scheduling rule. Answers whether it is fine, the rules it breaks and the minutes of driving it adds.",
    input: z.object({ time: z.string().describe("The label of a time another tool returned, such as T3.") }),
    async run({ time }: { time: string }) {
      const found = shown.get(time)
      if (!found) throw new ToolRefusal("No tool returned that time.")
      const out = await check(found)
      return { ok: out.ok, breaks: [...out.hard, ...out.soft].map((c) => c.rule), added_drive_minutes: Math.round(out.addedMinutes) }
    },
  }) as JevTool

type Checked = z.infer<typeof scheduleCheck.output>

/** True when the engine finds nothing at all wrong with the place, asked just before it is proposed. A refusal counts as wrong. */
const passes = async (check: () => Promise<Checked>): Promise<boolean> => {
  try {
    return (await check()).ok
  } catch {
    return false
  }
}

const Asked = z.object({
  propertyId: Id.optional(),
  town: Town.optional(),
  serviceKey: z.string().min(1),
  zones: z.number().int().min(1).max(16).optional(),
  minutes: z.number().int().min(15).max(720).optional(),
})

export const jevPickTime = defineHandler({
  name: "jev.pickTime",
  tech: { refs: (i) => [["property", i.propertyId]] },
  method: "POST",
  path: "/jev/pick-time",
  scope: "read",
  summary: "New job: the one open time Jev would choose for this address and service, among the times `schedule.findTime` answers, checked again with `schedule.check`. Null when Jev has no answer. Only reads.",
  input: Asked,
  output: z.object({ pick: Pick.extend({ id: z.string().describe("The `schedule.findTime` row's id.") }).nullable() }),
  async run(ctx, input) {
    if (!jevAvailable()) throw notAvailable()
    const place = input.propertyId ? { propertyId: input.propertyId } : { town: input.town }
    const check = ({ time }: { time: OpenTime }) =>
      callApi(ctx, scheduleCheck, { ...place, serviceKey: input.serviceKey, personId: time.personId, day: time.day, start: time.start, ...(input.minutes ? { durationMinutes: input.minutes } : {}) })
    const shown = shownTimes<OpenTime & { id: string }>()
    const started = Date.now()
    let rule: OpenTime | null = null
    const findTimes = {
      name: "find_times",
      description: "Lists open times for this job, at most 12, each with the minutes of driving it adds.",
      input: z.object({ sort: z.enum(["recommended", "soonest", "driving"]).describe("recommended weighs soon against driving; soonest is by date; driving is least added driving first.") }),
      async run({ sort }: { sort: "recommended" | "soonest" | "driving" }) {
        const out = await callApi(ctx, scheduleFindTime, { ...place, serviceKey: input.serviceKey, zones: input.zones, minutes: input.minutes, sort, limit: 12 })
        const own = out.rows.find((r) => r.recommended && !r.forced)
        if (own) rule = { ...own, added: own.addedMinutes }
        return { times: out.rows.filter((r) => !r.forced).map((r) => shown.show("job", { ...r, added: r.addedMinutes }, { engine_choice: r.recommended, ...(r.nextTo ? { next_to: r.nextTo } : {}) })) }
      },
    } as JevTool
    const answer = await runJev(ctx, {
      system: RULES,
      question: { today: today(ctx), task: "Choose the best time for one new job. Answer time null if none is open.", ...(input.town ? { town: input.town } : {}), service: input.serviceKey, ...(input.minutes ? { minutes: input.minutes } : {}) },
      tools: [findTimes, checkTool(shown as unknown as Shown, check)],
      answer: z.object({ time: z.string().nullable(), reason: z.string() }),
    })
    const found = answer?.time ? shown.get(answer.time) : undefined
    const chosen = answer && found && (await passes(() => check(found))) ? found : null
    // The rule's own time for the log, when nothing Jev read held it (it never looked, or looked at a list sorted another way). Only read.
    rule ??= await callApi(ctx, scheduleFindTime, { ...place, serviceKey: input.serviceKey, zones: input.zones, minutes: input.minutes, sort: "recommended", limit: 1 }).then(
      (out) => {
        const own = out.rows.find((r) => r.recommended && !r.forced)
        return own ? { ...own, added: own.addedMinutes } : null
      },
      () => null,
    )
    // "answered" is a usable choice: a time that failed a check, or was never offered, is not Jev agreeing with the rule
    await logSuggestions(ctx, started, [{ question: "time", propertyId: input.propertyId, serviceKey: input.serviceKey, town: input.town, answered: chosen !== null, rule, jev: chosen?.time ?? null }])
    if (!answer || !chosen || jevMode() === "shadow") return { pick: null }
    const { id, day, start, end, personId, personName, added } = chosen.time
    return { pick: { id, day, start, end, personId, personName, added, reason: reasonOf(answer.reason, chosen.time) } }
  },
})

export const jevPickDays = defineHandler({
  name: "jev.pickDays",
  tech: { refs: (i) => i.visitIds.map((id) => ["visit", id] as const) },
  method: "POST",
  path: "/jev/pick-days",
  scope: "read",
  summary: `Unscheduled: the day and time Jev would choose for each of up to ${MAX_JEV_VISITS} visits that have no day, among the days \`schedule.suggest\` answers, each checked again with \`schedule.check\`. A visit that has a day is never looked at. A visit Jev has no answer for is left out. Only reads.`,
  input: z.object({ visitIds: z.array(Id).min(1).max(MAX_JEV_VISITS) }),
  output: z.object({ picks: z.array(Pick.extend({ visitId: Id })) }),
  async run(ctx, input) {
    if (!jevAvailable()) throw notAvailable()
    const waiting = await withNoDay(ctx, input.visitIds)
    if (!waiting.length) return { picks: [] }
    const offered = (await callApi(ctx, scheduleSuggest, { visitIds: waiting.map((v) => v.id) })).visits
    // One time is no choice, and a visit whose Preference has no open time gets no recommendation from anyone: what is outside it is the person's call.
    const open = offered.filter((v) => v.days.length > 1 && !v.days.some((d) => d.outsidePreference))
    if (!open.length) return { picks: [] }
    const visits = labels("V")
    const started = Date.now()
    const shown = shownTimes<SuggestedDay>()
    const check = ({ time, scope }: { time: OpenTime; scope: string }) => callApi(ctx, scheduleCheck, { visitId: scope, personId: time.personId, day: time.day, start: time.start })
    const suggestTimes = {
      name: "suggest_times",
      description: "Lists the open days of these visits, at most five each, with one open time a day and the minutes of driving it adds.",
      input: z.object({ visits: z.array(z.string()).describe("Visit labels, such as V1.") }),
      async run({ visits: asked }: { visits: string[] }) {
        return {
          visits: asked.map((label) => {
            const row = open.find((v) => v.id === visits.idOf(label))
            if (!row) throw new ToolRefusal("There is no such visit.")
            return { visit: label, times: row.days.map((d) => shown.show(row.id, d, { engine_choice: d.best })) }
          }),
        }
      },
    } as JevTool
    const answer = await runJev(ctx, {
      system: RULES,
      question: {
        today: today(ctx),
        task: "Choose a time for each visit. Two visits can never share a person's time. Leave out a visit when the engine_choice is best.",
        visits: open.map((v) => {
          const { kind, town } = waiting.find((w) => w.id === v.id)!
          return { visit: visits.of(v.id), service: kind, town }
        }),
      },
      tools: [suggestTimes, checkTool(shown, check)],
      answer: z.object({ choices: z.array(z.object({ visit: z.string(), time: z.string(), reason: z.string() })) }),
    })
    const facts = (id: string) => waiting.find((w) => w.id === id)
    // A visit Jev left out kept the rule's time (that is what it is asked to do). A visit it chose for, whose choice was dropped, has no usable answer.
    const log = (picked: (OpenTime & { visitId: string })[], dropped: ReadonlySet<string> = new Set()) =>
      logSuggestions(
        ctx,
        started,
        open.map((v) => ({ question: "day" as const, visitId: v.id, serviceKey: facts(v.id)?.kind, town: facts(v.id)?.town, answered: Boolean(answer) && !dropped.has(v.id), rule: v.days.find((d) => d.best) ?? null, jev: picked.find((p) => p.visitId === v.id) ?? null })),
      )
    if (!answer) {
      await log([])
      return { picks: [] }
    }

    // Every visit starts from the engine's own time, which never clash; a choice is taken only when it is clear of all the others.
    const final = new Map<string, OpenTime>(offered.flatMap((v) => v.days.filter((d) => d.best).map((d) => [v.id, d] as const)))
    // somebody may have given a visit a day while Jev was thinking
    const still = new Set((await withNoDay(ctx, open.map((v) => v.id))).map((v) => v.id))
    const picks: (z.infer<typeof Pick> & { visitId: string })[] = []
    for (const choice of answer.choices) {
      const visitId = visits.idOf(choice.visit)
      const found = shown.get(choice.time)
      if (!visitId || !found || found.scope !== visitId || !still.has(visitId) || picks.some((p) => p.visitId === visitId)) continue
      if ([...final].some(([id, other]) => id !== visitId && clash(found.time, other))) continue
      if (!(await passes(() => check(found)))) continue
      final.set(visitId, found.time)
      const { day, start, end, personId, personName, added } = found.time
      picks.push({ visitId, day, start, end, personId, personName, added, reason: reasonOf(choice.reason, found.time) })
    }
    const chosenFor = answer.choices.map((c) => visits.idOf(c.visit)).filter((id): id is string => Boolean(id))
    await log(picks, new Set(chosenFor.filter((id) => !picks.some((p) => p.visitId === id))))
    return { picks: jevMode() === "shadow" ? [] : picks }
  },
})

/** The visits of these that have no day, in the order asked. Jev is for these only; the engine's `schedule.suggest` also answers for a visit that has a day, so the line is drawn here. */
async function withNoDay(ctx: Ctx, ids: string[]) {
  const rows = await ctx.db
    .select({ id: s.visit.id, kind: s.visit.kind, town: s.property.town })
    .from(s.visit)
    .innerJoin(s.property, eq(s.property.id, s.visit.propertyId))
    .where(and(eq(s.visit.organizationId, ctx.organizationId), inArray(s.visit.id, ids), eq(s.visit.status, "unscheduled"), isNull(s.visit.scheduledOn)))
  return [...new Set(ids)].flatMap((id) => rows.find((r) => r.id === id) ?? [])
}

/** Minutes kept clear between two proposed times, as `schedule.suggest` keeps. */
const PAD = 15
const minutesOf = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))
const clash = (a: OpenTime, b: OpenTime): boolean =>
  a.personId === b.personId && a.day === b.day && minutesOf(a.start) < minutesOf(b.end) + PAD && minutesOf(b.start) < minutesOf(a.end) + PAD
