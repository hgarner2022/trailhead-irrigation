"use client"

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { useCalendarKeys } from "@/components/blocks/use-calendar-keys"
import { useMedia } from "@/components/blocks/use-media"
import type { ExternalDrop, MoveEvent, ResizeEvent } from "@/components/blocks/time-grid-types"
import type { Opening, UnscheduledJob } from "@/components/blocks/scheduler-panels-types"
import { FOLD_AFTER_DAYS } from "@/components/blocks/unscheduled-worklist-model"
import type { MoneyOf } from "./schedule-admin-data"
import { bestTimesFor, suggestionFor } from "./schedule-best-times"
import { openingsOfOffers, suggestionOfOffers, type OffersByVisit } from "@/lib/admin/schedule-offers"
import { metaOfJob, placementProblems, protoStateOf, visitOfJob, type Action, type ProtoState, type ProtoStateInit, type ProtoWorld, type Target } from "./schedule-prototype-model"
import { shift, type View } from "./schedule-prototype-view"
import { createWorldStore, useWorldState, type WorldStore } from "./schedule-world-store"
import type { ScheduleResult } from "./ScheduleDialog"
import { startFromWords } from "./schedule-clock"
import { setQueryInUrl } from "@/lib/admin/record-url"
import { weekOf } from "@/lib/admin/calendar"
import type { AdminData } from "@/lib/admin/types"

// The Schedule prototype's one hook: the calendar's data in a store (the walkthrough holds one for the session, a story makes its own), and state for what is open (the view and
// day, the two panels, the dialogs). Every route that moves a visit (drag, resize, the keyboard, a row dropped from Unscheduled, Edit) ends in
// `commit` or `schedule`: no problem with the place and it goes through; a problem opens "Move anyway?" first. A click on a block opens the peek (`peekId`); its Open job goes to
// `onOpenJob` (the job page). Nothing is sent.

export type Dialog =
  | { kind: "confirm"; action: Action; problems: string[] }
  /** the one Schedule dialog: for a visit on the calendar (Move) or a job with no day (Schedule, from a row, with the row's suggestion picked) */
  | { kind: "schedule"; id: string; job: boolean; pickId?: string }
  /** Order the day for one person's day (Day view) */

export interface ProtoInitial {
  view?: View
  day?: string; /** the Day view's menu, Close this day and Move this day's visits (docs/plans/2027-01-01-close-a-day-research.md); the live page sets it for an admin */ dayTools?: boolean
  panels?: { unscheduled?: boolean; map?: boolean }
  selectedId?: string
  dialog?: Dialog
  /** the calendar's world: the walkthrough's or the standalone fixtures (`SchedulePrototype` supplies it), or the app's own (`scheduleWorldOf`) */
  world?: ProtoWorld
  /** the walkthrough keeps one store for the whole session so a job page's Schedule and Move reach the same calendar; a story makes its own */
  store?: WorldStore
  /** story overrides of the starting state */
  state?: ProtoStateInit
  /** a block was pressed: open that job's page with the visit in focus */
  onOpenJob?: (jobId: string, visitId: string) => void
  /** the header's New job */
  onNewJob?: (day?: string) => void
  /** a time off band was pressed: Settings, People */
  onOpenSettings?: () => void
  /** the live Schedule: time off set from a person's name or their band. `may` says whose (an admin: everyone's; a tech: their own), `open` opens the Time off dialog for that person on that day (`offId`: the saved day to edit). Takes the place of `onOpenSettings` */
  timeOffFor?: { may: (personId: string) => boolean; open: (target: { personId: string; day: string; offId?: string }) => void }
  /** the view, day and panels as they change, so a screen that unmounts (a job page opened from a block) can open again as it was left */
  onState?: (s: { view: View; day: string; panels: { unscheduled: boolean; map: boolean }; hidden: string[] }) => void
  /** the people hidden from the view when it opens (the walkthrough remembers them; else this browser's last choice) */
  hidden?: string[]
  /** what a visit is worth and what was paid, for the List; the walkthrough reads its Jobs rows */
  moneyOf?: MoneyOf
  /** toast seconds: 0 keeps it up (the stories); the prototype closes it after 10, or 4 with no action */
  toastSeconds?: number
  /** the live Schedule (`ScheduleScreen`): the same screen over the app's data, with what the API refuses taken out of the prototype's quick moves */
  live?: LiveHooks
  /** the List reads the app's own data (every column, the real money) instead of the calendar's; `forJob` and `listFilters` are the address's */
  listData?: AdminData
  /** the ISO instant the List reads "today" from */
  listToday?: string
  forJob?: string
  listFilters?: { column: string; values: string[] }[]
  /** the note for a day outside a service's dates (the walkthrough's Settings); the live page has none yet */
  outside?: (kind: string, day: string) => string | null
  /** stories: how the Unscheduled worklist opens (its grouping and filters) */
  worklist?: { groupBy?: "preference" | "town"; filters?: { service?: string[]; town?: string[]; preference?: string[]; query?: string } }
  /** the view and day are kept in the address (`?view=`, `?day=`, `?week=`) and follow the browser's Back */
  address?: boolean
}

