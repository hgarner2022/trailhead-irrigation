import { describe, it, expect } from "vitest"
import { SEASON_MONTHS, byYearDesc, describeBars, monthRows, yearKey } from "./chart-data"

const y2026 = [
  { year: 2026, month: 4, revenue: 3331, visits: 14 },
  { year: 2026, month: 10, revenue: 18365, visits: 162 },
  { year: 2026, month: 5, revenue: 5663, visits: 28 },
]
const y2025 = [{ year: 2025, month: 10, revenue: 14200, visits: 120 }]

describe("monthRows", () => {
  it("keys each row by year and fills the months a series is missing with zero", () => {
    const rows = monthRows([{ year: 2026, data: y2026 }, { year: 2025, data: y2025 }], [4, 5, 10])
    expect(rows).toEqual([
      { month: "Apr", y2026: 3331, y2025: 0 },
      { month: "May", y2026: 5663, y2025: 0 },
      { month: "Oct", y2026: 18365, y2025: 14200 },
    ])
  })

  it("orders the months by calendar whatever order they came in", () => {
    const rows = monthRows([{ year: 2026, data: y2026 }], [10, 4])
    expect(rows.map((r) => r.month)).toEqual(["Apr", "Oct"])
  })

  it("defaults to April through November", () => {
    const rows = monthRows([{ year: 2026, data: y2026 }])
    expect(rows.map((r) => r.month)).toEqual(["Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov"])
    expect(SEASON_MONTHS).toEqual([4, 5, 6, 7, 8, 9, 10, 11])
  })

  it("handles one series", () => {
    const rows = monthRows([{ year: 2026, data: y2026 }], [4])
    expect(rows).toEqual([{ month: "Apr", y2026: 3331 }])
  })

  it("ignores rows from another year inside a series", () => {
    const rows = monthRows([{ year: 2026, data: [...y2026, { year: 2024, month: 4, revenue: 999, visits: 1 }] }], [4])
    expect(rows[0][yearKey(2026)]).toBe(3331)
  })
})

describe("describeBars", () => {
  it("names the years and the month span", () => {
    expect(describeBars([2026, 2025])).toBe("Revenue by month, 2026 against 2025, April to November")
    expect(describeBars([2026], [9, 10])).toBe("Revenue by month, 2026, September to October")
  })
})

describe("byYearDesc", () => {
  it("puts the newest year first in a legend or tooltip", () => {
    const items = [{ dataKey: "y2025" }, { dataKey: "y2026" }, { dataKey: "y2024" }]
    const sorted = [...items].sort((a, b) => byYearDesc(a) - byYearDesc(b))
    expect(sorted.map((i) => i.dataKey)).toEqual(["y2026", "y2025", "y2024"])
  })
})

describe("the dollars above this year's bars", () => {
  it("writes whole dollars and a short form", async () => {
    const { dollarsFull, dollarsShort } = await import("./chart-data")
    expect([0, 870, 5045, 12340].map(dollarsFull)).toEqual(["$0", "$870", "$5,045", "$12,340"])
    expect([870, 999, 1000, 5045, 9165, 9960, 12340, 1_250_000, -95].map(dollarsShort)).toEqual(["$870", "$999", "$1.0k", "$5.0k", "$9.2k", "$10k", "$12k", "$1.3M", "-$95"])
  })
  it("prints whole dollars when every label fits, the short form for all when one does not, and no label for $0", async () => {
    const { barLabels } = await import("./chart-data")
    const values = [870, 0, 2030, 9165]
    expect(barLabels(values, 60)).toEqual(["$870", null, "$2,030", "$9,165"])
    expect(barLabels(values, 34)).toEqual(["$870", null, "$2.0k", "$9.2k"])
    // twelve months on a phone: about 24 px a month. In Outfit a short label is wider than a month, so every second month keeps its label, counted back from the newest
    expect(barLabels([870, 0, 435, 2030, 2895, 5025, 9165, 4510, 8465, 3190, 5015, 2405], 23.7)).toEqual([null, null, null, "$2.0k", null, "$5.0k", null, "$4.5k", null, "$3.2k", null, "$2.4k"])
  })
  it("labels every few bars, counted back from the newest, when even the short form does not fit", async () => {
    const { barLabels } = await import("./chart-data")
    const labels = barLabels([1200, 1300, 1400, 1500, 1600, 1700], 9)
    expect(labels).toEqual([null, "$1.3k", null, null, null, "$1.7k"])
  })
})
