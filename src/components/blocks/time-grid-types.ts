import type { Person } from "@/lib/admin/types"
import type { GridBlock, Target, TimeOff } from "./time-grid-model"

/** One day of the clock; the people shown are split inside it (Week: seven of these; Day: one, with a column per person). */
export interface GridColumn {
  /** YYYY-MM-DD */
  day: string
  /** "Tue 24" */
  label: string
  today?: boolean
  /** "2 visits": the small count chip under the day */
  count?: string
  /** a line under the label, such as the day's fill ("5 visits, 3 h open"); Day view */
  caption?: string
  /** "Erie 3, Lafayette 2": the towns in the day, under the caption */
  towns?: string
  /** a quiet mark on the day's head: the day is one the visit under the pointer was asked for. A small navy chip with the words ("Early May") takes the count's place while it shows, over a thin navy line; `title` is the whole sentence, read aloud and shown on hover ("Preference: Early May"). Never orange and never a tint: those say today */
  mark?: { label: string; title: string }
  /** each person's own open time and driving for the day, by person id, shown under their name */
  stats?: Record<string, ColumnStat>
}

/** One person's day in the head: "7 h 30 open" or "Full", and the driving as "24 min" (the head adds "drive"). */
export interface ColumnStat { open?: string; driving?: string }

/** Time off set from a person's name at the top of their column (the live Schedule): `may` says whose name is a button (an admin: everyone; a tech: their own), `open` opens the Time off dialog for that person on that day. Without it every name is plain text. */
export interface PersonPress {
  may: (personId: string) => boolean
  open: (personId: string, day: string) => void
}

export interface MoveEvent extends Target {
  id: string
  /** what the drop breaks, in words, for the host's "Move anyway?"; null when nothing */
  conflict: string | null
}
export interface ExternalDrop extends Target { id: string; conflict: string | null }
export interface ResizeEvent { id: string; minutes: number }
export interface CreateAtEvent { day: string; personId: string; start: number }
export interface TimeOffDragEvent { day: string; personId: string; start: number; end: number }

export interface TimeGridProps {
  /** the people shown, in column order */
  people: readonly Person[]
  /** the whole list in colour order, when `people` is only some of it (Week, one person); defaults to `people` */
  allPeople?: readonly Person[]
  columns: readonly GridColumn[]
  blocks: readonly GridBlock[]
  /** visits with a day and no time */
  anytime?: readonly GridBlock[]
  timeOff?: readonly TimeOff[]
  /** today's clock: the line is drawn on that day only */
  now?: { day: string; minutes: number }
  selectedId?: string
  hoverId?: string
  /** proposals: each block sits at its new place with a dotted edge, and `planned` holds the place it comes from */
  planned?: readonly GridBlock[]
  /** the minutes of driving to a block from the stop before it, by block id; a quiet line is drawn in the gap between two timed stops */
  drives?: ReadonlyMap<string, number>
  /** show each person's name over their column (Day) instead of their initials (Week) */
  showPersonNames?: boolean
  /** a draggable row from outside the grid dropped on the clock */
  onDropExternal?: (drop: ExternalDrop) => void
  onSelect?: (id: string) => void
  onHover?: (id: string | null) => void
  onMove?: (move: MoveEvent) => void
  onResize?: (resize: ResizeEvent) => void
  onCreateAt?: (at: CreateAtEvent) => void
  onTimeOffDrag?: (span: TimeOffDragEvent) => void
  /** a time off band's label was pressed: the host opens it to edit or remove it */
  onTimeOffClick?: (id: string) => void
  /** a Week day's head was pressed: the host shows that day (the Day view) */
  onOpenDay?: (day: string) => void
  /** the phone's Today chip at the end of the day strip: the host goes to today's week */
  onToday?: () => void
  /** the phone's own All / person chips; the Schedule draws one person control in its toolbar and turns this off */
  personRow?: boolean
  /** the person names at the top of each column: a button for whoever `may`; the band of anyone else is not pressable */
  personPress?: PersonPress
  className?: string
}
