"use client"

import { FormRow } from "@/components/blocks/FormRow"
import { SettingsList } from "@/components/blocks/SettingsList"
import { TOWN_NAMES } from "@/lib/admin/types"
import { ZIP_LABEL, serviceAreaOf, zipListWords, zipsOfTown } from "@/lib/settings/service-area"
import { setTownZips } from "../settings-service-area"
import type { SettingsState } from "../settings-model"
import { CommitInput, type Apply } from "./fields"

// The service area (Dec 18 2026, the owner: anything that can change is backend data): the ZIP codes the booking form, the Season Pass checkout and the public check read to say
// whether a yard is served and which town it is in (`serviceAreaOf`). One row per town the database knows, its ZIP codes in one box under Jobber's label for a ZIP ("Zip code", as on
// Company settings). No line of what the entry is for: those words are the owner's to give.

export function ServiceArea({ state, apply }: { state: SettingsState; apply: Apply }) {
  const area = serviceAreaOf(state.settings.serviceArea)
  return (
    <SettingsList
      title="Service area"
      changes={state.changes}
      rows={TOWN_NAMES.map((town) => ({
        id: `service-area-${town}`,
        title: town,
        single: true,
        children: (
          <FormRow label={ZIP_LABEL} inline htmlFor={`service-area-${town}`}>
            <CommitInput id={`service-area-${town}`} label={`${town} ${ZIP_LABEL}`} value={zipListWords(zipsOfTown(area, town))} onCommit={(v) => apply((s, a) => setTownZips(s, town, v, a))} />
          </FormRow>
        ),
      }))}
    />
  )
}
