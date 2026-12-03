// The field tier's tokens as plain TypeScript: ONE source the Design system page reads and the Expo app imports, with `tokens.test.ts` failing when it drifts from the web's CSS (src/app/tokens.css for colours, src/app/base.css for the
// field type and size variables). Pure data and one function; no React, no DOM. docs/DESIGN.md, "Field app", is the contract; docs/plans/2026-12-01-field-app-design.md says how the app uses it.

/** The colour roles the field uses, by the web's own token names (`--color-<name>`); light mode is the designed theme. */
export const FIELD_COLOURS = {
  background: "#FFFFFF",
  cream: "#FAFAF8",
  stone: "#F5F5F4",
  foreground: "#1E293B",
  navy: "#2B3544",
  "navy-light": "#3D4F63",
  border: "#E7E5E4",
  "muted-foreground": "#756E69",
  primary: "#D97706",
  "primary-dark": "#B45309",
  positive: "#15803D",
  "positive-deep": "#166534",
  warning: "#A16207",
  "warning-ink": "#854D0E",
  destructive: "#B91C1C",
} as const
export type FieldColour = keyof typeof FIELD_COLOURS

export interface ColourPair {
  fg: FieldColour
  bg: FieldColour
  /** the lowest ratio this pair may have */
  min: number
  use: string
}

/** Every pair the field draws text or a control mark in. 7 is the field's AAA rule for what is read outdoors; 4.5 is AA for the chips, whose state is also an icon and a word. */
export const FIELD_PAIRS: readonly ColourPair[] = [
  { fg: "foreground", bg: "background", min: 7, use: "Body on white" },
  { fg: "foreground", bg: "cream", min: 7, use: "Body on the screen" },
  { fg: "navy", bg: "background", min: 7, use: "Titles, stops, row names on a card" },
  { fg: "navy", bg: "cream", min: 7, use: "Titles on the screen" },
  { fg: "background", bg: "navy", min: 7, use: "The primary button, a chosen row" },
  { fg: "background", bg: "primary-dark", min: 4.5, use: "The field's one primary (AA, 18 px semibold on a 64 px button), web CTAs" },
  { fg: "muted-foreground", bg: "background", min: 4.5, use: "Never for what is read at the gate" },
  { fg: "positive-deep", bg: "background", min: 4.5, use: "Paid chip ink (over its tint it is lower, see the chip test)" },
  { fg: "warning-ink", bg: "background", min: 4.5, use: "Past its window, Unpaid" },
  { fg: "destructive", bg: "background", min: 4.5, use: "A refusal" },
]

/** WCAG 2.x contrast ratio of two #RRGGBB colours. */
export function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * bl!
  }
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x)
  return (hi! + 0.05) / (lo! + 0.05)
}

/** The type roles are the ADMIN's (one system, three surfaces, Dec 1 2026): the field app sets type by `type-admin-*` and nothing else. The list is what the Design system page shows, with the iOS text style each scales with. */
export const FIELD_TYPE = [
  { role: "title", cls: "type-admin-title", css: "--type-admin-title", size: 28, weight: 600, face: "display", ios: "Title 1 (28)", use: "A screen's title" },
  { role: "card", cls: "type-admin-card", css: "--type-admin-card", size: 20, weight: 600, face: "display", ios: "Title 3 (20)", use: "A card's title, a street on the next-visit card" },
  { role: "body", cls: "type-admin-body", css: "--type-admin-body", size: 14, weight: 400, face: "body", ios: "Subheadline (15), scaled", use: "Sentences, a facts value" },
  { role: "label", cls: "type-admin-label", css: "--type-admin-body", size: 14, weight: 500, face: "body", ios: "Subheadline medium", use: "Row names" },
  { role: "meta", cls: "type-admin-meta", css: "--type-admin-meta", size: 13, weight: 400, face: "body", ios: "Footnote (13)", use: "A quiet second line" },
  { role: "caption", cls: "type-admin-caption", css: "--type-admin-caption", size: 12, weight: 600, face: "body", ios: "Caption 1 (12)", use: "An overline; never a sentence" },
  { role: "figure", cls: "type-admin-figure", css: "--type-admin-figure", size: 36, weight: 600, face: "display", ios: "Custom, scaled with Title 1", use: "An amount" },
] as const

/** The only size the field adds: a hit area of 48 points (the admin's `touch` is 44), made with padding, never with larger type. The radius is the admin's. */
export const FIELD_SIZES = { minTarget: 48, radius: 8 } as const

export const FIELD_MOTION = [
  { name: "settle", ms: 160, curve: "ease-out", use: "A chosen row or chip settling in (the web's `.settle`)", reduced: "none" },
  { name: "sheet", ms: 280, curve: "ease-out (the system's own spring in the app)", use: "A bottom sheet rising and leaving", reduced: "fade" },
  { name: "toast", ms: 200, curve: "ease-out; closes after 10 s, 4 s with no action", use: "A banner or toast", reduced: "none" },
] as const

/** Where a haptic is felt (app-design-system research, 1.3): meaning only, never decoration; the web prototype shows none. */
export const FIELD_HAPTICS = [
  { moment: "On my way sent", feel: "notification success" },
  { moment: "Mark complete", feel: "notification success" },
  { moment: "Paid (Tap to Pay supplies its own; do not stack)", feel: "notification success" },
  { moment: "Payment declined, upload failed", feel: "notification error" },
  { moment: "A day or time chip picked", feel: "selection" },
  { moment: "A checklist box ticked", feel: "impact light" },
] as const

/** One icon family (SF Symbols in the app, Lucide on the web), 24 pt, regular weight, 2 px stroke on the web; never a filled and an outline version of one idea on a screen. */
export const FIELD_ICON = { size: 24, large: 40, stroke: 2, family: { app: "SF Symbols (expo-symbols)", web: "Lucide" } } as const
