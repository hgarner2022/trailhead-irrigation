/**
 * The Company settings entry's reducer (see settings-model.ts for the shape): the business's own details, which every text, email and customer page reads (`companyOf`). Each edit is
 * cleaned as the API stores it (the phone as +1 and ten digits, the email lower case, the state in capitals) and logged in Jobber's own label for the field; a value the API would
 * refuse (`companyProblem`: not a ten-digit phone, an email that is not complete, an empty field) is refused here and the field snaps back.
 */
import { COMPANY_WORDS, cleanCompanyField, companyFieldOf, companyOf, companyProblem, companySettingsOf, companyValueWords, type CompanyField } from "@/lib/settings/company"
import { record, type Actor, type SettingsState } from "./settings-model"

export function setCompany(state: SettingsState, field: CompanyField, raw: string, actor: Actor): SettingsState {
  if (companyProblem(field, raw)) return state
  const was = companySettingsOf(companyOf(state.settings.company))
  const value = cleanCompanyField(field, raw)
  if (companyFieldOf(was, field) === value) return state
  return record(state, actor, COMPANY_WORDS[field], companyValueWords(field, companyFieldOf(was, field)), companyValueWords(field, value), { ...state.settings, company: { ...was, [field]: value } })
}
