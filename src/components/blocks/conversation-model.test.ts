import { describe, expect, it } from "vitest"
import { NOW, THREADS } from "./conversation-fixture"
import { byDay, metaOf, optedOut, rowTime, separatorOf, wordsOf } from "./conversation-model"

describe("the conversation helpers", () => {
  it("shows the time for today and the short date for any other day, in the business's zone", () => {
    expect(rowTime("2026-12-04T18:41:00Z", NOW)).toBe("11:41 AM")
    expect(rowTime("2026-12-03T22:10:00Z", NOW)).toBe("Dec 3")
    expect(separatorOf("2026-12-04T15:20:00Z", NOW)).toBe("Today")
    expect(separatorOf("2026-12-03T23:30:00Z", NOW)).toBe("Dec 3")
  })
  it("groups a thread by day, oldest first", () => {
    const days = byDay(THREADS["customer:c-andrea"]!)
    expect(days.map((d) => d.messages.length)).toEqual([1, 3])
  })
  it("does not print a long link in our own text, and shows a reply as it came", () => {
    const ours = THREADS["customer:c-andrea"]![0]!
    expect(ours.body).toMatch(/https:\/\//)
    expect(wordsOf(ours)).not.toMatch(/https?:/)
    expect(wordsOf(ours)).toMatch(/Need to change it\? Text Ryan at \(970\) 692-7270\./)
    expect(wordsOf({ direction: "in", body: "see https://x.test/a" })).toBe("see https://x.test/a")
    // a text that is only a link keeps it rather than showing nothing
    expect(wordsOf({ direction: "out", body: "https://x.test/a" })).toBe("https://x.test/a")
  })
  it("reads opted out from the newest STOP or START", () => {
    expect(optedOut(THREADS["customer:c-dana"]!)).toBe(true)
    expect(optedOut([{ keyword: "stop" }, { keyword: "start" }])).toBe(false)
    expect(optedOut([{ keyword: null }])).toBe(false)
  })
  it("words the sender line with the delivery words, reason included", () => {
    expect(metaOf(THREADS["customer:c-sam"]![1]!)).toBe("Ryan · 10:00 AM · Not delivered: Filtered by the carrier")
    expect(metaOf(THREADS["customer:c-andrea"]![2]!)).toBe("Ryan · 9:05 AM · Delivered")
  })
})
