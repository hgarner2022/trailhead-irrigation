// @vitest-environment node
import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { parseIcs } from "./ical"

const ics = readFileSync(new URL("./fixtures/truck-1.ics", import.meta.url), "utf8")

describe("parseIcs", () => {
  const events = parseIcs(ics)
  const byUid = (uid: string) => events.find((e) => e.uid === uid)!

  it("keeps real events and drops cancelled ones and ones without a UID", () => {
    expect(events.map((e) => e.uid)).toEqual(["visit-1001@jobber", "visit-1002@jobber", "visit-1003@jobber", "visit-1004@jobber"])
  })
  it("reads UTC times and unescapes the title", () => {
    expect(byUid("visit-1001@jobber")).toMatchObject({ title: "Sprinkler repair - Andrea, Erie", allDay: false })
    expect(byUid("visit-1001@jobber").start!.toISOString()).toBe("2027-05-05T15:00:00.000Z")
    expect(byUid("visit-1001@jobber").end!.toISOString()).toBe("2027-05-05T16:30:00.000Z")
  })
  it("converts a TZID time to UTC (Mountain daylight is UTC-6) and unfolds long lines", () => {
    const e = byUid("visit-1002@jobber")
    expect(e.start!.toISOString()).toBe("2027-05-05T19:30:00.000Z")
    expect(e.title).toBe("Install walkthrough with a very long title that the calendar folds onto a second line")
  })
  it("reads all-day events as day ranges with an exclusive end", () => {
    expect(byUid("visit-1003@jobber")).toMatchObject({ allDay: true, startDay: "2027-05-06", endDay: "2027-05-07" })
    expect(byUid("visit-1004@jobber")).toMatchObject({ startDay: "2027-05-10", endDay: "2027-05-12" })
  })
  it("gives an event with no end an hour, and reads DURATION", () => {
    const [a, b] = parseIcs("BEGIN:VEVENT\nUID:a\nDTSTART:20270505T150000Z\nEND:VEVENT\nBEGIN:VEVENT\nUID:b\nDTSTART:20270505T150000Z\nDURATION:PT2H30M\nEND:VEVENT")
    expect(a!.end!.getTime() - a!.start!.getTime()).toBe(3_600_000)
    expect(b!.end!.getTime() - b!.start!.getTime()).toBe(9_000_000)
  })
})

