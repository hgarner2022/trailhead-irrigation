import type { StepKey } from "./routes"

// The "Prototype only" choices under a step: the same screen in another situation the customer can be in (an empty account, an old link, a day too late to change). The first of each
// list is the usual one the walk shows. The presentation draws the buttons and the phone draws the screen; both read this list, so they cannot disagree.

export interface Situation {
  key: string
  label: string
}
const s = (key: string, label: string): Situation => ({ key, label })

export const SITUATIONS: Partial<Record<StepKey, { ask: string; options: Situation[] }>> = {
  empty: { ask: "Who opens the account?", options: [s("new", "New, April"), s("returning", "Returning, October"), s("invoice", "Invoice waiting"), s("offseason", "Off season, January"), s("alldone", "Pass, every visit complete"), s("nothingonoffer", "Nothing on offer"), s("loading", "Loading"), s("error", "Something went wrong")] },
  book: { ask: "Who is booking?", options: [s("signed", "Signed in"), s("nocard", "Signed in, no card"), s("usual", "First time"), s("typed", "Search finds nothing"), s("outside", "Outside our area"), s("off", "Repair turned off"), s("full", "No open day")] },
  account: { ask: "What is going on?", options: [s("usual", "A visit is coming"), s("asking", "We ask when"), s("tomorrow", "Visit tomorrow"), s("canceled", "Visit canceled"), s("pass", "Just bought a pass"), s("invoice", "Invoice sent"), s("pastdue", "Invoice past due"), s("passcanceled", "Pass canceled"), s("loading", "Loading")] },
  list: { ask: "How many visits?", options: [s("usual", "Some"), s("none", "None at all"), s("past", "Only past"), s("loading", "Loading")] },
  visits: { ask: "Which visit?", options: [s("usual", "Booked"), s("tomorrow", "Tomorrow"), s("told", "Time told"), s("noday", "Unscheduled"), s("nophotos", "No photos"), s("photos", "With photos"), s("paid", "Paid"), s("invoice", "Invoice out"), s("canceled", "Canceled"), s("asking", "We ask when"), s("refused", "Day refused"), s("noopen", "No open day")] },
  pay: { ask: "What does the pay link meet?", options: [s("none", "No card on file"), s("saved", "Card on file"), s("paid", "Already paid"), s("old", "Old link"), s("loading", "Loading")] },
  buypass: { ask: "When is it bought?", options: [s("april", "April"), s("january", "January"), s("july", "July"), s("october", "October"), s("december", "December"), s("website", "From the website, August"), s("loading", "Loading")] },
  receipts: { ask: "What did the visit leave?", options: [s("usual", "With photos"), s("nophotos", "No photos")] },
  pass: { ask: "What does the pass page show?", options: [s("usual", "A pass"), s("april", "Just bought"), s("none", "Never held one"), s("loading", "Loading")] },
  details: { ask: "Who is it?", options: [s("usual", "No pass"), s("prefs", "Season Pass holder"), s("loading", "Loading")] },
  quote: { ask: "Which quote link?", options: [s("usual", "A quote to answer"), s("replaced", "A quote Ryan replaced"), s("old", "An old or wrong link")] },
  oldlink: { ask: "Which link?", options: [s("visit", "A visit"), s("invoice", "An invoice"), s("error", "Something went wrong")] },
}

export const defaultSituation = (step: StepKey): string => SITUATIONS[step]?.options[0]?.key ?? ""
