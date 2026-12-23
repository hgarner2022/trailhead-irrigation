import { useMemo, useState } from "react"
import { dayOf } from "@/lib/admin/calendar"
import { TIME_ZONE } from "@/lib/admin/format"
import type { AdminData } from "@/lib/admin/types"
import { withVisitDone } from "./job-panel-model"

/**
 * The screen's data with the visit just marked complete read as complete, and the function that says which one it was. It holds only until newer data
 * arrives (another `data`): from then on what the server says is what is shown, so an Undo is never hidden. The job page and the visit panel both use it.
 */
export function useVisitDone(data: AdminData, today: string): [AdminData, (visitId: string) => void] {
  const [done, setDone] = useState<{ visitId: string; from: AdminData } | null>(null)
  const visitId = done?.from === data ? done.visitId : undefined
  const read = useMemo(() => (visitId ? withVisitDone(data, visitId, dayOf(today, TIME_ZONE)) : data), [data, visitId, today])
  return [read, (id) => setDone({ visitId: id, from: data })]
}
