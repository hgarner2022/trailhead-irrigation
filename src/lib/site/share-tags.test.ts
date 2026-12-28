import { readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { siteConfig, withShare } from "@/lib/seo"

const SITE = join(process.cwd(), "src/app/(site)")
/** The layout holds the homepage's own tags, a blog post writes its article tags, and a not-found page is never shared. */
const OWN_TAGS = ["layout.tsx", "blog/[slug]/page.tsx", "not-found.tsx"]

const files = (readdirSync(SITE, { recursive: true }) as string[]).filter((f) => /(page|layout)\.tsx$/.test(f) && !OWN_TAGS.includes(f))

describe("a marketing page's sharing tags", () => {
  it("are the page's own title, description and address", () => {
    const meta = withShare({ title: "Sprinkler Pricing in Erie, CO", description: "Prices.", alternates: { canonical: `${siteConfig.url}/pricing` } })
    expect(meta.openGraph).toMatchObject({ title: "Sprinkler Pricing in Erie, CO", description: "Prices.", url: `${siteConfig.url}/pricing` })
    expect(meta.twitter).toMatchObject({ title: "Sprinkler Pricing in Erie, CO", description: "Prices." })
    expect(meta.title).toBe("Sprinkler Pricing in Erie, CO")
  })

  it.each(files)("%s wraps its metadata in withShare", (file) => {
    const source = readFileSync(join(SITE, file), "utf8")
    if (!/export (const metadata|async function generateMetadata)/.test(source)) return
    expect(source).toContain("withShare(")
  })
})
