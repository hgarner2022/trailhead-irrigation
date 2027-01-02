"use client"

import { FormRow } from "@/components/blocks/FormRow"
import { SettingsList } from "@/components/blocks/SettingsList"
import { COMPANY_WORDS, callLine, companyOf, websiteWords, type CompanyField } from "@/lib/settings/company"
import { setCompany } from "../settings-company"
import type { SettingsState } from "../settings-model"
import { CommitInput, type Apply } from "./fields"

// The business's own details (Dec 18 2026, the owner: "All this should be back-end data. All these things can change."): what every text, email and customer page says for the
// company's name, phone, email and address. Jobber's Company settings, in Jobber's own labels and order: the entry, its two groups and every field (Website URL since Jan 1 2027, after the phone as Jobber has it). The first name in "Text Ryan" is "Contact name"
// (`contactName`; the owner's label, Dec 18 2026), and its hint is the sentence customers read, as it stands now (`callLine`), so the box shows what it changes.

const DETAILS: CompanyField[] = ["name", "phone", "website", "email", "contactName"]
const ADDRESS: CompanyField[] = ["street", "city", "state", "zip"]

export function Company({ state, apply }: { state: SettingsState; apply: Apply }) {
  const company = companyOf(state.settings.company)
  const field = (f: CompanyField) => (
    <FormRow key={f} label={COMPANY_WORDS[f]} inline htmlFor={`company-${f}`} hint={f === "contactName" ? callLine(company) : undefined}>
      <CommitInput id={`company-${f}`} label={COMPANY_WORDS[f]} className={f === "state" || f === "zip" ? "w-28" : undefined} value={f === "phone" ? company.phoneDisplay : f === "website" ? websiteWords(company.website) : company[f]} onCommit={(v) => apply((s, a) => setCompany(s, f, v, a))} />
    </FormRow>
  )
  return (
    <SettingsList
      title="Company settings"
      changes={state.changes}
      rows={[
        { id: "company-details", title: "Company details", single: true, children: <>{[...DETAILS, ...ADDRESS].map(field)}</> },
      ]}
    />
  )
}
