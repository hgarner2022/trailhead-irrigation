"use client"

import { useState } from "react"
import { ScheduleStage } from "./ScheduleStage"
import { standaloneWorld } from "./schedule-standalone-world"
import type { ProtoWorld } from "./schedule-prototype-model"
import { useScheduleProto, type ProtoInitial } from "./use-schedule-prototype"
import { walkMoney } from "./walkthrough/walk-home"
import { outsideDates } from "./walkthrough/walk-settings"

// The Schedule prototype: `ScheduleStage` over the walkthrough's sample world (or the standalone fixtures) with local state, so the whole design can be tried before anything is wired. Nothing is sent. Inside
// the walkthrough this is its Schedule step; the standalone stories show the states the walkthrough cannot open directly. The live page is the same stage over the app's data.

export function SchedulePrototype({ withOverlays = true, ...props }: ProtoInitial & { /** the walkthrough draws the toast and the message once for every screen */ withOverlays?: boolean }) {
  const [world] = useState<ProtoWorld>(() => props.world ?? standaloneWorld())
  const p = useScheduleProto({ ...props, world, moneyOf: props.moneyOf ?? walkMoney, outside: props.outside ?? outsideDates })
  return <ScheduleStage p={p} withOverlays={withOverlays} />
}
