import type { Outcome } from "./action-types"

// What the Schedule's day menu can do (Close this day, Open this day, Move this day's visits); the server actions in `(shell)/day-actions.ts` in the app. A screen without them draws no menu.

/** One visit of the day being moved: where it is now, which it keeps on the new day. */
export interface DayMove { id: string; personId: string; /** "09:30"; null is a visit with no time */ startTime: string | null }
export interface DayMoveOptions { /** "Move and text the customers": each customer is told about their own visit */ notify?: boolean; /** one line added to each text */ note?: string }
/** The visits that moved, and each one the API refused with its words. */
export interface DayMoved { moved: string[]; failed: { id: string; message: string }[] }
/** Where a visit goes back to; no day is Unscheduled. */
export interface DayPutBack { id: string; day: string | null; personId: string | null; startTime: string | null; notified?: boolean }

export interface DayActions {
  close: (day: string) => Promise<Outcome>
  open: (day: string) => Promise<Outcome>
  move: (moves: DayMove[], to: string | null, options?: DayMoveOptions) => Promise<Outcome<DayMoved>>
  putBack: (rows: DayPutBack[]) => Promise<Outcome<DayMoved>>
}
