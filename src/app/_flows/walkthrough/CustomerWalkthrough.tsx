"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"
import { GROUPS, STEPS, type StepKey } from "./routes"
import { defaultSituation, SITUATIONS } from "./situations"
import { STEP_COPY } from "./step-copy"
import { ZERO_STATES } from "./zero-states"

// The customer side as a presentation (Hannah, Nov 19 2026), not a phone-width page: at laptop width, a Steps column on the left and a phone (or, switched, a
// browser window 1280 wide) in the middle. One customer's whole life is one list of steps under short headings. The phone is a real 375 by 812 device frame holding the real screens in an iframe of their own, so every width rule inside it is the
// phone's. The Steps column is the only navigation: the list, Back and Next, Start over. It sends the phone a message and is told which step
// is lit, derived by the phone from the screen it is showing. Nothing is sent anywhere.

const PHONE_ID = "customer-walkthrough-clickable--phone-walk"
const PHONE_SRC = `iframe.html?id=${PHONE_ID}&viewMode=story`
type Mode = "phone" | "desktop"
// the same iframe is resized between the two, never replaced, so switching keeps the place and everything done so far
const SIZE: Record<Mode, { w: number; h: number }> = { phone: { w: 399, h: 836 }, desktop: { w: 1280, h: 800 } }
const COLUMN = 320 + 48

function useScale(mode: Mode) {
  const [scale, set] = useState(1)
  useEffect(() => {
    const { w, h } = SIZE[mode]
    const fit = () => set(Math.min(1, (window.innerHeight - 32) / h, (window.innerWidth - COLUMN - 96) / w))
    fit()
    window.addEventListener("resize", fit)
    return () => window.removeEventListener("resize", fit)
  }, [mode])
  return scale
}

const pill = (on: boolean) => cn("min-h-10 flex-1 rounded-lg border text-sm font-medium", on ? "border-navy bg-navy text-white" : "border-input bg-background text-foreground")

