import { FINDINGS } from "./audit-findings"
import { DECISIONS, YOUR_QUESTIONS, type AuditSection } from "./audit-answers"

// The audit of Nov 30 2026 as a Docs page. The short version of the six reports in docs/audit/2026-11-30/. Pure: data in, a page out.

function Section({ section }: { section: AuditSection }) {
  return (
    <section aria-labelledby={section.title}>
      <h2 id={section.title} className="font-display text-2xl font-semibold text-navy">{section.title}</h2>
      {section.intro && <p className="mt-1 text-muted-foreground">{section.intro}</p>}
      <ul className="mt-3 space-y-3">
        {section.items.map((item) => (
          <li key={item.head}>
            <p className="font-semibold text-navy">{item.head}</p>
            <p>{item.body}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function AuditGuide() {
  return (
    <div className="mx-auto max-w-3xl space-y-8 px-6 py-8 text-base leading-7 text-foreground">
      <header>
        <h1 className="font-display text-3xl font-semibold text-navy">Audit, Nov 30 2026</h1>
        <p className="mt-2">Six specialist reviews of where the prototype stands. The full reports, with file and line for every finding, are in docs/audit/2026-11-30/. Nothing here has been changed in the product yet.</p>
      </header>
      <Section section={YOUR_QUESTIONS} />
      <Section section={DECISIONS} />
      {FINDINGS.map((section) => (
        <Section key={section.title} section={section} />
      ))}
    </div>
  )
}
