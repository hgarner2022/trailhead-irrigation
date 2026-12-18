"use client"

import { FormRow } from "@/components/blocks/FormRow"
import { SettingsList } from "@/components/blocks/SettingsList"
import { COMPANY_WORDS, companyOf, type CompanyField } from "@/lib/settings/company"
import { setCompany } from "../settings-company"
import type { SettingsState } from "../settings-model"
import { CommitInput, type Apply } from "./fields"

// The business's own details (Dec 18 2026, the owner: "All this should be back-end data. All these things can change."): what every text, email and customer page says for the
// company's name, phone, email and address. Jobber's Company settings, in Jobber's own labels: the entry, its two groups and every field. The first name in "Text Ryan" is stored
// (`contactName`) but has no field here until the owner gives it a label.

const DETAILS: CompanyField[] = ["name", "phone", "email"]
const ADDRESS: CompanyField[] = ["street", "city", "state", "zip"]

export function Company({ state, apply }: { state: SettingsState; apply: Apply }) {
  const company = companyOf(state.settings.company)
  const field = (f: CompanyField) => (
    <FormRow key={f} label={COMPANY_WORDS[f]} inline htmlFor={`company-${f}`}>
      <CommitInput id={`company-${f}`} label={COMPANY_WORDS[f]} className={f === "state" || f === "zip" ? "w-28" : undefined} value={f === "phone" ? company.phoneDisplay : company[f]} onCommit={(v) => apply((s, a) => setCompany(s, f, v, a))} />
    </FormRow>
  )
  return (
    <SettingsList
      title="Company settings"
      changes={state.changes}
      rows={[
        { id: "company-details", title: "Company details", single: true, children: <>{DETAILS.map(field)}</> },
        { id: "company-address", title: "Company address", single: true, children: <>{ADDRESS.map(field)}</> },
      ]}
    />
  )
}
