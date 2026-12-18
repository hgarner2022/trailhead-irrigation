import { revalidateTag } from "next/cache"

/** The cache tag on the marketing site's facts (`loadSiteFacts`, src/lib/site/facts.ts): every static page that read them carries it. */
export const SITE_FACTS_TAG = "site-facts"

/**
 * After a save of the company's details or a service row: marks the marketing site's facts stale, so each static page that read them is rebuilt on its
 * next visit (stale-while-revalidate, the "max" profile Next recommends) and shows the saved values without a redeploy. Outside a request (a test, a
 * script, the queue) Next has nothing to revalidate and throws; that is ignored, and the pages still follow within a day (their `revalidate`).
 */
export function revalidateSiteFacts(): void {
  try {
    revalidateTag(SITE_FACTS_TAG, "max")
  } catch {
    // no Next request in scope: nothing to mark
  }
}
