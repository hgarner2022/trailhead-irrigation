"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { ScheduleStage } from "./design/ScheduleStage"
import { createWorldStore } from "./design/schedule-world-store"
import { protoStateOf, type ProtoState, type Target } from "./design/schedule-prototype-model"
import { useScheduleProto } from "./design/use-schedule-prototype"
import { jobUrl } from "@/lib/admin/links"
import { scheduleWorldOf } from "@/lib/admin/schedule-live"
import { initialRecord } from "@/lib/admin/record-url"
import { TIME_ZONE } from "@/lib/admin/format"
import { dayOf } from "@/lib/admin/calendar"
import type { AdminData } from "@/lib/admin/types"
import { askJevDays, JEV_VISITS, withJevDays, type AskJevDays, type JevDay } from "@/lib/admin/jev"
import type { OffersByVisit } from "@/lib/admin/schedule-offers"
import type { JobActions } from "./job-actions-types"
import type { TimeOffActions } from "./action-types"
import { ScheduleTimeOff, type TimeOffTarget } from "./ScheduleTimeOff"
import { Notice } from "@/components/blocks/Notice"
import type { VisitActions } from "./visit-actions-types"
import type { DayActions } from "./day-actions-types"
import { hhmm, liveStore } from "./live-schedule-effects"
import { NewJob } from "./NewJob"
import { RecordHost, useOpenVisit } from "./RecordHost"
import { NotifyMoveDialog } from "./NotifyMoveDialog"
import { SchedulePeekMore } from "./SchedulePeekMore"

// Where Ryan lives in season: the reviewed Schedule (`ScheduleStage`, the one Week, Day, Month and List screen of Storybook's "Schedule prototype") on the app's own data
// (docs/DESIGN.md "Schedule calendar", the live Schedule). `scheduleWorldOf` turns the data into the calendar's world; the prototype's hook runs it; `liveStore` sends each change to the API
// through the visit actions, and puts a refused one back with the API's words. A click on a block opens its peek (Edit, Mark complete, Open job); Mark complete opens the visit panel, Open job goes to the
// job's page. What the API texts about on its own (a booked time, a chosen time) opens the Move dialog; nothing texts a customer unless a button that says so is pressed. Client component: the view,
// the day and the moves are state; the route's page.tsx supplies `data` and `today`.

export type ScheduleView = "week" | "day" | "month" | "list"

export interface ScheduleScreenProps {
  data: AdminData
  /** ISO datetime the calendar's today, the now line and the List are read from */
  today: string
  /** the view open on first render: `?view=` (and `?day=`) on the page, or the catalog; without one a phone opens on the day and a laptop on the week */
  defaultTab?: ScheduleView
  /** a day (yyyy-mm-dd) to open on, from `?day=` or `?week=`; the week follows it */
  defaultDay?: string
  /** a Monday (yyyy-mm-dd) to open the week on, from `?week=` */
  defaultWeek?: string
  /** kept for the callers that still pass it: a record in the address opens in the panel, and a block opens its peek */
  defaultSelectedId?: string
  /** the record whose panel is open on first render: `?visit=`, `?job=` or `?customer=` in the address, or the catalog */
  defaultVisitId?: string
  defaultJobId?: string
  defaultCustomerId?: string
  /** the List view's filters: only this job's visits (`?forJob=`) and the chips Home's money line links with */
  forJob?: string
  defaultFilters?: { column: string; values: string[] }[]
  /** a tech who may Mark complete and take the money */
  canCollect?: boolean
  /** a tech reads the week and changes nothing */
  readOnly?: boolean
  /** a tech: the one person whose visits are theirs to move (null: none, a tech with no person row). Every other block is drawn locked, with no drag and no resize handle. Absent for the office */
  ownPersonId?: string | null
  /** the visit panel a block opens, the move, the length and the texts; server actions in the app. Without them (the catalog) a change stays on the calendar */
  visitActions?: VisitActions
  /** the job panel and the customer panel, for a record opened from a visit */
  jobActions?: JobActions
  /** a person's time off, set from their name or their band: add and remove, server actions in the app. Without them (the catalog) a name is plain text */
  timeOffActions?: TimeOffActions
  /** the Day view's menu (Close this day, Open this day, Move this day's visits): server actions in the app, handed to an admin only. Without them there is no menu */
  dayActions?: DayActions
  /** Jev is on (docs/JEV.md): it may choose which of the engine's days an Unscheduled row recommends. A function is the catalog's pretend Jev */
  jev?: true | AskJevDays
}

