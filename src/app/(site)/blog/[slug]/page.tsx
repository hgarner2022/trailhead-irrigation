import { Fragment } from "react"
import { Grid } from "@/components/ui/grid"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { BLOG_POSTS, getBlogPost, getReadingTime } from "@/lib/blog"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { TAP_44 } from "@/components/sections/tap-target"
import { Separator } from "@/components/ui/separator"
import { Card, CardContent } from "@/components/ui/card"
import Link from "next/link"
import Image from "next/image"
import { ArrowLeft } from "lucide-react"
import { SectionHeader } from "@/components/sections/SectionHeader"
import { loadSiteFacts } from "@/lib/site/facts"
import { blowoutClosed, bookLink, bookLinkForPath, type BookLinks } from "@/lib/booking-links"
import { JOBBER_BOOK_PATH } from "@/lib/nav"
import { NotBookingBlowouts } from "@/components/sections/NotBookingBlowouts"
import { closedPassHref, loadBookLinks } from "@/lib/site/book-links"
import { blogPostJsonLd, breadcrumbJsonLd, siteConfig } from "@/lib/seo"

export function generateStaticParams() {
  return BLOG_POSTS.map((post) => ({ slug: post.slug }))
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const post = getBlogPost(slug)
  if (!post) return { title: "Post Not Found" }

  // metaTitle is the search-results headline, set only on posts whose on-page
  // <h1> runs past the ~60 chars Google shows. The <h1> keeps the full title.
  const title = post.metaTitle ?? post.title
  // Excerpts are written as on-page prose and most run well over 160 chars,
  // which search engines cut mid-sentence. metaDescription is the version
  // written to fit; the truncation is only a guard for posts missing one.
  const description = post.metaDescription ?? truncate(post.excerpt, 157)
  const image = `${siteConfig.url}${post.image}`

  return {
    // Absolute, so layout.tsx's "%s | Trailhead Lawn & Irrigation" template
    // doesn't append 30 characters that never render. Post titles are already
    // long enough that Google truncates around 60 chars, so the brand suffix
    // was always cut off. Keeping it only pushed the tag over length, which
    // Bing reports as an error and which invites Google to rewrite the title
    // rather than use it as written.
    title: { absolute: title },
    description,
    alternates: { canonical: `${siteConfig.url}/blog/${post.slug}` },
    openGraph: {
      title,
      description,
      url: `${siteConfig.url}/blog/${post.slug}`,
      type: "article",
      publishedTime: post.date,
      authors: ["Ryan Garner"],
      // Without this, Next drops the site-wide openGraph.images from
      // layout.tsx as soon as a page defines its own openGraph object, which
      // is why every post was shipping with no og:image at all.
      images: [{ url: image, alt: post.title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  }
}

/** Cut to a whole word, so a fallback description never ends mid-word. */
function truncate(text: string, max: number): string {
  if (text.length <= max) return text
  const cut = text.slice(0, max)
  return cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:.\s]+$/, "") + "…"
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
}

// The link a post writes for booking a blowout.
const BLOWOUT_LINK = `${JOBBER_BOOK_PATH}?service=winterization`

// A booking link inside a post's words (`/book`, `/book?service=winterization`) goes through the one booking helper like every button.
function renderInlineFormatting(text: string, book: BookLinks) {
  const parts = text.split(/(\*\*.*?\*\*|\[[^\]]+\]\([^)]+\))/g)
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={i} className="text-foreground font-semibold">
          {part.slice(2, -2)}
        </strong>
      )
    }
    const linkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/)
    if (linkMatch) {
      const [, label, written] = linkMatch
      // A blowout booking link while it is not bookable: the post's words stay, unlinked; the line and the Season Pass button follow the first such block.
      if (written === BLOWOUT_LINK && blowoutClosed(book)) return label
      const href = bookLinkForPath(book, written)
      const isExternal = /^https?:\/\//.test(href)
      if (isExternal) {
        return (
          <a
            key={i}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary-dark hover:underline font-semibold"
          >
            {label}
          </a>
        )
      }
      return (
        <Link
          key={i}
          href={href}
          className="text-primary-dark hover:underline font-semibold"
        >
          {label}
        </Link>
      )
    }
    return part
  })
}