/** What the live page changes about the prototype's moves (docs/DESIGN.md, "Schedule calendar"). */
export interface LiveHooks {
  /** A move the API would text about on its own (a booked time, or a time somebody chose) is never made quietly here: this opens the Move dialog and answers true. */
  takeMove?: (id: string, to: Target) => boolean
  /** A visit dropped from Unscheduled opens the Schedule dialog on its row (the day and time are chosen there and the person says whether to tell the customer) instead of being placed at the drop. */
  dropOpensDialog?: boolean
  /** the screen reads and changes nothing: no New job, no Edit, a drag or a drop does nothing */
  readOnly?: boolean
  /** Whose visits may be moved: a tech's own only (docs/ROLES.md); a block of anyone else is drawn locked, with no drag and no resize handle, so a drag that could not work cannot be started. Absent: everyone's */
  lockedFor?: (personId: string) => boolean
  /** What putting this visit on this person's day (a start, or Any time) breaks, in the SERVER's words (`schedule.check`), asked before a move is made so the "Move anyway?" warning and the move's own outcome can never disagree. Null when the server could not be asked: the move is then tried and the server decides. Without it (the stories) the browser's own engine warns */
  check?: (id: string, to: Target, minutes: number) => Promise<string[] | null>
  /** Mark complete opens the visit panel (the reviewed flow: Mark complete, then how it is paid) */
  onMarkDone?: (id: string) => void
  /** the days the server's offer rule gives each visit (`schedule.suggest`), by visit id, read after the page has drawn. They are the only suggestions and the only "Recommended" time the live page shows; the calendar still lets the office pick any day and time */
  offers?: OffersByVisit
  /** ask for the offers of these visits: the Unscheduled rows when the panel is open, a visit when its Schedule dialog opens. The host asks each only once until its data is read again */
  askOffers?: (ids: string[]) => void
  /** the rest of the visit's actions, drawn after the peek's own buttons (the live page: the visit panel's More and its cancel) */
  peekMore?: (id: string) => ReactNode
}

const HIDDEN_KEY = "trailhead.schedule.hidden"
/** This browser's last choice, kept to the people that exist; storage can throw (a private window), so it is wrapped. */
function storedHidden(people: ProtoWorld["people"]): string[] {
  try {
    const v: unknown = JSON.parse(window.localStorage.getItem(HIDDEN_KEY) ?? "[]")
    return Array.isArray(v) ? v.filter((id): id is string => typeof id === "string" && people.some((p) => p.id === id)) : []
  } catch {
    return []
  }
}

export const personIdOf = (people: ProtoWorld["people"], name: string) => people.find((p) => p.name === name)?.id

/** A Season Pass visit whose season opens more than a month from today: it gets no Recommended time yet (the Schedule dialog asks when it opens). */
const isFar = (j: UnscheduledJob, today: string) => Boolean(j.preference) && (Date.parse(j.preference!.opens) - Date.parse(today)) / 86_400_000 > FOLD_AFTER_DAYS

