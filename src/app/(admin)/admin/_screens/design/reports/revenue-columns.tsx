import { ChangeMark } from "@/components/blocks/ChangeMark"
import type { GridColumnDef } from "@/components/blocks/DataGrid"
import { money, monthName } from "@/lib/admin/format"
import { METHOD_NAME, change, type MethodRow, type PeriodRow } from "./revenue-report-model"
import { PhoneLabel, RowName } from "./report-cells"

// The columns of the Revenue tables: the periods (months or weeks) and how it was paid. A period is not a record, so its first cell is plain
// text (`bare`) and no row opens. A change is a `ChangeMark` (arrow, amount, percent); a period that is not over says so instead of a number.
// On a phone the grid is cards, so each change carries its own short label there ("vs October"); on a laptop the column header says it.

const total = (f: (r: PeriodRow) => number) => (rows: object[]) => money((rows as PeriodRow[]).reduce((n, r) => n + f(r), 0))
const dollars = (f: (r: PeriodRow) => number): Partial<GridColumnDef<PeriodRow>> => ({ accessorFn: f, cell: ({ getValue }) => money(Number(getValue())), meta: { align: "right", total: total(f) } })
const changeCsv = (now: number, was: number | null) => {
  const c = change(now, was)
  return c ? `${c.amount}${c.percent === null ? "" : ` (${c.percent}%)`}` : ""
}
const monthBefore = (key: string, by: number) => monthName(((Number(key.slice(5, 7)) - 1 - by + 120) % 12) + 1)

function Period({ row }: { row: PeriodRow }) {
  return (
    <span className="whitespace-nowrap font-medium text-foreground">
      {row.label}
      {row.partial && <span className="font-normal text-muted-foreground">, so far</span>}
    </span>
  )
}

function Versus({ now, was, partial, pending, label }: { now: number; was: number | null; partial: boolean; pending: string; label: string }) {
  const c = change(now, was)
  return (
    <span className="inline-flex items-center whitespace-nowrap">
      <PhoneLabel>{label}</PhoneLabel>
      <ChangeMark amount={c?.amount ?? null} percent={c?.percent ?? null} pending={partial && c ? pending : undefined} />
    </span>
  )
}

const COUNTED = { app: "Day paid", jobber: "Invoice date, from Jobber", both: "Day paid, plus Jobber by invoice date" } as const

export const MONTH_COLUMNS: GridColumnDef<PeriodRow>[] = [
  { id: "period", accessorFn: (r) => r.key, header: "Month", meta: { bare: true, csv: (r) => (r as PeriodRow).label }, cell: ({ row }) => <Period row={row.original} /> },
  { id: "collected", header: "Collected", ...dollars((r) => r.collected) },
  { id: "refunds", header: "Refunds", ...dollars((r) => r.refunds) },
  { id: "net", header: "Net", ...dollars((r) => r.net) },
  { id: "before", accessorFn: (r) => (r.before === null ? null : r.net - r.before), header: "Vs month before", sortUndefined: "last", meta: { align: "right", csv: (r) => changeCsv((r as PeriodRow).net, (r as PeriodRow).before) }, cell: ({ row: { original: r } }) => <Versus now={r.net} was={r.before} partial={r.partial} pending="Month not over" label={`vs ${monthBefore(r.key, 1)}`} /> },
  { id: "lastYear", accessorFn: (r) => (r.lastYear === null ? null : r.net - r.lastYear), header: "Vs same month last year", sortUndefined: "last", meta: { align: "right", csv: (r) => changeCsv((r as PeriodRow).net, (r as PeriodRow).lastYear) }, cell: ({ row: { original: r } }) => <Versus now={r.net} was={r.lastYear} partial={r.partial} pending="Month not over" label="vs last year" /> },
  { id: "lastYearNet", accessorFn: (r) => r.lastYear, header: "Same month last year", sortUndefined: "last", meta: { align: "right" }, cell: ({ row: { original: r } }) => (r.lastYear === null ? <span className="text-muted-foreground">No figure</span> : money(r.lastYear)) },
  { id: "counted", accessorFn: (r) => COUNTED[r.source], header: "Counted by", cell: ({ row: { original: r } }) => <span className={r.source === "app" ? "whitespace-nowrap" : "whitespace-nowrap text-muted-foreground"}>{COUNTED[r.source]}</span> },
]

export const WEEK_COLUMNS: GridColumnDef<PeriodRow>[] = [
  { id: "period", accessorFn: (r) => r.key, header: "Week", meta: { bare: true, csv: (r) => (r as PeriodRow).label }, cell: ({ row }) => <Period row={row.original} /> },
  { id: "collected", header: "Collected", ...dollars((r) => r.collected) },
  { id: "refunds", header: "Refunds", ...dollars((r) => r.refunds) },
  { id: "net", header: "Net", ...dollars((r) => r.net) },
  { id: "before", accessorFn: (r) => (r.before === null ? null : r.net - r.before), header: "Vs week before", sortUndefined: "last", meta: { align: "right", csv: (r) => changeCsv((r as PeriodRow).net, (r as PeriodRow).before) }, cell: ({ row: { original: r } }) => <Versus now={r.net} was={r.before} partial={r.partial} pending="Week not over" label="vs week before" /> },
]

const methodTotal = (f: (r: MethodRow) => number, write: (n: number) => string = money) => (rows: object[]) => write((rows as MethodRow[]).reduce((n, r) => n + f(r), 0))

export const METHOD_COLUMNS: GridColumnDef<MethodRow>[] = [
  { id: "method", accessorFn: (r) => METHOD_NAME[r.method], header: "How it was paid", meta: { bare: true }, cell: ({ row }) => <RowName>{METHOD_NAME[row.original.method]}</RowName> },
  { id: "payments", accessorFn: (r) => r.payments, header: "Payments", meta: { align: "right", total: methodTotal((r) => r.payments, String) }, cell: ({ getValue }) => <><PhoneLabel>Payments</PhoneLabel>{Number(getValue())}</> },
  { id: "collected", accessorFn: (r) => r.collected, header: "Collected", meta: { align: "right", total: methodTotal((r) => r.collected) }, cell: ({ getValue }) => money(Number(getValue())) },
  { id: "refunds", accessorFn: (r) => r.refunds, header: "Refunds", meta: { align: "right", total: methodTotal((r) => r.refunds) }, cell: ({ getValue }) => money(Number(getValue())) },
  { id: "net", accessorFn: (r) => r.net, header: "Net", meta: { align: "right", total: methodTotal((r) => r.net) }, cell: ({ getValue }) => money(Number(getValue())) },
  { id: "share", accessorFn: (r) => r.share, header: "Share", meta: { align: "right" }, cell: ({ getValue }) => <>{Number(getValue())}%<span className="md:hidden"> of the net</span></> },
]
