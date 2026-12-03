import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { APPROVED_NEW_WORDS } from "./field-new-words"

// The words rule (Hannah, Dec 2 2026): a word that exists in the admin is used exactly; nothing is made up. This reads the app's screens and blocks and fails on a word that was built without approval or retired by her. The allowlist is empty.
const RETIRED = ["Waiting on you", "Earlier messages", "Aaron's day", "Back to my day", "On my way sent", "Past its window", "Working now", "This yard", "Needs signal", "Move or reassign", "Ask Ryan", "Running late", "Move the rest of the day", "Text these customers", "Place and text", "More work for", "What the customer reported", "Book another visit", "My next stop", "Revenue today", "Needs you", "See everyone", "Complete today"]

const dirs = [join(__dirname), join(__dirname, "../../../../../components/blocks/field")]
const files = dirs.flatMap((d) => readdirSync(d).filter((f) => /\.tsx?$/.test(f) && !/\.(test|stories)\./.test(f)).map((f) => join(d, f)))
const code = (f: string) => readFileSync(f, "utf8").split("\n").filter((l) => !/^\s*(\/\/|\/\*\*|\*)/.test(l)).join("\n")

describe("the phone app's words", () => {
  it("the approved list is empty until Hannah approves a word", () => {
    expect(APPROVED_NEW_WORDS).toEqual([])
  })
  it.each(RETIRED)("does not use the retired or unapproved word %s", (word) => {
    const found = files.filter((f) => code(f).includes(word)).map((f) => f.split("/").pop())
    expect(found, word).toEqual([])
  })
})
