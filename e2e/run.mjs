// `npm run test:e2e`: build the real app with the end-to-end environment (e2e/harness/env.mjs), then run Playwright, which starts the
// throwaway database and the app (playwright.config.ts). `--no-build` reuses the last build. Extra arguments go to Playwright.
import { spawnSync } from "node:child_process"
import { e2eEnv } from "./harness/env.mjs"

const args = process.argv.slice(2)
const noBuild = args.includes("--no-build")
const env = e2eEnv()
const run = (command, commandArgs) => {
  const result = spawnSync(command, commandArgs, { stdio: "inherit", env })
  if (result.status !== 0) process.exit(result.status ?? 1)
}
if (!noBuild) run("npx", ["next", "build"])
run("npx", ["playwright", "test", ...args.filter((a) => a !== "--no-build")])
