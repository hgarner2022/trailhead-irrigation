import { checklistFor } from "@/lib/checklists"

/**
 * The template a service's visits are checked against: the saved one, else the default for its key or kind (`src/lib/checklists.ts`). A saved empty
 * list is a saved choice: no checklist. Null means it was never saved.
 */
export const templateOf = (service: { key: string; kind: string; checklistTemplate: readonly string[] | null }): string[] =>
  service.checklistTemplate ? [...service.checklistTemplate] : [...checklistFor(service)]
