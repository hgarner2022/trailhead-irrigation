// The phone's bar for one visit: the office's `visitBar`, with the two differences the field keeps (pure). Send a message is the contact row's button, so it is not in More as well; and before the visit has started On my way leads
// (the walk Hannah approved: On my way, then Mark done), Mark done and Move waiting in More, Not done beside it.
import type { BarId, VisitBar } from "../visit-bar-model"

export function fieldBar(bar: VisitBar, started: boolean, notDone = true): VisitBar {
  const drop = (ids: BarId[]) => ids.filter((id) => id !== "text" && (notDone || id !== "not-done"))
  const more = drop(bar.more)
  const secondary = drop(bar.secondary)
  if (started || bar.primary !== "mark-done" || !more.includes("on-my-way")) return { ...bar, secondary, more }
  return { primary: "on-my-way", secondary: notDone ? ["not-done"] : [], more: ["mark-done", ...(secondary.includes("move") ? (["move"] as BarId[]) : []), ...more.filter((id) => id !== "on-my-way")], ...(bar.destructive ? { destructive: bar.destructive } : {}) }
}
