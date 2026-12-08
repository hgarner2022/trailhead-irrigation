import { defineConfig } from "vitest/config"
import react from "@vitejs/plugin-react"
import { fileURLToPath } from "node:url"
import { storybookTest } from "@storybook/addon-vitest/vitest-plugin"
import { playwright } from "@vitest/browser-playwright"

// Tests run on the business's own clock whatever the machine is set to (a laptop in Mountain time, CI in UTC). Set before any worker starts, so every worker and the Storybook browser inherit it.
process.env.TZ = "America/Denver"

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "server-only": fileURLToPath(new URL("./src/test/server-only.ts", import.meta.url)),
    },
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          environment: "jsdom",
          include: ["src/**/*.test.{ts,tsx}", "e2e/harness/**/*.test.ts"],
          setupFiles: ["./vitest.setup.ts"],
          // Each database test migrates a fresh in-memory Postgres; with the whole suite running at once (or on a shared, busy machine) that takes a while.
          // A timeout here only ever means "the machine was slow": a test that really hangs still fails, two minutes later.
          hookTimeout: 120_000,
          testTimeout: 120_000,
        },
      },
      {
        extends: true,
        // Runs every story in .storybook as a browser test (Storybook's Vitest addon).
        plugins: [storybookTest({ configDir: fileURLToPath(new URL("./.storybook", import.meta.url)) })],
        // Pre-bundled up front: found mid-run, the drag library makes Vite reload and fails the first stories (the calendar's).
        optimizeDeps: { include: ["@dnd-kit/react", "@dnd-kit/dom"] },
        test: {
          name: "storybook",
          browser: {
            enabled: true,
            headless: true,
            provider: playwright({}),
            instances: [{ browser: "chromium" }],
          },
        },
      },
    ],
  },
})
