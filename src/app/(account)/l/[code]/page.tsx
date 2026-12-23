import "server-only"
import type { Metadata } from "next"
import { notFound, redirect } from "next/navigation"
import { shortLinkTarget } from "@/lib/messaging/short-link"

export const metadata: Metadata = { title: "Not found", referrer: "no-referrer", robots: { index: false, follow: false } }
export const dynamic = "force-dynamic"

/**
 * The short link in a text (`shortLinkFor`): sends the browser on (307) to the signed page it stands for, a path on this site. The page it opens checks its own token. An unknown or
 * expired code reads as the account's not-found page. The headers (no index, no cache, no Referer) are in `next.config.ts`.
 */
export default async function ShortLinkPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  const { db } = await import("@/db")
  const target = await shortLinkTarget(db(), code)
  if (!target) notFound()
  redirect(target)
}
