import type { CompanySettings } from "@/lib/admin/types"
import { formatPhone, normalizePhone } from "@/lib/format/contact"
import { emailProblem } from "@/lib/email-check"
import { DEFAULT_COMPANY } from "./defaults"

// The business's own details (Settings, Company settings; Dec 18 2026, the owner: "All this should be back-end data. All these things can change."), read in ONE place. The saved
// `settings.company` (no migration: a key in the organization's settings JSON) is laid over the seed (`DEFAULT_COMPANY`), field by field, so a row that never saved it, or a field that
// fails its rule, reads today's values and every message, page and button says what it said before. Pure, no I/O: the server loader is `loadCompany`
// (src/lib/settings/server/company.ts), the client screens read it through `useCompany` (src/components/blocks/company-context.tsx).

export type CompanyField = keyof CompanySettings

/** The company as every reader takes it: the saved fields over the seed, and the forms a sentence, a link and a footer print. */
export interface Company extends CompanySettings {
  /** the name a text opens with: the saved `textsName`, else the company's own `name` in a text's letters */
  textsName: string
  /** "(970) 692-7270" */
  phoneDisplay: string
  /** "tel:9706927270" */
  phoneTel: string
  /** the number customers text, E.164: the one Trailhead's texts are sent from (`textingPhone`, src/lib/settings/server/texting-phone.ts), else the company's phone */
  textPhone: string
  /** `textPhone` as it prints */
  textDisplay: string
  /** "sms:9706927270": opens the customer's messages to `textPhone` */
  phoneSms: string
  /** "137 Morgan Circle North, Erie, CO 80516" */
  addressLine: string
}

const tenDigits = (e164: string) => e164.replace(/\D/g, "").slice(-10)

/**
 * A name as the opening of a text carries it: plain letters (accents dropped), only characters of the GSM-7 alphabet that count once ("&" is one), and no full stop, "!" or "?", since the opening is one
 * sentence ("Hello from Trailhead Lawn & Irrigation.").
 */
export const textSafe = (name: string) =>
  name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[\u2018\u2019]/g, "'").replace(/[^\x20-\x7E]|[.!?`^{}[\]~|\\]/g, "").replace(/\s+/g, " ").trim()

/**
 * A web address as it is stored: https in front when none was typed, the host in lower case, no slash at the end. Null for anything that is not a web address (no dot in the host, a
 * sign-in in it, another scheme, over 200 characters).
 */
export function websiteOf(raw: string): string | null {
  const typed = raw.trim()
  if (!typed || typed.length > 200 || /\s/.test(typed)) return null
  try {
    const url = new URL(/^https?:\/\//i.test(typed) ? typed : `https://${typed}`)
    if (url.username || url.password || !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(url.hostname)) return null
    return `${url.protocol}//${url.host}${url.pathname.replace(/\/+$/, "")}${url.search}`
  } catch {
    return null
  }
}

/** Why a value cannot be saved for this field, in words already used in this repo; null when it can. */
export function companyProblem(field: CompanyField, raw: unknown): string | null {
  if (typeof raw !== "string") return "That value is not valid"
  const value = raw.trim()
  if (field === "phone") return normalizePhone(value) ? null : "A phone number has ten digits. Check yours."
  if (field === "email") return emailProblem(value)
  if (field === "state") return /^[A-Za-z]{2}$/.test(value) ? null : "That value is not valid"
  if (field === "zip") return /^\d{5}(-\d{4})?$/.test(value) ? null : "That value is not valid"
  if (field === "website") return websiteOf(value) ? null : "That value is not valid"
  if (field === "textsName") return value.length > 0 && value.length <= 40 && textSafe(value) === value ? null : "That value is not valid"
  return value.length > 0 && value.length <= 120 ? null : "That value is not valid"
}

/** A field as it is stored: the phone in E.164, the email lower case, the state in capitals, the rest trimmed. */
export function cleanCompanyField(field: CompanyField, raw: string): string {
  const value = raw.trim().replace(/\s+/g, " ")
  if (field === "phone") return normalizePhone(value) ?? value
  if (field === "email") return value.toLowerCase()
  if (field === "state") return value.toUpperCase()
  if (field === "website") return websiteOf(value) ?? value
  return value
}