/** The Schedule with the visit panel: a record in the address opens over the calendar. */
export function ScheduleScreen(props: ScheduleScreenProps) {
  return (
    <RecordHost
      data={props.data}
      today={props.today}
      readOnly={props.readOnly}
      canCollect={props.canCollect}
      visitActions={props.visitActions}
      jobActions={props.jobActions}
      initial={initialRecord({ visitId: props.defaultVisitId, jobId: props.defaultJobId, customerId: props.defaultCustomerId })}
    >
      <ScheduleBody {...props} />
    </RecordHost>
  )
}

function ScheduleBody({ data, today, defaultTab, defaultDay, defaultWeek, forJob, defaultFilters, readOnly = false, canCollect, ownPersonId, visitActions, jobActions, timeOffActions, dayActions, jev }: ScheduleScreenProps) {
  const router = useRouter()
  const openVisit = useOpenVisit()
  const world = useMemo(() => scheduleWorldOf(data, today), [data, today])
  const [base] = useState(() => createWorldStore(() => protoStateOf(world)))
  // the app's data was read again (after any action): the calendar follows it, and the toast and its Undo stay
  useEffect(() => {
    base.update((s) => ({ ...protoStateOf(world), toast: s.toast, seq: s.seq, notify: s.notify }))
  }, [base, world])
  const dataRef = useRef(data)
  useEffect(() => { dataRef.current = data })
  const store = useMemo(() => (visitActions ? liveStore(base, { actions: visitActions, day: dayActions }) : base), [base, visitActions, dayActions])
  /** New job is open; `day` is the day it was asked from (the Day view, an empty slot on the clock) */
  const [job, setJob] = useState<{ day?: string } | null>(null)
  const [texting, setTexting] = useState<string | null>(null)
  /** Time off is open for this person and day (a saved band: `offId`), and what the last Add or Remove said */
  const [off, setOff] = useState<TimeOffTarget | null>(null)
  const [said, setSaid] = useState<{ tone: "info" | "warning" | "error"; text: string } | null>(null)

  // The server's offer rule (`schedule.suggest`) is read after the page has drawn, for the Unscheduled rows when the panel opens and for a visit when its Schedule dialog opens, each once until the data is read again.
  // While it loads, and when it fails, nothing is suggested.
  const [offers, setOffers] = useState<OffersByVisit>({})
  const asked = useRef<{ world: unknown; ids: Set<string> }>({ world, ids: new Set() })
  const suggest = visitActions?.suggest
  // Jev is asked after the engine's lines are drawn, once for the same visits with the same offers (the page's data is read again after every action, and most of those change neither).
  const [jevDays, setJevDays] = useState<JevDay[]>([])
  const jevAsked = useRef(new Map<string, Promise<JevDay[]>>())
  const askDays = jev === true ? askJevDays : jev
  const askOffers = useCallback(
    (ids: string[]) => {
      if (!suggest) return
      if (asked.current.world !== world) asked.current = { world, ids: new Set() }
      const fresh = ids.filter((id) => !asked.current.ids.has(id)).slice(0, 50)
      if (!fresh.length) return
      for (const id of fresh) asked.current.ids.add(id)
      void suggest(fresh).then((out) => {
        if (!out.ok) return
        setOffers((o) => ({ ...o, ...out.data }))
        if (!askDays) return
        // only visits with no day (the dialog also asks for one being moved) and a choice to make
        const waiting = fresh.filter((id) => (out.data[id]?.length ?? 0) > 1 && dataRef.current.visits.some((v) => v.id === id && !v.startAt)).slice(0, JEV_VISITS)
        if (!waiting.length) return
        const key = JSON.stringify(waiting.map((id) => [id, out.data[id]]))
        const answer = jevAsked.current.get(key) ?? askDays(waiting)
        jevAsked.current.set(key, answer)
        void answer.then((picks) => setJevDays((d) => [...d.filter((x) => !waiting.includes(x.visitId)), ...picks]))
      })
    },
    [suggest, world, askDays],
  )

  const marked = useMemo(() => (jevDays.length ? withJevDays(offers, jevDays) : offers), [offers, jevDays])

  const p = useScheduleProto({
    world,
    store,
    // the week on first render, so the server's page and the browser's first paint agree; a phone moves to the day just after (below)
    view: defaultTab ?? "week",
    day: defaultDay ?? defaultWeek,
    address: true,
    dayTools: Boolean(visitActions && dayActions) && !readOnly,
    listData: data,
    listToday: today,
    forJob,
    listFilters: defaultFilters,
    live: {
      readOnly,
      dropOpensDialog: true,
      onMarkDone: (id) => openVisit?.(id),
      // the peek's More: the visit panel's own actions and dialogs for that visit (Send a text, On my way, Not complete, Cancel visit or job)
      peekMore: (id) => <SchedulePeekMore data={data} today={today} visitId={id} readOnly={readOnly} canCollect={canCollect} actions={visitActions} cancelJob={jobActions?.cancelJob} onOpenVisit={(v) => openVisit?.(v)} />,
      offers: suggest ? marked : undefined,
      askOffers: suggest ? askOffers : undefined,
      // What a drop breaks is the SERVER's answer (`schedule.check`), asked before the move is made, so "Move anyway?" and the move's own outcome never disagree
      check: visitActions?.checkMove
        ? async (id: string, to: Target, minutes: number) => {
            const out = await visitActions.checkMove!(id, { day: to.day, personId: to.personId, start: hhmm(to.start), minutes })
            return out.ok ? out.data : null
          }
        : undefined,
      // a tech moves only their own work
      lockedFor: ownPersonId === undefined ? undefined : (personId: string) => personId !== ownPersonId,
    },
    onNewJob: readOnly ? undefined : (day) => setJob({ day }),
    onOpenJob: (id) => {
      const jobId = dataRef.current.visits.find((v) => v.id === id)?.jobId
      if (jobId) router.push(jobUrl(jobId))
      else openVisit?.(id)
    },
    onOpenSettings: () => router.push("/admin/settings"),
    // an admin sets anyone's time off from their name or band, a tech only their own (the API refuses the rest in any case)
    timeOffFor:
      timeOffActions && !readOnly
        ? { may: (personId: string) => ownPersonId === undefined || personId === ownPersonId, open: (t: TimeOffTarget) => { setSaid(null); setOff(t) } }
        : undefined,
  })
  // a phone opens on the day when the address names no view
  const { setView } = p
  useEffect(() => {
    if (!defaultTab && !defaultDay && !defaultWeek && window.matchMedia("(max-width: 767px)").matches) setView("day")
  }, [defaultTab, defaultDay, defaultWeek, setView])

  const texted = texting ? data.visits.find((v) => v.id === texting) : undefined
  const client = texted ? data.clients.find((c) => c.id === texted.clientId) : undefined
  return (
    <>
      {said && <Notice as="p" role="status" tone={said.tone} className="mb-3">{said.text}</Notice>}
      <ScheduleStage p={p} onNotify={visitActions ? (ids) => setTexting(ids[0] ?? null) : undefined} />
      {/* Notify the customer opens the message already written (the date-moved words, the new day and time, the visit's link), editable, then Send */}
      {texted && <NotifyMoveDialog key={texted.id} visitId={texted.id} who={client?.firstName ?? texted.clientName.split(" ")[0] ?? "the customer"} actions={visitActions} open onOpenChange={(o) => !o && setTexting(null)} />}
      {off && timeOffActions && <ScheduleTimeOff key={`${off.personId}-${off.day}-${off.offId ?? "new"}`} asks={ownPersonId !== undefined} target={off} people={p.people} data={data} today={today} actions={timeOffActions} onClose={() => setOff(null)} onSaid={setSaid} />}
      {!readOnly && <NewJob data={data} today={today} open={job !== null} onOpenChange={(o) => !o && setJob(null)} actions={visitActions} day={job?.day} />}
    </>
  )
}
