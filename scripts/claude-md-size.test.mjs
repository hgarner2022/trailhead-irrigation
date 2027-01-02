// CLAUDE.md is read on every message, so it holds the rules and nothing else. How a feature works goes in docs/notes/<area>.md.
// On Jan 1 2027 it had grown to 374 KB with nine notes pasted in twice; this keeps it from growing back.
import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync, existsSync } from "node:fs"

const text = readFileSync(new URL("../CLAUDE.md", import.meta.url), "utf8")
const MAX_LINES = 160
const MAX_BYTES = 16_000

test("CLAUDE.md stays short: a new note goes in docs/notes/, not here", () => {
  assert.ok(text.split("\n").length <= MAX_LINES, `CLAUDE.md is over ${MAX_LINES} lines: move the note to docs/notes/<area>.md`)
  assert.ok(Buffer.byteLength(text) <= MAX_BYTES, `CLAUDE.md is over ${MAX_BYTES} bytes: move the note to docs/notes/<area>.md`)
})
test("no line is a long note", () => {
  const long = text.split("\n").filter((line) => line.length > 700)
  assert.deepEqual(long.map((line) => line.slice(0, 60)), [])
})
test("every file it points at exists", () => {
  const paths = [...text.matchAll(/`((?:docs|src|scripts|e2e)\/[^`*<> ]+\.(?:md|ts|tsx|mjs|css))`/g)].map((m) => m[1])
  assert.ok(paths.length > 20)
  assert.deepEqual(paths.filter((p) => !existsSync(new URL(`../${p}`, import.meta.url))), [])
})
