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
import type { OffersByVisit } from "@/lib/admin/schedule-offers"
import type { JobActions } from "./job-actions-types"
import type { VisitActions } from "./visit-actions-types"
import { hhmm, liveStore, needsMoveDialog } from "./live-schedule-effects"
import { NewJob } from "./NewJob"
import { RecordHost, useOpenVisit } from "./RecordHost"
import { MoveDialog } from "./VisitMove"
import { TextDialog } from "./VisitEditText"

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
  /** the visit panel a block opens, the move, the length and the texts; server actions in the app. Without them (the catalog) a change stays on the calendar */
  visitActions?: VisitActions
  /** the job panel and the customer panel, for a record opened from a visit */
  jobActions?: JobActions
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

/** A move the Move dialog is making: where a drop on the clock landed. */
interface MoveAsk { visitId: string; day: string; personId: string; time: string }

function ScheduleBody({ data, today, defaultTab, defaultDay, defaultWeek, forJob, defaultFilters, readOnly = false, visitActions }: ScheduleScreenProps) {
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
  const store = useMemo(() => (visitActions ? liveStore(base, { actions: visitActions, refresh: () => router.refresh() }) : base), [base, visitActions, router])
  /** New job is open; `day` is the day it was asked from (the Day view, an empty slot on the clock) */
  const [job, setJob] = useState<{ day?: string } | null>(null)
  const [moveAsk, setMoveAsk] = useState<MoveAsk | null>(null)
  const [texting, setTexting] = useState<string | null>(null)

  // The server's offer rule (`schedule.suggest`) is read after the page has drawn, for the Unscheduled rows when the panel opens and for a visit when its Schedule dialog opens, each once until the data is read again.
  // While it loads, and when it fails, nothing is suggested.
  const [offers, setOffers] = useState<OffersByVisit>({})
  const asked = useRef<{ world: unknown; ids: Set<string> }>({ world, ids: new Set() })
  const suggest = visitActions?.suggest
  const askOffers = useCallback(
    (ids: string[]) => {
      if (!suggest) return
      if (asked.current.world !== world) asked.current = { world, ids: new Set() }
      const fresh = ids.filter((id) => !asked.current.ids.has(id)).slice(0, 50)
      if (!fresh.length) return
      for (const id of fresh) asked.current.ids.add(id)
      void suggest(fresh).then((out) => {
        if (out.ok) setOffers((o) => ({ ...o, ...out.data }))
      })
    },
    [suggest, world],
  )

  const p = useScheduleProto({
    world,
    store,
    // the week on first render, so the server's page and the browser's first paint agree; a phone moves to the day just after (below)
    view: defaultTab ?? "week",
    day: defaultDay ?? defaultWeek,
    address: true,
    listData: data,
    listToday: today,
    forJob,
    listFilters: defaultFilters,
    live: {
      readOnly,
      dropOpensDialog: true,
      onMarkDone: (id) => openVisit?.(id),
      offers: suggest ? offers : undefined,
      askOffers: suggest ? askOffers : undefined,
      takeMove: (id: string, to: Target) => {
        const b = (store.getSnapshot() as ProtoState).visits.find((x) => x.id === id)
        // The API tells the customer by itself about a booked time or a time somebody chose; that move is the Move dialog's, with its "and text the customer".
        if (!b || !visitActions || !needsMoveDialog(dataRef.current.visits.find((v) => v.id === id), b, to)) return false
        setMoveAsk({ visitId: id, day: to.day, personId: to.personId, time: hhmm(to.start) ?? "" })
        return true
      },
    },
    onNewJob: readOnly ? undefined : (day) => setJob({ day }),
    onOpenJob: (id) => {
      const jobId = dataRef.current.visits.find((v) => v.id === id)?.jobId
      if (jobId) router.push(jobUrl(jobId))
      else openVisit?.(id)
    },
    onOpenSettings: () => router.push("/admin/settings"),
  })
  // a phone opens on the day when the address names no view
  const { setView } = p
  useEffect(() => {
    if (!defaultTab && !defaultDay && !defaultWeek && window.matchMedia("(max-width: 767px)").matches) setView("day")
  }, [defaultTab, defaultDay, defaultWeek, setView])

  const todayDay = dayOf(today, TIME_ZONE)
  const moving = moveAsk ? data.visits.find((v) => v.id === moveAsk.visitId) : undefined
  const texted = texting ? data.visits.find((v) => v.id === texting) : undefined
  const client = texted ? data.clients.find((c) => c.id === texted.clientId) : undefined
  return (
    <>
      <ScheduleStage p={p} onNotify={visitActions ? (ids) => setTexting(ids[0] ?? null) : undefined} />
      {moving && moveAsk && (
        <MoveDialog
          key={`${moveAsk.visitId}-${moveAsk.day}-${moveAsk.personId}-${moveAsk.time}`}
          visit={moving}
          today={todayDay}
          actions={visitActions}
          open
          onOpenChange={(o) => !o && setMoveAsk(null)}
          target={{ day: moveAsk.day, personId: moveAsk.personId, personName: world.people.find((x) => x.id === moveAsk.personId)?.name, time: moveAsk.time }}
          onMoved={() => {
            setMoveAsk(null)
            router.refresh()
          }}
        />
      )}
      {texted && <TextDialog client={client ? { id: client.id, phone: client.phone, email: client.email } : { id: texted.clientId }} visitId={texted.id} actions={visitActions} contactHidden={!client} open onOpenChange={(o) => !o && setTexting(null)} />}
      {!readOnly && <NewJob data={data} today={today} open={job !== null} onOpenChange={(o) => !o && setJob(null)} actions={visitActions} day={job?.day} />}
    </>
  )
}
