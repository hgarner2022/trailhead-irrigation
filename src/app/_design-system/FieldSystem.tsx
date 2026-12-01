"use client"

import { DsPage } from "./ds-kit"
import { FieldComponents } from "./FieldComponents"
import { FieldMap } from "./FieldMap"
import { FieldTokens } from "./FieldTokens"

// The Field app page of the Design system (docs/DESIGN.md, "Field app"): the tokens, every component with its states, the screen map, the icon sketch and the build-readiness list. Zero invented components: each is a block under
// src/components/blocks/field or an existing admin block restyled by the field roles.

export function FieldSystem() {
  return (
    <DsPage title="Field app" intro="The Trailhead iPhone app for the team: My day for the field, Everything for the office, one set of tokens and components. Read it with docs/plans/2026-12-01-field-app-research.md and 2026-12-01-field-app-design.md." groups={["Colour", "Type", "Size, shape, motion, haptics, icons", "Actions", "Status and lists", "Containers and choices", "Entry, photos and search", "Chrome and feedback", "Screen map", "App icon and name", "Build readiness"]}>
      <FieldTokens />
      <FieldComponents />
      <FieldMap />
    </DsPage>
  )
}
