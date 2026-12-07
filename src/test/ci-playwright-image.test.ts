// @vitest-environment node
import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

// The Story tests job runs inside Playwright's own image (no apt-get on the runner). The image's browsers are the ones its Playwright
// version expects, so its tag has to stay equal to the version package-lock.json installs.
describe("CI Playwright image", () => {
  it("is the same version as the installed playwright", () => {
    const lock = JSON.parse(readFileSync("package-lock.json", "utf8")) as { packages: Record<string, { version: string }> }
    const workflow = readFileSync(".github/workflows/ci.yml", "utf8")
    // Every job that runs a browser (Story tests, End to end) uses the image.
    const tags = [...workflow.matchAll(/container:\s*mcr\.microsoft\.com\/playwright:v(\d+\.\d+\.\d+)/g)].map((m) => m[1])
    expect(tags.length).toBeGreaterThanOrEqual(2)
    for (const tag of tags) expect(tag).toBe(lock.packages["node_modules/playwright"].version)
  })
})