export function useScheduleProto(init: ProtoInitial & { world: ProtoWorld }) {
  const { world } = init
  const [store] = useState<WorldStore>(() => init.store ?? createWorldStore(() => protoStateOf(world, init.state)))
  const state = useWorldState(store)
  const dispatch = store.dispatch
  const [view, setView] = useState<View>(init.view ?? (typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches ? "day" : "week"))  // a phone opens on the day: "what is my day"
  const [day, setDay] = useState(init.day ?? world.today)
  const [panels, setPanels] = useState({ unscheduled: init.panels?.unscheduled ?? false, map: init.panels?.map ?? false })
  const [mapPick, setMapPick] = useState<string | null>(null)
  const [hoverId, setHoverId] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState<string | undefined>(init.selectedId)
  const [dialog, setDialog] = useState<Dialog | null>(init.dialog ?? null)
  const wide = useMedia("(min-width: 1280px)")
  /** the visit peek is a floating card from 768 and a full-height sheet only on a phone */
  const peekFloats = useMedia("(min-width: 768px)")
  const [hidden, setHidden] = useState<string[]>(() => { const h = init.hidden ?? storedHidden(world.people); return h.length >= world.people.length ? [] : h })

  const { onState, address } = init
  useEffect(() => {
    if (!address) return
    setQueryInUrl({ view: view === "week" ? undefined : view, day: view === "day" || view === "month" ? day : undefined, week: view === "week" ? weekOf(day, "America/Denver") : undefined })
  }, [address, view, day])
  useEffect(() => {
    if (!address) return
    const valid = (v: string | null) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : undefined)
    const follow = () => {
      const q = new URLSearchParams(window.location.search)
      const named = q.get("view")
      const d = valid(q.get("day"))
      const w = valid(q.get("week"))
      setView(named === "list" || named === "day" || named === "month" ? named : d ? "day" : "week")
      if (d) setDay(d)
      else if (w) setDay(w)
    }
    window.addEventListener("popstate", follow)
    return () => window.removeEventListener("popstate", follow)
  }, [address])
  useEffect(() => onState?.({ view, day, panels, hidden }), [onState, view, day, panels, hidden])
  const { people, today } = world
  // who can be given a visit: someone off the schedule keeps the column of the visits they still hold and is never offered or suggested
  const givable = useMemo(() => (world.former?.length ? people.filter((p) => !world.former!.includes(p.id)) : people), [people, world.former])
  // who is shown: hiding is a view, not a rule, so the best times and suggestions below still read `people`; at least one person always stays on
  const shown = useMemo(() => (people.filter((p) => !hidden.includes(p.id)).length ? people.filter((p) => !hidden.includes(p.id)) : people), [people, hidden])
  const togglePerson = (id: string) =>
    setHidden((h) => {
      const next = h.includes(id) ? h.filter((x) => x !== id) : people.length - h.length > 1 ? [...h, id] : h
      try { window.localStorage.setItem(HIDDEN_KEY, JSON.stringify(next)) } catch { /* a private window keeps it for the session only */ }
      return next
    })
  const keys = useCalendarKeys({ onView: (v) => changeView(v), onToday: () => setDay(today), onNext: () => setDay((d) => shift(view, d, 1)), onPrev: () => setDay((d) => shift(view, d, -1)) })

  // a place that breaks a rule asks first; one that breaks none goes through
  const liveCheck = init.live?.check
  const commit = useCallback((action: Action, place: Parameters<typeof placementProblems>[2]) => {
    // The live page asks the server what the place breaks (one set of words); the stories ask the browser's engine
    if (liveCheck && action.type !== "resize") {
      void liveCheck(place.id, { day: place.day, personId: place.personId, start: place.start }, place.minutes).then((problems) => {
        if (problems && problems.length) setDialog({ kind: "confirm", action, problems })
        else dispatch(action)
      })
      return
    }
    const problems = liveCheck ? [] : placementProblems(state, people, place)
    if (problems.length) setDialog({ kind: "confirm", action, problems })
    else dispatch(action)
  }, [state, people, dispatch, liveCheck])

  const minutesOf = (id: string) => state.visits.find((b) => b.id === id)?.minutes ?? 60
  const move = (id: string, to: Target) => {
    if (init.live?.readOnly) return
    if (init.live?.takeMove?.(id, to)) return
    commit({ type: "move", id, to }, { id, ...to, minutes: minutesOf(id) })
  }
  const onMove = (m: MoveEvent) => move(m.id, { day: m.day, personId: m.personId, start: m.start })
  const onResize = (r: ResizeEvent) => {
    if (init.live?.readOnly) return
    const b = state.visits.find((x) => x.id === r.id)
    if (b) commit({ type: "resize", id: r.id, minutes: r.minutes }, { id: r.id, day: b.day, personId: b.personId, start: b.start, minutes: r.minutes })
  }
  const onDropExternal = (d: ExternalDrop) => {
    const job = state.unscheduled.find((j) => j.id === d.id)
    if (init.live?.readOnly) return
    if (job && init.live?.dropOpensDialog) return setDialog({ kind: "schedule", id: job.id, job: true, pickId: jobsRef.current.find((j) => j.id === job.id)?.pickId })
    if (job) commit({ type: "place", jobId: job.id, to: { day: d.day, personId: d.personId, start: d.start } }, { id: job.id, day: d.day, personId: d.personId, start: d.start, minutes: job.minutes, town: job.town, kind: job.kind, point: typeof job.lat === "number" && typeof job.lng === "number" ? { lat: job.lat, lng: job.lng } : null })
  }
  /** a click or Enter on a block opens the peek; another block swaps its content; Esc or Close shuts it */
  const onSelect = (id: string) => (setSelectedId(id), wide || setPanels({ unscheduled: false, map: false }))
  const closePeek = () => setSelectedId(undefined)
  const openJob = (id: string) => init.onOpenJob?.(id, id)
  /** Mark complete: the walkthrough's visits have a job page with the reviewed flow (Completed on, then How is this paid?), so it opens there; a standalone Schedule marks it in place */
  const markDone = (id: string) => {
    // the visit's own panel takes over from the peek: one record at a time
    if (init.live?.onMarkDone) return (setSelectedId(undefined), init.live.onMarkDone(id))
    return init.onOpenJob ? init.onOpenJob(id, id) : dispatch({ type: "mark-done", id })
  }

  // the map is one day: opening it shows the Day view, closing it goes back to the view before, and choosing a view closes it
  const before = useRef<View | null>(null)
  const setPanel = (k: "unscheduled" | "map", open: boolean) => {
    if (k === "map" && open && view !== "day") (before.current = view, setView("day"))
    else if (k === "map" && !open && before.current) (setView(before.current), (before.current = null))
    setPanels((p) => (wide ? { ...p, [k]: open } : { unscheduled: k === "unscheduled" && open, map: k === "map" && open }))
  }
  const changeView = (v: View) => ((before.current = null), setView(v), v !== "day" && setPanels((p) => ({ ...p, map: false })))
  const togglePanel = (k: "unscheduled" | "map") => setPanel(k, !panels[k])
  const openDay = (d: string) => { setDay(d); changeView("day") }
  const notify = (ids: string[]) => dispatch({ type: "ask-notify", ids })

  /** the best times for a job with no day or a visit being moved, over the calendar as it stands */
  const bestFor = useCallback((s: Omit<Parameters<typeof bestTimesFor>[0], "state" | "people" | "today">) => {
    const best = bestTimesFor({ state, people: givable, today, outside: init.outside, cutoffDays: world.cutoffDays, ...s })
    if (!init.live) return best
    // The live page ranks nothing itself (the prototype's engine does not know a service's dates or the API's offer rule): the rows are the server's offered days, only to mark the dots, preselect the
    // rule's own day in the dialog and mark its start Recommended. The calendar stays free: every day and every half hour may be picked.
    const offered = init.live.offers?.[s.offerId ?? s.excludeId ?? ""] ?? []
    const rows = openingsOfOffers(offered, people)
    // a Preference none of whose days has an open time: the server answered the season's open days instead, and the dialog says so
    return { ...best, free: true, rows, preferFull: offered.some((d) => d.outsidePreference), forced: [], dayRows: () => ({ rows: [], forced: [] }), initialPickId: rows.some((r) => r.id === s.initialPickId) ? s.initialPickId : undefined }
  }, [state, givable, people, today, init.outside, init.live, world.cutoffDays])

  /** the Unscheduled rows with their one suggested line: the prototype's own on its fixture world, the server's rule on the live page (none until it answers, none when it has no open day) */
  const jobs: (UnscheduledJob & { pickId?: string; pick?: Opening })[] = useMemo(() => {
    if (init.live) return state.unscheduled.map((j) => { const offered = init.live!.offers?.[j.id]; const s = suggestionOfOffers(offered, people); return { ...j, suggestion: s?.words, pickId: s?.rowId, pick: s ? openingsOfOffers(offered ?? [], people).find((r) => r.id === s.rowId) : undefined } })
    // The prototype recommends one time per row and never the same time twice: the rows are read in the list's order (Preference, town, name) and each takes its time on a calendar that already
    // holds the times recommended above it, so a town's rows fill a day side by side. Inside the Preference's days where it has one. A season that is still far off gets none yet.
    const order = [...state.unscheduled].filter((j) => !isFar(j, today)).sort((a, b) => (a.preference?.from ?? "").localeCompare(b.preference?.from ?? "") || a.town.localeCompare(b.town) || a.customer.localeCompare(b.customer))
    const found = new Map<string, NonNullable<ReturnType<typeof suggestionFor>>>()
    let visits = state.visits
    const meta = { ...state.meta }
    for (const j of order) {
      const s = suggestionFor(j, { state: { visits, timeOff: state.timeOff, meta }, people, today, outside: init.outside, prefer: j.preference })
      if (!s) continue
      found.set(j.id, s)
      const personId = people.find((x) => x.name === s.row.personName)?.id
      if (!personId) continue
      const [h, m] = s.row.start.split(":").map(Number) as [number, number]
      visits = [...visits, visitOfJob(j, { day: s.row.day, personId, start: h * 60 + m })]
      meta[j.id] = metaOfJob(j)
    }
    return state.unscheduled.map((j) => ({ ...j, suggestion: found.get(j.id)?.words, pickId: found.get(j.id)?.rowId, pick: found.get(j.id)?.row }))
  }, [state, people, today, init.outside, init.live])
  const jobsRef = useRef(jobs)
  useEffect(() => { jobsRef.current = jobs })

  // the live page reads the server's offers after it has drawn: the Unscheduled rows once the panel is open, a visit when its Schedule dialog opens
  const askOffers = init.live?.askOffers
  // In the list's own order (Preference, town, name), because one answer never recommends the same time twice and the rows asked first take their times first. A season still far off is not asked
  // about: its group is folded and its rows show no time yet.
  const waitingIds = useMemo(
    () => state.unscheduled.filter((j) => !isFar(j, today)).sort((a, b) => (a.preference?.from ?? "").localeCompare(b.preference?.from ?? "") || a.town.localeCompare(b.town) || a.customer.localeCompare(b.customer)).map((j) => j.id).join("|"),
    [state.unscheduled, today],
  )
  useEffect(() => {
    if (askOffers && panels.unscheduled && waitingIds) askOffers(waitingIds.split("|"))
  }, [askOffers, panels.unscheduled, waitingIds])
  const askedFor = dialog?.kind === "schedule" ? dialog.id : undefined
  useEffect(() => {
    if (askOffers && askedFor) askOffers([askedFor])
  }, [askOffers, askedFor])

  /** the Schedule dialog was confirmed: Schedule and notify (the customer is told) or without notifying */
  const schedule = (d: Extract<Dialog, { kind: "schedule" }>, r: ScheduleResult) => {
    const personId = personIdOf(people, r.person)
    if (!personId || !r.dayIso) return
    const to: Target = { day: r.dayIso, personId, start: startFromWords(r.time) }
    const action: Action = d.job ? { type: "place", jobId: d.id, to, notified: r.notify, minutes: r.minutes } : { type: "move", id: d.id, to, notified: r.notify, minutes: r.minutes }
    // on the live page the server's check comes first, here too: the dialog never books over a rule without the warning
    if (liveCheck) commit(action, { id: d.id, ...to, minutes: r.minutes ?? (d.job ? state.unscheduled.find((j) => j.id === d.id)?.minutes : minutesOf(d.id)) ?? 60 })
    else dispatch(action)
    // on a phone the full-screen peek would cover the result and hold the toast back, so it closes when the change is saved
    if (!peekFloats) setSelectedId(undefined)
  }

  return {
    shown, hidden, togglePerson, mapPick, setMapPick,
    state, store, dispatch, people, wide, peekFloats, view, setView: changeView, day, setDay, panels, setPanel, togglePanel, hoverId, setHoverId, selectedId, setSelectedId, dialog, setDialog,
    moneyOf: init.moneyOf, live: init.live, listData: init.listData, listToday: init.listToday, forJob: init.forJob, listFilters: init.listFilters, keys, openDay, notify, now: world.now, today, cutoffDays: world.cutoffDays, toastSeconds: init.toastSeconds, jobs, bestFor, schedule,
    worklistInit: init.worklist, dayTools: init.dayTools === true, dayCheck: liveCheck,
    /** from 1280 the open map takes the calendar's place, at the calendar's size; below it the map is its own sheet */
    mapLarge: wide && panels.map,
    commit, move, onMove, onResize, onDropExternal, onSelect, closePeek, openJob, markDone, onNewJob: init.onNewJob, onOpenSettings: init.onOpenSettings, timeOffFor: init.timeOffFor,
  }
}

export type Proto = ReturnType<typeof useScheduleProto>
export type { ProtoState }
