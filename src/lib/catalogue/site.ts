import "server-only"
import { cache } from "react"
import { loadCatalogue } from "./load"
import { pricesOf, type Prices } from "./prices"

// What a marketing page reads: the catalogue and its prices, loaded once per render (React `cache`) so a page and the layout share one query.
// A page that reads it exports `revalidate = 86400`: a price saved in Settings reaches it within a day, or at once on a redeploy.

/** The active service rows, the defaults when the database cannot be read. */
export const siteCatalogue = cache(() => loadCatalogue())

/** Every published price, from the same rows. */
export const sitePrices = cache(async (): Promise<Prices> => pricesOf(await siteCatalogue()))
