import { insideWords } from "@/components/blocks/time-off-model"
import type { TimeOffRequest } from "@/components/blocks/time-off-requests"
import { dayOf } from "@/lib/admin/calendar"
import { TIME_ZONE } from "@/lib/admin/format"
import { timeOffRowsOf } from "@/lib/admin/schedule-live"
import type { AdminData } from "@/lib/admin/types"
import type { TimeOffActions } from "./action-types"
import { timeOffWords } from "./design/schedule-prototype-model"
import type { PeopleTimeOff } from "./person/PersonPage"

/**
 * A person's page's Time off over the live actions. Time off acts at once, like a key (it is not part of Save): Add and Remove call the actions, the page
 * refreshes with what the API holds, and a refusal, or the visits already inside the time off ("2 visits are inside this time. They stay where they
 * are."), is said through `say` (the SaveBar's line).
 */
export function peopleTimeOffOf(data: Pick<AdminData, "timeOff" | "timeOffRequests">, today: string, actions: TimeOffActions, onReview: (request: TimeOffRequest) => void, say: (failed: boolean, words: string) => void): PeopleTimeOff {
  const todayDay = dayOf(today, TIME_ZONE)
  return {
    list: timeOffRowsOf(data.timeOff ?? []).filter((o) => o.day >= todayDay),
    words: timeOffWords,
    today: todayDay,
    waiting: (data.timeOffRequests ?? []).filter((r) => r.state === "pending"),
    onReview,
    onAdd: async (v) => {
      const out = await actions.add(v)
      say(!out.ok, out.ok ? insideWords(out.data.visitsInside) : out.message)
    },
    onRemove: async (id) => {
      const out = await actions.remove(id)
      say(!out.ok, out.ok ? "" : out.message)
    },
  }
}
