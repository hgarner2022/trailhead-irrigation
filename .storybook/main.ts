import type { StorybookConfig } from "@storybook/nextjs-vite"
import { fileURLToPath } from "node:url"

const config: StorybookConfig = {
  stories: ["../src/**/*.stories.@(ts|tsx)"],
  addons: ["@storybook/addon-docs", "@storybook/addon-a11y", "@storybook/addon-vitest"],
  framework: { name: "@storybook/nextjs-vite", options: {} },
  staticDirs: ["../public"],
  // getAdminData is server-only; stories get the fixture-only mock beside it.
  viteFinal: async (config) => {
    const existing = config.resolve?.alias
    const rest = Array.isArray(existing) ? existing : Object.entries(existing ?? {}).map(([find, replacement]) => ({ find, replacement }))
    config.resolve = {
      ...config.resolve,
      alias: [
        // the Request and Quote pages' server actions are server-only; stories get the pretend ones (they answer ok and change nothing)
        { find: /^\.\.\/\(shell\)\/requests-quotes-actions$/, replacement: fileURLToPath(new URL("./mocks/requests-quotes-actions.ts", import.meta.url)) },
        // the website sections' reads of Settings are server-only; stories get the defaults beside them
        { find: /^@\/lib\/site\/facts$/, replacement: fileURLToPath(new URL("./mocks/site-facts.ts", import.meta.url)) },
        { find: /^@\/lib\/site\/book-links$/, replacement: fileURLToPath(new URL("./mocks/site-book-links.ts", import.meta.url)) },
        { find: /^@\/lib\/admin\/data$/, replacement: fileURLToPath(new URL("../src/lib/admin/__mocks__/data.ts", import.meta.url)) },
        ...rest,
      ],
    }
    return config
  },
}
export default config
