"use client"

import { useState } from "react"
import type { PhotoItem } from "@/lib/photos/types"
import type { AddPhotoResult } from "@/lib/photos/upload"
import { myDay, myWeek, type FieldStop } from "./field-model"
import { settledWords } from "./field-pay"
import type { FieldTab } from "./FieldShell"
import { AtVisitScreen } from "./AtVisitScreen"
import { MyDayScreen } from "./MyDayScreen"
import { MyWeekScreen } from "./MyWeekScreen"
import { PaidScreen } from "./PaidScreen"

// The tech's whole field view, clickable, on fixtures (Storybook only; nothing is sent and nothing is saved). Home is My day; Schedule is the week.
// From the next stop's card: On my way (confirmed once), then Open visit; at the visit, Mark done opens "How is this paid?", and once it is paid
// the next visit is one press away (Open visit; it never opens by itself). Not done takes the visit off the day. Every press is a state change here and a console line, the way the other prototypes log.

type Screen = { at: "day" } | { at: "week" } | { at: "visit"; id: string } | { at: "paid"; id: string }

export interface FieldAppProps {
  stops: FieldStop[]
  day: string
  /** minutes after midnight now, Mountain */
  now: number
  photos?: PhotoItem[]
  addPhoto?: (file: File) => Promise<AddPhotoResult>
  /** where the walk starts (a story) */
  start?: Screen
}

const ok = async () => ({ ok: true as const })

export function FieldApp({ stops: initial, day, now, photos = [], addPhoto, start = { at: "day" } }: FieldAppProps) {
  const [stops, setStops] = useState(initial)
  const [screen, setScreen] = useState<Screen>(start)
  const [sent, setSent] = useState<string[]>([])
  const [notice, setNotice] = useState("")
  const today = myDay(stops, day)
  const find = (id: string) => stops.find((s) => s.id === id)!
  const update = (id: string, over: Partial<FieldStop>) => setStops((all) => all.map((s) => (s.id === id ? { ...s, ...over } : s)))
  const tab = (t: FieldTab) => setScreen({ at: t === "home" ? "day" : "week" })
  const open = (id: string) => (setNotice(""), setScreen({ at: "visit", id }))

  if (screen.at === "week") return <MyWeekScreen days={myWeek(stops, day)} onTab={tab} />

  if (screen.at === "visit") {
    const stop = find(screen.id)
    return (
      <AtVisitScreen
        key={stop.id}
        stop={stop}
        photos={photos.filter((p) => p.visitId === stop.id)}
        onMyWaySent={sent.includes(stop.id)}
        onBack={() => setScreen({ at: "day" })}
        onMyWay={async () => (console.info("on my way", stop.id), setSent((s) => [...s, stop.id]), { ok: true as const })}
        onMarkDone={() => (console.info("mark done", stop.id), update(stop.id, { done: true }), setScreen({ at: "paid", id: stop.id }))}
        onNotDone={async (reason) => (console.info("not done", stop.id, reason), setStops((all) => all.filter((s) => s.id !== stop.id)), setScreen({ at: "day" }), { ok: true as const })}
        onAddPhoto={addPhoto}
        onNote={ok}
      />
    )
  }

  if (screen.at === "paid") {
    const stop = find(screen.id)
    const next = myDay(stops, day).next
    return (
      <PaidScreen
        key={stop.id}
        stop={stop}
        next={next}
        onPay={async (choice, reference) => {
          console.info("paid", stop.id, choice, reference ?? "")
          const words = settledWords(choice, stop.firstName)
          update(stop.id, { money: choice === "invoice" ? "bill-sent" : "paid", moneyWord: words?.title ?? "" })
          setNotice(words ? `${words.title}. ${words.line}` : "")
          return { ok: true as const }
        }}
        onLater={() => (update(stop.id, { money: "owed", moneyWord: "Unpaid" }), setScreen({ at: "day" }))}
        onNext={() => next && open(next.id)}
        onClose={() => setScreen({ at: "day" })}
      />
    )
  }

  return (
    <MyDayScreen
      day={today}
      now={now}
      sent={sent}
      notice={notice || undefined}
      onOpen={open}
      onMyWay={async (id) => (console.info("on my way", id), setSent((s) => [...s, id]), { ok: true as const })}
      onTab={tab}
    />
  )
}
