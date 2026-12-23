import { describe, expect, it } from "vitest"
import { seasonTiming } from "@/lib/settings/season-windows"
import { seasonWords } from "./season-words"

const at = (turnOn: [string, string], inspection: [string, string], blowout: [string, string], pass = {}) =>
  seasonWords(seasonTiming({ services: [["turn-on", turnOn], ["inspection", inspection], ["blowout", blowout]].map(([kind, d]) => ({ kind: kind as string, bookableFrom: d![0], bookableTo: d![1] })), seasonPass: pass }))

describe("the website's month words", () => {
  it("are the published ones at the seed's dates", () => {
    expect(seasonWords(seasonTiming())).toEqual({
      when: { "turn-on": "April to May", inspection: "July", blowout: "October" },
      turnOnMonths: "April and May", turnOnMonthsShort: "April-May", turnOnSpan: "late April through May", turnOnBest: "late April to early May",
      inspection: "July", anInspection: "a July",
      blowout: "October", blowoutFrom: "late September", blowoutTo: "October", blowoutBest: "mid-October", blowoutMonths: ["September", "October"], blowoutLast: "November",
    })
  })
  it("follow the saved dates", () => {
    expect(at(["02-20", "03-31"], ["08-05", "08-25"], ["08-10", "09-20"], { recommendedFrom: "03-05", recommendedTo: "03-12", blowoutRecommendedFrom: "08-20", blowoutRecommendedTo: "08-28" })).toEqual({
      when: { "turn-on": "February to March", inspection: "August", blowout: "August" },
      turnOnMonths: "February and March", turnOnMonthsShort: "February-March", turnOnSpan: "late February through March", turnOnBest: "late February to early March",
      inspection: "August", anInspection: "an August",
      blowout: "August", blowoutFrom: "early August", blowoutTo: "September", blowoutBest: "late August", blowoutMonths: ["August", "September"], blowoutLast: "September",
    })
  })
  it("never say a month twice for a window inside one month", () => {
    const w = at(["04-02", "04-28"], ["07-01", "07-31"], ["10-05", "10-30"])
    expect(w).toMatchObject({ turnOnMonths: "April", turnOnMonthsShort: "April", blowoutFrom: "early October", blowoutTo: "late October", blowoutMonths: ["October"], blowoutLast: "October" })
    expect(w.turnOnSpan).toBe("early April through late April")
  })
})
