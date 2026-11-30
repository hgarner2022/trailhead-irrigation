"use client"

// A step's problems are shown the normal way: each message under its own field, in the field's own words, and focus goes to the first field that is wrong. There is no summary box
// (Hannah, Nov 26 2026; docs/DESIGN.md, "Errors under the field"). A text control takes its error through FormRow; StepField is for a control that has no error state of its own
// (the service cards, a group of chips): it outlines the control, puts the message under it and marks itself `data-invalid`, which is what the flow's focus rule looks for. Pure props.

export interface StepFieldProps {
  /** what is missing, in the field's own words; nothing is drawn while it is empty, and it goes as soon as the choice is made */
  error?: string
  children: React.ReactNode
}

export function StepField({ error, children }: StepFieldProps) {
  return (
    <div data-slot="step-field" data-invalid={error ? "true" : undefined} className={error ? "rounded-lg outline-2 outline-offset-4 outline-destructive/60" : undefined}>
      {children}
      {error && (
        <p role="alert" className="mt-3 type-meta text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
