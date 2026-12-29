// The marketing sections' read of Settings is server-only; stories get the seed's company and default prices (what the site shows with no database).
import { pricesOf } from "../../src/lib/catalogue/prices"
import { SERVICE_LIST } from "../../src/lib/services"
import { DEFAULT_COMPANY_DETAILS } from "../../src/lib/settings/company"
import { DEFAULT_REVIEW_COUNT } from "../../src/lib/settings/reviews"

export const loadSiteFacts = async () => ({ company: DEFAULT_COMPANY_DETAILS, catalogue: [...SERVICE_LIST], prices: pricesOf(SERVICE_LIST), reviewCount: DEFAULT_REVIEW_COUNT })