export function CustomerWalkthrough() {
  const frame = useRef<HTMLIFrameElement>(null)
  const [step, setStep] = useState<StepKey | "none">("signin")
  const [run, setRun] = useState(0)
  const [mode, setMode] = useState<Mode>("phone")
  const [sit, setSit] = useState<Record<string, string>>({})
  const scale = useScale(mode)
  const { w, h } = SIZE[mode]
  const at = STEPS.findIndex((s) => s.key === step)
  const tell = useCallback((cmd: string, extra?: object) => frame.current?.contentWindow?.postMessage({ walk: "cmd", cmd, ...extra }, "*"), [])
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      const m = e.data as { walk?: string; step?: StepKey; sit?: Record<string, string> } | null
      if (m?.walk !== "state" || !m.step) return
      setStep(m.step)
      setSit(m.sit ?? {})
    }
    window.addEventListener("message", onMessage)
    return () => window.removeEventListener("message", onMessage)
  }, [])
  const choices = step !== "none" ? SITUATIONS[step] : undefined
  const phone = mode === "phone"
  return (
    <div data-slot="customer-walkthrough" className="flex min-h-svh items-start justify-center gap-12 bg-stone px-6 py-4">
      <nav aria-label="Steps" className="w-80 shrink-0">
        <div className="flex items-center justify-between gap-3">
          <h1 className="font-display text-3xl font-semibold text-navy">Steps</h1>
          <div role="group" aria-label="Screen size" className="flex w-44 gap-1">
            {(["phone", "desktop"] as const).map((m) => (
              <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} className={cn(pill(mode === m), "capitalize")}>{m}</button>
            ))}
          </div>
        </div>
        <a href="#zero-states" className="mt-2 inline-flex min-h-10 items-center px-3 text-base font-medium text-primary-dark underline underline-offset-2">Zero states, empty and error screens ↓</a>
        <div className="mt-2 flex flex-col gap-1">
          {GROUPS.map((g) => (
            <section key={g} aria-label={g}>
              <h2 className="mt-3 mb-1 px-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{g}</h2>
              <ol className="flex flex-col gap-1">
                {STEPS.filter((s) => s.group === g).map((s) => {
                  const on = s.key === step
                  const i = STEPS.indexOf(s)
                  return (
                    <li key={s.key}>
                      <button type="button" aria-current={on ? "step" : undefined} onClick={() => tell("go", { step: s.key, fresh: true })} className={cn("flex min-h-10 w-full items-center gap-3 rounded-lg px-3 text-left text-base", on ? "bg-navy font-semibold text-white" : "text-foreground hover:bg-card")}>
                        <span aria-hidden className={cn("flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold", on ? "bg-primary text-white" : "bg-card text-navy")}>{i + 1}</span>
                        {s.label}
                      </button>
                      {on && (
                        <div className="mt-2 mb-3 rounded-lg border border-border bg-card p-4">
                          <p data-slot="step-line" className="text-base text-foreground">{STEP_COPY[s.key].line}</p>
                          <div className="mt-4 flex gap-2">
                            <button type="button" disabled={at <= 0} onClick={() => tell("back")} className="min-h-(--control-touch) flex-1 rounded-lg border border-input bg-background text-base font-medium text-foreground disabled:opacity-40">‹ Back</button>
                            <button type="button" disabled={at >= STEPS.length - 1} onClick={() => tell("next")} className="min-h-(--control-touch) flex-[2] rounded-lg bg-primary-dark text-lg font-semibold text-white disabled:opacity-40">Next ›</button>
                          </div>
                          {choices && (
                            <div data-slot="prototype-control" role="group" aria-label="Prototype only" className="mt-4 border-t border-border pt-3">
                              <p className="text-sm font-semibold text-navy">Prototype only</p>
                              <p className="text-sm text-muted-foreground">{choices.ask}</p>
                              <div className="mt-2 flex flex-wrap gap-2">
                                {choices.options.map((o) => {
                                  const pressed = (sit[s.key] ?? defaultSituation(s.key)) === o.key
                                  return <button key={o.key} type="button" aria-pressed={pressed} onClick={() => tell("situation", { step: s.key, key: o.key })} className={cn(pill(pressed), "min-w-[7rem] flex-none px-3")}>{o.label}</button>
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </li>
                  )
                })}
              </ol>
            </section>
          ))}
        </div>
        <section id="zero-states" aria-label="Zero states" data-slot="zero-states" className="mt-6 scroll-mt-4">
          <h2 className="mb-1 px-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Zero states</h2>
          {ZERO_STATES.map((g) => (
            <div key={g.title} role="group" aria-label={g.title}>
              <h3 className="mt-2 px-3 text-sm font-semibold text-navy">{g.title}</h3>
              <ul className="flex flex-col gap-0.5">
                {g.states.map((z) => {
                  const on = step === z.step && (sit[z.step] ?? defaultSituation(z.step)) === z.sit
                  return (
                    <li key={`${z.step}-${z.sit}`}>
                      <button type="button" aria-pressed={on} onClick={() => tell("situation", { step: z.step, key: z.sit })} className={cn("min-h-10 w-full rounded-lg px-3 text-left text-base", on ? "bg-navy font-semibold text-white" : "text-foreground hover:bg-card")}>{z.label}</button>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </section>
        <button type="button" onClick={() => (setStep("signin"), setSit({}), setRun((n) => n + 1))} className="mt-4 min-h-(--control-touch) rounded-lg px-3 text-base font-medium text-primary-dark underline underline-offset-2">Start over</button>
      </nav>
      <div style={{ width: w * scale, height: h * scale }} className="sticky top-4 shrink-0">
        <div data-mode={mode} style={{ width: w, height: h, transform: `scale(${scale})`, transformOrigin: "top left" }} className={cn("shadow-2xl", phone ? "rounded-[52px] bg-navy p-3" : "overflow-hidden rounded-xl border border-border bg-white")}>
          <div className={cn("relative flex h-full w-full flex-col overflow-hidden bg-white", phone && "rounded-[40px]")}>
            <div aria-hidden className={cn("relative flex shrink-0 items-center bg-white text-xs font-semibold", phone ? "h-8 justify-between px-7 text-black" : "h-10 gap-3 border-b border-border bg-stone px-4 text-muted-foreground")}>
              {phone ? (
                <>
                  <span>9:41</span>
                  <span className="absolute left-1/2 top-1.5 h-5 w-24 -translate-x-1/2 rounded-full bg-black" />
                  <span>100%</span>
                </>
              ) : (
                <>
                  <span className="flex gap-1.5"><i className="size-3 rounded-full bg-border" /><i className="size-3 rounded-full bg-border" /><i className="size-3 rounded-full bg-border" /></span>
                  <span className="mx-auto w-96 rounded-md bg-white px-3 py-1 text-center font-normal">www.trailheadirrigation.com</span>
                </>
              )}
            </div>
            <iframe key={run} ref={frame} title={phone ? "The customer's phone" : "The customer's browser"} src={PHONE_SRC} className="w-full flex-1 border-0 bg-white" />
            {phone && <div aria-hidden className="flex h-5 shrink-0 items-start justify-center bg-white"><span className="mt-1 h-1 w-32 rounded-full bg-black/80" /></div>}
          </div>
        </div>
      </div>
    </div>
  )
}