/** The saved details over the seed: a field missing or failing its rule reads the seed's. `textPhone` is the number customers text, handed in by a server reader; the company's phone when there is none. */
export function companyOf(saved?: Partial<CompanySettings> | null, textPhone?: string | null): Company {
  const pick = (field: Exclude<CompanyField, "textsName">) => {
    const v = saved?.[field]
    return typeof v === "string" && !companyProblem(field, v) ? cleanCompanyField(field, v) : DEFAULT_COMPANY[field]
  }
  const textsName = saved?.textsName && !companyProblem("textsName", saved.textsName) ? saved.textsName.trim() : textSafe(pick("name")) || textSafe(DEFAULT_COMPANY.name)
  const c = { name: pick("name"), phone: pick("phone"), email: pick("email"), street: pick("street"), city: pick("city"), state: pick("state"), zip: pick("zip"), contactName: pick("contactName"), website: pick("website"), textsName }
  const texting = normalizePhone(textPhone) ?? c.phone
  return { ...c, phoneDisplay: formatPhone(c.phone), phoneTel: `tel:${tenDigits(c.phone)}`, textPhone: texting, textDisplay: formatPhone(texting), phoneSms: `sms:${tenDigits(texting)}`, addressLine: `${c.street}, ${c.city}, ${c.state} ${c.zip}` }
}

/** The company at the seed's values: what a story, a test and a page with no database read. */
export const DEFAULT_COMPANY_DETAILS: Company = companyOf()

/** The stored shape of a company, without the printed forms. The name in texts is stored only when it is not the company's own, so a new company name reaches the texts too. */
export const companySettingsOf = (c: Company | CompanySettings): CompanySettings => ({ name: c.name, phone: c.phone, email: c.email, street: c.street, city: c.city, state: c.state, zip: c.zip, contactName: c.contactName, website: c.website, ...(c.textsName && c.textsName !== textSafe(c.name) ? { textsName: c.textsName } : {}) })

/** The change log's name for each field: Jobber's own labels on its Company settings page; the contact's first name is "Contact name" (the owner, Dec 18 2026). */
export const COMPANY_WORDS: Record<CompanyField, string> = {
  name: "Company name",
  phone: "Phone number",
  email: "Email address",
  street: "Street 1",
  city: "City",
  state: "State",
  zip: "Zip code",
  contactName: "Contact name",
  website: "Website URL",
  textsName: "Company name in texts",
}

/** A web address as it prints: "www.trailheadirrigation.com", the https left off. */
export const websiteWords = (website: string) => website.replace(/^https:\/\//, "")

/** A field's value as the change log prints it. */
export const companyValueWords = (field: CompanyField, value: string) => (field === "phone" ? formatPhone(value) : field === "website" ? websiteWords(value) : value)

/** A field as it reads: the name in texts is the company's own until another is saved. */
export const companyFieldOf = (c: CompanySettings, field: CompanyField): string => c[field] ?? textSafe(c.name)

// ---- the sentences that carry the details, worded exactly as they were typed before ------------------------------------------------

/** "Text or call Ryan at (970) 692-7270.": one number for both, so the company's phone (the sending number takes no calls). */
export const callLine = (c: Company = DEFAULT_COMPANY_DETAILS) => `Text or call ${c.contactName} at ${c.phoneDisplay}.`
/** "Need to change it? Text Ryan at (970) 692-7270.": the day-before text and email, past the online cut-off, with the number customers text. */
export const textLine = (c: Company = DEFAULT_COMPANY_DETAILS) => `Need to change it? Text ${c.contactName} at ${c.textDisplay}.`
/** "Call Ryan at (970) 692-7270." */
export const callAtLine = (c: Company = DEFAULT_COMPANY_DETAILS) => `Call ${c.contactName} at ${c.phoneDisplay}.`
/** "Text Ryan", the button that opens the customer's messages. */
export const textName = (c: Company = DEFAULT_COMPANY_DETAILS) => `Text ${c.contactName}`
/** "Call Ryan", the button that dials. */
export const callName = (c: Company = DEFAULT_COMPANY_DETAILS) => `Call ${c.contactName}`
/** "We couldn't save that. Try again. Text or call Ryan at (970) 692-7270." */
export const saveFailedLine = (c: Company = DEFAULT_COMPANY_DETAILS) => `We couldn't save that. Try again. ${callLine(c)}`

/** "We couldn't open the card form. Try again. Text or call Ryan at (970) 692-7270." (the pay page and a quote's deposit) */
export const noCardFormLine = (c: Company = DEFAULT_COMPANY_DETAILS) => `We couldn't open the card form. Try again. ${callLine(c)}`

/** "We couldn't find this invoice. Text or call Ryan at (970) 692-7270." (the pay page) */
export const noInvoiceLine = (c: Company = DEFAULT_COMPANY_DETAILS) => `We couldn't find this invoice. ${callLine(c)}`
