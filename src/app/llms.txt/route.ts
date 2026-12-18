import { llmsText } from "@/lib/catalogue/published"
import { loadSiteFacts } from "@/lib/site/facts"

// /llms.txt for AI agents: the template (src/lib/site/published-text.ts) with every price and contact line written from the service rows and the
// company's details Settings edits (`loadSiteFacts`). Static, like the pages: built once, rebuilt daily and after a Settings save.
export const dynamic = "force-static"
export const revalidate = 86400

export async function GET(): Promise<Response> {
  const { prices, company } = await loadSiteFacts()
  return new Response(llmsText(prices, company), { headers: { "Content-Type": "text/plain; charset=utf-8" } })
}
