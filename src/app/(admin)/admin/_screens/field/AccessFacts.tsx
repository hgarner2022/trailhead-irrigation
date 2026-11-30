import { accessFacts, type FieldStop } from "./field-model"

// The yard as the tech needs it at the gate (docs/audit/2026-11-30/field-app.md, sketch 2), in the Property block's own labels: gate code, must
// be home, access note, controller, backflow, zones and the contact on site. Only what the yard has is drawn; the gate code is the largest thing
// in it because it is read with a hand on the latch. A tech sees these on their own visits only (owner decision, Nov 30 2026).

export function AccessFacts({ stop }: { stop: Pick<FieldStop, "yard"> }) {
  const facts = accessFacts(stop.yard)
  if (facts.length === 0) return null
  return (
    <section aria-labelledby="field-at-property" data-slot="field-access" className="rounded-lg border border-border bg-card p-4">
      <h2 id="field-at-property" className="type-admin-card text-navy">
        At the property
      </h2>
      <dl className="mt-3 flex flex-col gap-3">
        {facts.map((f) => (
          <div key={f.label} className="flex flex-col">
            <dt className="text-base text-muted-foreground">{f.label}</dt>
            <dd className={f.label === "Gate code" ? "type-figure tracking-wide text-navy" : "text-lg text-foreground"}>{f.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