function getHeadings(content: string): { text: string; id: string }[] {
  return content
    .split("\n\n")
    .filter((block) => block.startsWith("## "))
    .map((block) => {
      const text = block.replace("## ", "")
      return { text, id: slugify(text) }
    })
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  // The phone (and email and address) are the company's, from Settings (`loadSiteFacts`), read when the page is built.
  const { company } = await loadSiteFacts()
  const book = await loadBookLinks()
  const { slug } = await params
  const post = getBlogPost(slug)
  if (!post) notFound()

  const headings = getHeadings(post.content)
  const passHref = closedPassHref(book)
  const blocks = post.content.split("\n\n")
  const noticeAfter = passHref ? blocks.findIndex((block) => block.includes(`](${BLOWOUT_LINK})`)) : -1
  const showToc = headings.length >= 4
  const readingTime = getReadingTime(post.content)

  const relatedPosts = post.relatedSlugs
    ? BLOG_POSTS.filter((p) => post.relatedSlugs!.includes(p.slug)).slice(0, 3)
    : BLOG_POSTS.filter((p) => p.slug !== post.slug).slice(0, 3)

  return (
    <article className="bg-background section-padding-y">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(blogPostJsonLd(post)),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbJsonLd([
              { name: "Home", url: siteConfig.url },
              { name: "Blog", url: `${siteConfig.url}/blog` },
              { name: post.title, url: `${siteConfig.url}/blog/${post.slug}` },
            ])
          ),
        }}
      />
      <div className="container-padding-x mx-auto max-w-3xl">
        {/* Back link */}
        <Link
          href="/blog"
          className={cn(TAP_44, "inline-flex items-center gap-1.5 type-site-small text-muted-foreground hover:text-foreground transition-colors mb-8")}
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Blog
        </Link>

        {/* Post header */}
        <header className="mb-8">
          <div className="flex items-center gap-3 type-site-small text-muted-foreground mb-2">
            <time dateTime={post.date}>
              {new Date(post.date).toLocaleDateString("en-US", {
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            </time>
            <span aria-hidden="true">&middot;</span>
            <span>{readingTime} min read</span>
          </div>
          <h1 className="type-site-title text-foreground mb-4">
            {post.title}
          </h1>
          <div className="flex items-center gap-3">
            <Link href="/about" className="relative h-11 w-11 rounded-full overflow-hidden shrink-0 ring-2 ring-border hover:ring-primary/50 transition-shadow">
              <Image
                src="/images/ryan-avatar.jpg"
                alt="Ryan Garner"
                fill
                sizes="44px"
                className="object-cover"
              />
            </Link>
            <div className="flex flex-col leading-tight">
              <Link href="/about" className="type-site-small font-semibold text-foreground hover:text-primary transition-colors">
                Ryan Garner
              </Link>
              <span className="type-site-fine text-muted-foreground">
                Founder &middot; Trailhead Lawn &amp; Irrigation
              </span>
            </div>
          </div>
        </header>

        {/* Table of contents */}
        {showToc && (
          <nav
            aria-label="Table of contents"
            className="mb-10 p-5 bg-stone rounded-lg border border-border"
          >
            <p className="type-site-small font-semibold text-foreground mb-3">
              In this article
            </p>
            <ul className="flex flex-col gap-1.5">
              {headings.map((heading) => (
                <li key={heading.id}>
                  <a
                    href={`#${heading.id}`}
                    className="type-site-small text-muted-foreground hover:text-primary transition-colors"
                  >
                    {heading.text}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        )}

        {/* Post content */}
        <div className="flex flex-col gap-4">
          {blocks.map((block, i) => {
            const element = (() => {
              if (block.startsWith("## ")) {
                const text = block.replace("## ", "")
                return (
                  <h2
                    key={i}
                    id={slugify(text)}
                    className="type-site-sub text-foreground mt-6 mb-2 scroll-mt-24"
                  >
                    {text}
                  </h2>
                )
              }
              if (block.startsWith("### ")) {
                const text = block.replace("### ", "")
                return (
                  <h3
                    key={i}
                    className="type-site-xl font-semibold text-foreground mt-4 mb-1"
                  >
                    {text}
                  </h3>
                )
              }
              if (block.startsWith("- ")) {
                const items = block
                  .split("\n")
                  .map((line) => line.replace(/^- /, ""))
                return (
                  <ul
                    key={i}
                    className="list-disc pl-6 flex flex-col gap-2 my-2"
                  >
                    {items.map((item, j) => (
                      <li key={j} className="text-muted-foreground">
                        {renderInlineFormatting(item, book)}
                      </li>
                    ))}
                  </ul>
                )
              }
              if (/^\d+\. /.test(block)) {
                const items = block
                  .split("\n")
                  .map((line) => line.replace(/^\d+\.\s*/, ""))
                return (
                  <ol
                    key={i}
                    className="list-decimal pl-6 flex flex-col gap-2 my-2"
                  >
                    {items.map((item, j) => (
                      <li key={j} className="text-muted-foreground">
                        {renderInlineFormatting(item, book)}
                      </li>
                    ))}
                  </ol>
                )
              }
              return (
                <p
                  key={i}
                  className="text-muted-foreground leading-relaxed"
                >
                  {renderInlineFormatting(block, book)}
                </p>
              )
            })()
            if (!passHref || i !== noticeAfter) return element
            return (
              <Fragment key={i}>
                {element}
                <NotBookingBlowouts passHref={passHref} className="items-start text-foreground" />
              </Fragment>
            )
          })}
        </div>

        {/* Related posts */}
        {relatedPosts.length > 0 && (
          <>
            <Separator className="my-12" />
            <div className="mb-12">
              <SectionHeader title="Related articles" align="left" className="mb-6" />
              <Grid cols={{ base: 1, sm: 3 }} gap="md" align="stretch">
                {relatedPosts.map((related) => (
                  <Link key={related.slug} href={`/blog/${related.slug}`}>
                    <Card className="h-full hover:shadow-md transition-shadow">
                      <CardContent className="p-4">
                        <p className="type-site-fine text-muted-foreground mb-1">
                          {new Date(related.date).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          })}
                        </p>
                        <p className="type-site-small font-semibold text-foreground leading-snug">
                          {related.title}
                        </p>
                      </CardContent>
                    </Card>
                  </Link>
                ))}
              </Grid>
            </div>
          </>
        )}

        <Separator className="my-12" />

        {/* CTA */}
        <div className="text-center flex flex-col items-center gap-4">
          <SectionHeader
            title="Need irrigation help?"
            description="Contact Trailhead Lawn & Irrigation for professional service in Weld County, Erie and Longmont."
          />
          <div className="flex gap-3">
            <Link
              href={bookLink(book)}
              className={cn(buttonVariants(), "max-md:h-11")}
            >
              Book Online
            </Link>
            <a
              href={company.phoneTel}
              className={cn(buttonVariants({ variant: "outline" }), "max-md:h-11")}
            >
              Call {company.phoneDisplay}
            </a>
          </div>
        </div>
      </div>
    </article>
  )
}
