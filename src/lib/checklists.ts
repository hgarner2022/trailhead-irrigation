/**
 * The checklist TEMPLATE of each service (design, not migrated: `service.checklist_template` in docs/DATA_MODEL.md). An ordered list of item labels, no prices.
 * A visit gets a COPY when it is made, so editing a template later never changes a past visit. The words are only what the service's own page or its
 * catalogue description already says the visit does (sources named per entry); a service with no entry has no template and its Checklist card says where to set one up.
 * Looked up by the service's key first, then its kind (so every zone band of a turn-on shares one), by `checklistFor`.
 */

/** Sources: /spring-turn-on (the five steps), /sprinkler-repair (the four steps and the FAQ "We run every zone and find the problem"), the catalogue descriptions in services.ts (inspection, blowout, Rachio, installation). */
export const CHECKLISTS: Record<string, readonly string[]> = {
  "turn-on": ["Inspect the backflow preventer", "Pressurize the system slowly", "Run every zone and walk the yard", "Program the controller", "Tell you what we found"],
  inspection: ["Adjust heads", "Check the backflow and manifold for leaks", "Program the controller", "Water efficiency evaluation"],
  blowout: ["Hook up the compressor", "Blow out every zone", "Ready the backflow for winter", "Ready the controller for winter"],
  repair: ["Run every zone", "Find the problem", "Fix small problems where we can", "Price anything bigger first", "Show you what we did"],
  "rachio-install": ["Mount and wire the controller to your valves", "Set up the Wi-Fi", "Name the zones", "Build the schedules", "Walk you through the app"],
  install: ["Lay out the zones from your water pressure and flow", "Match heads and rotors per zone", "Set the controller and the backflow assembly", "Full system walkthrough"],
  // A larger repair, consult, water efficiency, aeration and lights have no template yet.
  "repair-large": [],
}

/** The template for a service: its own key first, else its kind; empty when there is none. */
export const checklistFor = (service: { key: string; kind: string }): readonly string[] => CHECKLISTS[service.key] ?? CHECKLISTS[service.kind] ?? []