describe("items that repeat", () => {
  const WINDOW = { from: "2027-03-01", to: "2027-12-31" }
  const event = (...lines: string[]) => ["BEGIN:VEVENT", "UID:r@jobber", ...lines, "END:VEVENT"].join("\r\n")
  const read = (text: string, window = WINDOW) => parseIcs(text, "America/Denver", window)
  const starts = (text: string, window = WINDOW) => read(text, window).map((e) => e.startDay ?? e.start!.toISOString())
  const days = (text: string, window = WINDOW) => starts(text, window).map((x) => x.slice(5, 10))

  it("writes a weekday item out through the window at the same wall clock time across the clock change", () => {
    const out = starts(event("DTSTART;TZID=America/Denver:20270311T080000", "DTEND;TZID=America/Denver:20270311T170000", "RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR"), { from: "2027-03-11", to: "2027-03-16" })
    // Colorado's clocks go forward on Sunday, March 14, 2027: 8 am is 15:00 UTC before it and 14:00 after
    expect(out).toEqual(["2027-03-11T15:00:00.000Z", "2027-03-12T15:00:00.000Z", "2027-03-15T14:00:00.000Z", "2027-03-16T14:00:00.000Z"])
  })
  it("starts long before the window and still fills it", () => {
    expect(days(event("DTSTART;VALUE=DATE:20200106", "RRULE:FREQ=DAILY"), { from: "2027-05-03", to: "2027-05-05" })).toEqual(["05-03", "05-04", "05-05"])
  })
  it("keeps an item that began the day before and runs into the window", () => {
    expect(days(event("DTSTART;VALUE=DATE:20270425", "DTEND;VALUE=DATE:20270428", "RRULE:FREQ=WEEKLY;COUNT=2"), { from: "2027-04-27", to: "2027-05-01" })).toEqual(["04-25"])
  })
  it("reads COUNT, INTERVAL and UNTIL (a date, inclusive, and a UTC time)", () => {
    expect(days(event("DTSTART;VALUE=DATE:20270503", "RRULE:FREQ=DAILY;COUNT=3"))).toEqual(["05-03", "05-04", "05-05"])
    expect(days(event("DTSTART;VALUE=DATE:20270503", "RRULE:FREQ=WEEKLY;INTERVAL=2;UNTIL=20270531"))).toEqual(["05-03", "05-17", "05-31"])
    // 8 pm Mountain on May 5 is 02:00 UTC on May 6
    expect(starts(event("DTSTART;TZID=America/Denver:20270503T200000", "RRULE:FREQ=DAILY;UNTIL=20270506T020000Z"))).toHaveLength(3)
    expect(starts(event("DTSTART;TZID=America/Denver:20270503T200000", "RRULE:FREQ=DAILY;UNTIL=20270506T015959Z"))).toHaveLength(2)
  })
  it("reads monthly and yearly rules: a numbered weekday, the last day, a month with no such day, a set position", () => {
    expect(days(event("DTSTART;VALUE=DATE:20270503", "RRULE:FREQ=MONTHLY;BYDAY=1MO;COUNT=3"))).toEqual(["05-03", "06-07", "07-05"])
    expect(days(event("DTSTART;VALUE=DATE:20270528", "RRULE:FREQ=MONTHLY;BYDAY=-1FR;COUNT=3"))).toEqual(["05-28", "06-25", "07-30"])
    expect(days(event("DTSTART;VALUE=DATE:20270430", "RRULE:FREQ=MONTHLY;BYMONTHDAY=-1;COUNT=3"))).toEqual(["04-30", "05-31", "06-30"])
    expect(days(event("DTSTART;VALUE=DATE:20270531", "RRULE:FREQ=MONTHLY;COUNT=3"))).toEqual(["05-31", "07-31", "08-31"])
    expect(days(event("DTSTART;VALUE=DATE:20270531", "RRULE:FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1;COUNT=3"))).toEqual(["05-31", "06-30", "07-30"])
    expect(starts(event("DTSTART;VALUE=DATE:20201225", "RRULE:FREQ=YEARLY"))).toEqual(["2027-12-25"])
    expect(starts(event("DTSTART;VALUE=DATE:20201126", "RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=4TH"))).toEqual(["2027-11-25"])
  })
  it("takes away EXDATE days and adds RDATE days", () => {
    expect(starts(event("DTSTART;TZID=America/Denver:20270503T080000", "RRULE:FREQ=DAILY;COUNT=4", "EXDATE;TZID=America/Denver:20270504T080000", "EXDATE:20270505T140000Z", "RDATE;TZID=America/Denver:20270510T080000"))).toEqual([
      "2027-05-03T14:00:00.000Z", "2027-05-06T14:00:00.000Z", "2027-05-10T14:00:00.000Z",
    ])
  })
  it("a cancelled occurrence is gone and a moved one stands where it was moved to", () => {
    const series = event("DTSTART;TZID=America/Denver:20270503T080000", "DTEND;TZID=America/Denver:20270503T170000", "RRULE:FREQ=DAILY;COUNT=4", "SUMMARY:Blocked")
    const cancelled = event("RECURRENCE-ID;TZID=America/Denver:20270504T080000", "DTSTART;TZID=America/Denver:20270504T080000", "STATUS:CANCELLED")
    const moved = event("RECURRENCE-ID;TZID=America/Denver:20270505T080000", "DTSTART;TZID=America/Denver:20270505T120000", "DTEND;TZID=America/Denver:20270505T130000")
    expect(starts([series, cancelled, moved].join("\r\n")).sort()).toEqual(["2027-05-03T14:00:00.000Z", "2027-05-05T18:00:00.000Z", "2027-05-06T14:00:00.000Z"])
  })
  it("a cancelled series is gone; a rule it cannot read stands once", () => {
    expect(read(event("DTSTART;VALUE=DATE:20270503", "RRULE:FREQ=DAILY", "STATUS:CANCELLED"))).toEqual([])
    expect(days(event("DTSTART;VALUE=DATE:20270503", "RRULE:FREQ=HOURLY"))).toEqual(["05-03"])
  })
  it("gives every occurrence its own name and an item that does not repeat none", () => {
    expect(read(event("DTSTART;VALUE=DATE:20270503", "RRULE:FREQ=DAILY;COUNT=2")).map((e) => e.occurrence)).toEqual(["20270503", "20270504"])
    expect(read(event("DTSTART;VALUE=DATE:20270503"))[0]!.occurrence).toBeUndefined()
  })
  it("does not read an alarm's lines as the event's", () => {
    const [e] = read(event("DTSTART:20270503T150000Z", "BEGIN:VALARM", "TRIGGER:-PT15M", "DURATION:PT5M", "END:VALARM"))
    expect(e!.end!.getTime() - e!.start!.getTime()).toBe(3_600_000)
  })
  it("reads a zone name it does not know as Mountain time", () => {
    expect(starts(event('DTSTART;TZID="Mountain Time (US & Canada)":20270503T080000'))).toEqual(["2027-05-03T14:00:00.000Z"])
  })
})
