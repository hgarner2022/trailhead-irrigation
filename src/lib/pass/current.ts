import type { Pass } from "@/lib/admin/types"

// A customer holds one Season Pass per HOME per season (Hannah, Dec 30 2026: "Yes, one per home."), so more than one pass can be the current one. This is the one place
// it is decided which passes a screen shows as current and which are earlier seasons. Pure. A pass with no `propertyId` (sample data) is the customer's one home.

const homeOf = (p: Pick<Pass, "propertyId">) => p.propertyId ?? ""

/**
 * The passes a screen shows as current: the newest at each home, the homes in the order given (`homes`: the property ids, first property first). A home whose own newest pass is over
 * or canceled is left out while another home holds an active one (a customer who moved); with none active, the one newest pass speaks for the customer, as before.
 * `activeFirst` is the office's reading: at each home an active pass wins over a newer one that was canceled.
 */
export function currentPasses(passes: readonly Pass[], { homes = [], activeFirst = false }: { homes?: readonly string[]; activeFirst?: boolean } = {}): Pass[] {
  const newest = passes.filter((p) => p.status !== "pending").sort((a, b) => b.season - a.season)
  if (activeFirst) newest.sort((a, b) => Number(b.status === "active") - Number(a.status === "active"))
  const each = newest.filter((p, i) => newest.findIndex((q) => homeOf(q) === homeOf(p)) === i)
  const active = each.filter((p) => p.status === "active")
  const at = (p: Pass) => (homes.includes(homeOf(p)) ? homes.indexOf(homeOf(p)) : homes.length)
  return active.length ? active.sort((a, b) => at(a) - at(b)) : each.slice(0, 1)
}

/** The earlier seasons under the current passes, newest first: a pass older than the current one at its own home, or than the newest current one when that home has none now. */
export function earlierPasses(passes: readonly Pass[], current: readonly Pass[]): Pass[] {
  const newest = Math.max(...current.map((p) => p.season))
  return passes
    .filter((p) => !current.some((c) => c.id === p.id) && p.season < (current.find((c) => homeOf(c) === homeOf(p))?.season ?? newest))
    .sort((a, b) => b.season - a.season)
}
