"use client"

import { useAdminBar } from "@/components/blocks/admin-bar"
import { FIELD_COLUMN } from "./field-kit"

/** Inside the office shell (the field app's one shell) the page already has the admin's gutter and width; standalone, a story draws its own column. */
export function useFieldColumn(): { inShell: boolean; column: string; bar: string } {
  const inShell = useAdminBar() !== null
  return { inShell, bar: inShell ? "w-full px-4" : FIELD_COLUMN, column: inShell ? "w-full px-0" : FIELD_COLUMN }
}
