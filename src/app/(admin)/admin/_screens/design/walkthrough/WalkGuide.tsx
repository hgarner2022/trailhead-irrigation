"use client"

import { cn } from "@/lib/utils"
import type { Device } from "./walk-persist"
import { WHO, groupsOf, guideLine, stepsFor, type Who } from "./walk-guide"

// The guide at the top of the admin walkthrough: who you are, the steps in the order the work happens and one sentence for the step you are on. It sits above
// the screen in both the office view and the tech's, so nothing needs a loose story.

export function WalkGuide({ who, step, onWho, onStep, device, onDevice }: { who: Who; step: string | null; onWho: (w: Who) => void; onStep: (key: string) => void; device?: Device; onDevice?: (d: Device) => void }) {
  return (
    <section aria-label="Walkthrough guide" data-slot="walkthrough-guide" className="mb-4 space-y-3 rounded-lg border border-border bg-card px-4 py-3 shadow-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="type-ui-small font-semibold text-navy">Who are you?</span>
        <div role="group" aria-label="Who are you?" className="flex gap-1">
          {WHO.map((w) => (
            <button key={w.key} type="button" aria-pressed={who === w.key} onClick={() => onWho(w.key)} className={cn("min-h-9 rounded-lg border px-3 type-ui-small font-medium", who === w.key ? "border-navy bg-navy text-white" : "border-border bg-background text-foreground hover:bg-stone")}>
              {w.label}
            </button>
          ))}
        </div>
        {device && onDevice && <DeviceSwitch device={device} onDevice={onDevice} />}
      </div>
      {groupsOf(stepsFor(who)).map((g) => (
        <div key={g.title ?? "main"}>
          {g.title && <h2 className="mb-1.5 type-ui-fine font-semibold uppercase tracking-wide text-muted-foreground">{g.title}</h2>}
          <ol aria-label={g.title ?? "Steps"} className="flex flex-wrap gap-1.5">
            {g.steps.map((s, i) => (
              <li key={s.key}>
                <button type="button" aria-current={step === s.key ? "step" : undefined} onClick={() => onStep(s.key)} className={cn("min-h-9 rounded-lg border px-2.5 type-ui-small", step === s.key ? "border-primary-dark bg-primary-dark text-white" : "border-border bg-background text-foreground hover:bg-stone")}>
                  {!g.title && <span className={cn("mr-1 tabular-nums", step !== s.key && "text-muted-foreground")}>{i + 1}</span>}
                  {s.label}
                </button>
              </li>
            ))}
          </ol>
        </div>
      ))}
      <p aria-live="polite" className="type-ui-small text-foreground">{guideLine(who, step)}</p>
    </section>
  )
}

/** Desktop or Phone: the same walk, the same steps and the same place. */
export function DeviceSwitch({ device, onDevice }: { device: Device; onDevice: (d: Device) => void }) {
  return (
    <div role="group" aria-label="Device" className="ml-auto flex gap-1">
      {(["desktop", "phone"] as const).map((d) => (
        <button key={d} type="button" aria-pressed={device === d} onClick={() => onDevice(d)} className={cn("min-h-9 rounded-lg border px-3 type-ui-small font-medium capitalize", device === d ? "border-navy bg-navy text-white" : "border-border bg-background text-foreground hover:bg-stone")}>
          {d}
        </button>
      ))}
    </div>
  )
}
