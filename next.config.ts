import type { NextConfig } from "next"
import { withSentryConfig } from "@sentry/nextjs/config"
import { sentryBuildPlan } from "./src/lib/sentry/build"

const nextConfig: NextConfig = {
  // The site has several root layouts (route groups), so a URL that matches no
  // route is rendered by src/app/global-not-found.tsx with the marketing chrome.
  experimental: { globalNotFound: true },

  images: {
    formats: ["image/avif", "image/webp"],
  },

  // NOTE: www → apex redirect is handled by Vercel at the edge (Domain
  // Settings in the Vercel dashboard). Do NOT add a Next.js redirect for the
  // host here — it caused a redirect loop with Vercel's edge routing.

  async redirects() {
    return [
      // The Rachio Rebate Calculator was renamed to the Water Savings
      // Calculator. Google still indexes the old URL (with and without
      // trailing slash) and is throwing 404s. Permanent redirect preserves
      // any link equity and stops the 404s for real users coming in from
      // stale SERP entries.
      {
        source: "/smart-controllers/rachio-rebate-calculator",
        destination: "/smart-controllers/water-savings-calculator",
        permanent: true,
      },
      {
        source: "/smart-controllers/rachio-rebate-calculator/",
        destination: "/smart-controllers/water-savings-calculator",
        permanent: true,
      },
      // A separate "is it too late to blow out your sprinklers" post was
      // published and pulled the same day: it competed with the
      // when-to-winterize post for the same query. That material now lives as
      // a section inside when-to-winterize instead. The URL was live long
      // enough to reach the sitemap, so redirect rather than 404 it.
      {
        source: "/blog/too-late-to-blow-out-sprinklers",
        destination: "/blog/when-to-winterize-sprinklers-colorado",
        permanent: true,
      },
    ]
  },

  async headers() {
    const securityHeaders = [
      {
        key: "Strict-Transport-Security",
        value: "max-age=63072000; includeSubDomains; preload",
      },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "SAMEORIGIN" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      {
        key: "Permissions-Policy",
        value: "camera=(), microphone=(), geolocation=(self)",
      },
    ]

    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
      // A text's short link stands in for signing in: never indexed, never stored by a cache, never sent on as a Referer.
      {
        source: "/l/:code",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Cache-Control", value: "private, no-store" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
      // Make robots.txt and llms.txt highly cacheable
      {
        source: "/robots.txt",
        headers: [
          { key: "Content-Type", value: "text/plain; charset=utf-8" },
          { key: "Cache-Control", value: "public, max-age=3600, s-maxage=86400" },
        ],
      },
      {
        source: "/llms.txt",
        headers: [
          { key: "Content-Type", value: "text/plain; charset=utf-8" },
          { key: "Cache-Control", value: "public, max-age=3600, s-maxage=86400" },
        ],
      },
      {
        source: "/pricing.md",
        headers: [
          { key: "Content-Type", value: "text/markdown; charset=utf-8" },
          { key: "Cache-Control", value: "public, max-age=3600, s-maxage=86400" },
        ],
      },
    ]
  },
}

// Error reporting (docs/ERROR_REPORTING.md). The build needs no Sentry settings at all: source maps are uploaded only when the Vercel
// integration's SENTRY_AUTH_TOKEN, SENTRY_ORG and SENTRY_PROJECT are all present, and the upload is silent otherwise. Storybook and Vitest also
// read this file (the Next framework preset loads it) and must not run the Sentry build wrapper, which only Next itself (NEXT_PHASE is set) can host.
// The release is the commit SHA, named here so it is the same string the SDK reports (src/sentry.*.config.ts). The build log says in one line
// whether maps will upload and for which release; the same line never contains a secret.
const sentryPlan = sentryBuildPlan({
  SENTRY_AUTH_TOKEN: process.env.SENTRY_AUTH_TOKEN,
  SENTRY_ORG: process.env.SENTRY_ORG,
  SENTRY_PROJECT: process.env.SENTRY_PROJECT,
  VERCEL_GIT_COMMIT_SHA: process.env.VERCEL_GIT_COMMIT_SHA,
})
if (process.env.NEXT_PHASE === "phase-production-build") console.log(sentryPlan.line)

export default process.env.NEXT_PHASE
  ? withSentryConfig(nextConfig, {
      org: sentryPlan.org,
      project: sentryPlan.project,
      authToken: process.env.SENTRY_AUTH_TOKEN,
      silent: !sentryPlan.upload || !process.env.CI,
      telemetry: false,
      sourcemaps: { disable: !sentryPlan.upload },
      ...(sentryPlan.release ? { release: { name: sentryPlan.release } } : {}),
      widenClientFileUpload: true,
    })
  : nextConfig
