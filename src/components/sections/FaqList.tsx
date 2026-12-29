import Link from "next/link"
import { cn } from "@/lib/utils"
import { TAP_44 } from "@/components/sections/tap-target"

export type FaqItem = {
  question: string
  answer: string
  /** Optional "Learn more" link rendered below the answer. */
  relatedLink?: { href: string; label: string }
  /** Keeps this answer out of the description Google shows under the page's link (`data-nosnippet`); a visitor reads it as any other. */
  noSnippet?: boolean
}

// Shared FAQ accordion using native <details> (zero JS, accessible by
// default, no hydration cost). Replaces 9 copy-pasted variants across
// the site.

type FaqListProps = {
  faqs: FaqItem[]
  /** Card background color — defaults to "background"; use "cream" for cards on a white page bg. */
  itemBg?: "background" | "cream"
  className?: string
}

export function FaqList({ faqs, itemBg = "cream", className }: FaqListProps) {
  const itemBgClass = itemBg === "cream" ? "bg-cream" : "bg-background"
  return (
    <div className={cn("flex flex-col gap-4", className)}>
      {faqs.map((faq) => (
        <details
          key={faq.question}
          className={cn(
            "group border border-border rounded-lg",
            itemBgClass
          )}
        >
          <summary className="flex cursor-pointer items-center justify-between p-5 font-semibold text-foreground">
            {faq.question}
            <span className="ml-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180">
              &#9662;
            </span>
          </summary>
          <div data-nosnippet={faq.noSnippet ? "" : undefined} className="px-5 pb-5 flex flex-col gap-3">
            <p className="text-muted-foreground leading-relaxed">
              {faq.answer}
            </p>
            {faq.relatedLink && (
              <Link
                href={faq.relatedLink.href}
                className={cn(TAP_44, "type-site-small text-primary-dark hover:underline font-semibold w-fit")}
              >
                {faq.relatedLink.label}
              </Link>
            )}
          </div>
        </details>
      ))}
    </div>
  )
}
