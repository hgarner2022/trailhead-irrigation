"use client"

import { FormRow } from "@/components/blocks/FormRow"
import { SettingsList } from "@/components/blocks/SettingsList"
import { DEFAULT_SEASON_PASS } from "@/lib/settings/defaults"
import { seasonPassOf } from "@/lib/settings/season-windows"
import type { SettingsState } from "../settings-model"
import { setSeasonPass } from "../settings-season"
import { MonthDayField } from "./MonthDayField"
import { CommitInput, type Apply } from "./fields"

/** The Season Pass's own group: when a customer picks the day themselves, and which days are "Our recommended". The same three saved values as the live "Season Pass timing" row. */
export function SeasonPassGroup({ state, apply }: { state: SettingsState; apply: Apply }) {
  const v = seasonPassOf(state.settings.seasonPass ?? DEFAULT_SEASON_PASS)
  return (
    <SettingsList
      changes={state.changes}
      title="Season Pass"
      headingId="settings-season-pass-title"
      description="How a customer who buys a Season Pass gets a day for each visit."
      rows={[
        {
          id: "season-pass-pick",
          title: "Picking the day",
          single: true,
          children: (
            <FormRow label="Customer picks the day" inline htmlFor="season-pass-days" hint="A visit that can be booked now, or within this many days, gets its exact day and time picked when the pass is bought. A visit further away gets a Preference instead, and we set the day about two weeks before.">
              <div className="flex items-center gap-2">
                <CommitInput id="season-pass-days" type="number" min={1} max={60} label="Pick a day when a visit is within this many days" className="w-28" value={v.exactWithinDays} onCommit={(n) => apply((s, a) => setSeasonPass(s, "exactWithinDays", Number(n), a))} />
                <span className="type-admin-body text-muted-foreground">days ahead</span>
              </div>
            </FormRow>
          ),
        },
        {
          id: "season-pass-recommended",
          title: "Spring turn-on Preference",
          subtitle: "The three choices a customer sees: Early season, Our recommended, Late season",
          children: (
            <>
              <FormRow label="Our recommended starts" inline htmlFor="season-pass-from">
                <MonthDayField id="season-pass-from" label="Turn-on recommended from" value={v.recommendedFrom} onCommit={(d) => apply((s, a) => setSeasonPass(s, "recommendedFrom", d, a))} />
              </FormRow>
              <FormRow label="Our recommended ends" inline htmlFor="season-pass-to">
                <MonthDayField id="season-pass-to" label="Turn-on recommended to" value={v.recommendedTo} onCommit={(d) => apply((s, a) => setSeasonPass(s, "recommendedTo", d, a))} />
              </FormRow>
              <p className="type-admin-meta text-muted-foreground lg:col-span-2">The days before are Early season. The days after are Late season.</p>
            </>
          ),
        },
      ]}
    />
  )
}

