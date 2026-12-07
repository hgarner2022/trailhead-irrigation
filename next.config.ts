import type { NextConfig } from "next"
import { withSentryConfig } from "@sentry/nextjs/config"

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
// integration's SENTRY_AUTH_TOKEN is present, and the upload is silent otherwise. Storybook and Vitest also read this file (the Next
// framework preset loads it) and must not run the Sentry build wrapper, which only Next itself (NEXT_PHASE is set) can host.
const uploading = Boolean(process.env.SENTRY_AUTH_TOKEN)

export default process.env.NEXT_PHASE
  ? withSentryConfig(nextConfig, {
      org: process.env.SENTRY_ORG,
      project: process.env.SENTRY_PROJECT,
      authToken: process.env.SENTRY_AUTH_TOKEN,
      silent: !uploading || !process.env.CI,
      telemetry: false,
      sourcemaps: { disable: !uploading },
      widenClientFileUpload: true,
    })
  : nextConfig
