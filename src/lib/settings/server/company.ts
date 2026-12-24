import "server-only"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"
import { companyOf, type Company } from "../company"
import { textingPhone } from "./texting-phone"

/**
 * The business's own details as the organization saved them (Settings, Company settings; `settings.company`), the one read every server reader takes them from: the texts and emails, the
 * customer pages and their actions, the booking form, the handlers' refusals. With no organization id it reads the first organization (one business today), and with no database or no row it
 * reads the seed, so a page and a message always render. The number customers text comes from `textingPhone`, never from the saved row.
 */
export async function loadCompany(db?: Database, organizationId?: string): Promise<Company> {
  try {
    const database = db ?? (await import("@/db")).db()
    const query = database.select({ settings: s.organization.settings }).from(s.organization)
    const [org] = organizationId ? await query.where(eq(s.organization.id, organizationId)) : await query.limit(1)
    return companyOf(org?.settings.company, textingPhone())
  } catch (error) {
    console.warn("loadCompany: the settings could not be read, using the defaults", error)
    return companyOf(null, textingPhone())
  }
}
