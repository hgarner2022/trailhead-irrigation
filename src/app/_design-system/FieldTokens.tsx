import { Grid, COLUMNS } from "@/components/ui/grid"
import { DsGroup, DsItem } from "./ds-kit"
import { FIELD_COLOURS, FIELD_HAPTICS, FIELD_ICON, FIELD_MOTION, FIELD_PAIRS, FIELD_SIZES, FIELD_TYPE, contrast } from "@/lib/field/tokens"
import { cn } from "@/lib/utils"

// The field tier's tokens, read from `src/lib/field/tokens.ts` (the one source the Expo app imports; `tokens.test.ts` keeps it equal to the web CSS). Colours with their contrast ratios, the type roles, sizes, motion, haptics and the icon rules.
// Swatches are drawn with the web's own token classes, so what is shown is what ships.

const SWATCH: Record<string, string> = {
  background: "bg-background", cream: "bg-cream", stone: "bg-stone", foreground: "bg-foreground", navy: "bg-navy", "navy-light": "bg-navy-light", border: "bg-border", "muted-foreground": "bg-muted-foreground",
  primary: "bg-primary", "primary-dark": "bg-primary-dark", positive: "bg-positive", "positive-deep": "bg-positive-deep", warning: "bg-warning", "warning-ink": "bg-warning-ink", destructive: "bg-destructive",
}

export function FieldTokens() {
  return (
    <>
      <DsGroup title="Colour" line="One light theme, designed first for direct sun. Dark mode: yes, system-driven, from the same roles inverted by lightness, built after v1 (decision 6). Status is a dot and a word, never colour alone.">
        <DsItem name="Roles" use="Use the role, never the hex. Every pair below is tested in tokens.test.ts; 7 is the outdoor rule for what is read at the gate, 4.5 is AA.">
          <Grid as="ul" cols={{ base: 2, sm: 3 }} gap="snug" align="stretch" data-slot="field-swatches">
            {Object.entries(FIELD_COLOURS).map(([name, hex]) => (
              <li key={name} className="flex items-center gap-3">
                <span aria-hidden className={`size-10 shrink-0 rounded-lg border border-border ${SWATCH[name]}`} />
                <span className="text-sm">
                  <span className="block font-semibold">{name}</span>
                  <span className="text-muted-foreground">{hex}</span>
                </span>
              </li>
            ))}
          </Grid>
        </DsItem>
        <DsItem name="Contrast, as drawn" use="Ratio of each text colour on its ground. A pair under 7 never carries text read outdoors.">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="text-muted-foreground">
                <th className="py-1">Pair</th>
                <th>Ratio</th>
                <th>Needs</th>
                <th>Used for</th>
              </tr>
            </thead>
            <tbody>
              {FIELD_PAIRS.map((p) => {
                const r = contrast(FIELD_COLOURS[p.fg], FIELD_COLOURS[p.bg])
                return (
                  <tr key={`${p.fg}-${p.bg}`} className="border-t border-border">
                    <td className="py-1">{p.fg} on {p.bg}</td>
                    <td className="tabular-nums">{r.toFixed(1)}:1</td>
                    <td>{p.min}:1 {r >= p.min ? "pass" : "FAIL"}</td>
                    <td>{p.use}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </DsItem>
      </DsGroup>
      <DsGroup title="Type" line="One system, three surfaces: these are the admin's type roles, not a second scale. The display face names things; the body face says things. Each role is one iOS text style, so Dynamic Type scales it.">
        <DsItem name="Roles" use="Type by role, never by size. On a phone the app is one step larger than the desktop, everywhere (Dec 2 2026): body 17, quiet 15, nothing under 13 (set while a field screen is mounted, base.css [data-field-type]).">
          <ul className="flex flex-col gap-4">
            {FIELD_TYPE.map((t) => (
              <li key={t.role} className={cn("grid items-baseline gap-1", COLUMNS["type-row"])}>
                <code className="text-sm">{t.cls}</code>
                <span className={t.cls}>{t.role === "figure" ? "$145" : t.role === "caption" ? "Gate code" : "206 Coal Creek Dr"}</span>
                <span className="text-sm text-muted-foreground">{t.size} pt, {t.weight}, {t.ios}. {t.use}.</span>
              </li>
            ))}
          </ul>
        </DsItem>
      </DsGroup>
      <DsGroup title="Size, shape, motion, haptics, icons">
        <DsItem name="Sizes and radius" use="Every control is at least 48 pt (tested in the page's play function); that is the only size the field adds to the admin (the admin's `touch` is 44); type, radius and colour are the admin's own, one system across the office, the customer's screens and the field.">
          <Grid as="dl" cols={{ base: 2, sm: 3 }} gapX="lg" gapY="xs" align="stretch" className="text-sm">
            {Object.entries(FIELD_SIZES).map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 border-b border-border py-1">
                <dt>{k}</dt>
                <dd className="tabular-nums font-semibold">{v} pt</dd>
              </div>
            ))}
          </Grid>
          <p className="mt-3 text-sm text-muted-foreground">Spacing is the 4 pt grid; 16 between two controls. One corner radius, 8 (rounded-lg), circles for avatars and header buttons. Elevation: a sheet is a 1 px border and the system&apos;s shadow in the app; the web draws none.</p>
        </DsItem>
        <DsItem name="Motion" use="Short, ease-out, off under Reduce Motion.">
          <ul className="text-sm">
            {FIELD_MOTION.map((m) => (
              <li key={m.name} className="border-b border-border py-1">
                <strong>{m.name}</strong> {m.ms} ms, {m.curve}. {m.use}. Reduced motion: {m.reduced}.
              </li>
            ))}
          </ul>
        </DsItem>
        <DsItem name="Haptics" use="Felt, not shown; they are the sunlight backup channel (app-design-system research, 1.3). Meaning only.">
          <ul className="text-sm">
            {FIELD_HAPTICS.map((h) => (
              <li key={h.moment} className="flex justify-between gap-4 border-b border-border py-1">
                <span>{h.moment}</span>
                <span className="font-semibold">{h.feel}</span>
              </li>
            ))}
          </ul>
        </DsItem>
        <DsItem name="Icons" use="One family, one weight. SF Symbols in the app, Lucide on the web, the same idea per screen.">
          <p className="text-sm">{FIELD_ICON.size} pt, {FIELD_ICON.stroke} px stroke, {FIELD_ICON.large} pt in an empty or error state. App: {FIELD_ICON.family.app}. Web: {FIELD_ICON.family.web}. Never a filled and an outline icon of one idea on a screen; an icon beside no word has a name for VoiceOver.</p>
        </DsItem>
      </DsGroup>
    </>
  )
}
