// The phone's bar for one visit: the office's `visitBar`, with the differences the field keeps (pure). Send a message is the contact row's button, so it is not in More as well; before the visit has started On my way leads
// (On my way, then Mark complete), Mark complete waiting in More, Not complete beside it; once started Mark complete leads with Not complete as the quiet visible secondary beside it, and Move (said "Move or reassign" on the phone) is under More
// with Edit, so the bar never holds three buttons pressed together (Dec 2 2026).
import type { BarId, VisitBar } from "../visit-bar-model"

export function fieldBar(bar: VisitBar, started: boolean, notDone = true): VisitBar {
  const drop = (ids: BarId[]) => ids.filter((id) => id !== "text" && (notDone || id !== "not-done"))
  const more = drop(bar.more)
  const secondary = drop(bar.secondary)
  if (started || bar.primary !== "mark-done" || !more.includes("on-my-way")) {
    if (bar.primary === "mark-done") return { ...bar, secondary: secondary.filter((id) => id === "not-done"), more: [...secondary.filter((id) => id !== "not-done"), ...more.filter((id) => id !== "on-my-way")] }
    return { ...bar, secondary, more }
  }
  return { primary: "on-my-way", secondary: notDone ? ["not-done"] : [], more: ["mark-done", ...(secondary.includes("move") ? (["move"] as BarId[]) : []), ...more.filter((id) => id !== "on-my-way")], ...(bar.destructive ? { destructive: bar.destructive } : {}) }
}
