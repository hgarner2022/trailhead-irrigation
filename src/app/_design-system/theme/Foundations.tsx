import type { ReactNode } from "react"
import { themeLayer } from "@/lib/theme-tokens"
import { cn } from "@/lib/utils"
import tokensCss from "../../tokens.css?raw"
import { DsGroup, DsItem, DsPage } from "../ds-kit"

// The Foundations page: EVERY token of src/app/tokens.css, read from the file itself and drawn live, so this page is the documentation and can never drift.
// A token that fits none of the groups below lands in "Other", which the story test holds empty: a new token must be given a home here.
const TOKENS = themeLayer(tokensCss)
const names = (test: (name: string) => boolean) => Object.keys(TOKENS).filter(test)
const written = (name: string) => TOKENS[name].replace(/var\(--([\w-]+)\)/g, "$1")

const SIZES = names((n) => /^text-/.test(n))
const ROLES = names((n) => /^type-/.test(n))
const FONTS = names((n) => /^font-(display|sans)$/.test(n))
const WEIGHTS = names((n) => /^font-weight-/.test(n))
const TRACKING = names((n) => /^tracking-/.test(n))
const SHADOWS = names((n) => /^shadow/.test(n))
const CONTROLS = names((n) => /^control/.test(n))
const SPACE = names((n) => /^(spacing|section-y|gutter|page)/.test(n))
const MOTION = names((n) => /^motion-/.test(n))
const SHAPE = ["radius"]
const NOT_COLOUR = new Set([...SIZES, ...ROLES, ...FONTS, ...WEIGHTS, ...TRACKING, ...SHADOWS, ...CONTROLS, ...SPACE, ...MOTION, ...SHAPE])
const isColour = (n: string) => !NOT_COLOUR.has(n) && /^(#|var\()/.test(TOKENS[n])
const COLOURS = names(isColour)
export const UNGROUPED = names((n) => !NOT_COLOUR.has(n) && !isColour(n))

const COLOUR_GROUPS: [title: string, test: (n: string) => boolean][] = [
  ["Brand", (n) => /^(primary|navy|charcoal)/.test(n)],
  ["Surfaces and ink", (n) => /^(background|foreground|cream|stone|card|popover|secondary|accent|muted|border|input|ring|row-)/.test(n)],
  ["Status", (n) => /^(success|positive|warning|destructive)/.test(n)],
  ["The admin rail", (n) => /^sidebar/.test(n)],
  ["Charts and people", (n) => /^(chart|person)/.test(n)],
]

/** One token: its name, the value as written in the file ("#D97706", or the name it points at), and a sample. */
function Row({ name, children }: { name: string; children?: ReactNode }) {
  return (
    <li data-token={name} className="grid grid-cols-[minmax(0,11rem)_minmax(0,1fr)] items-center gap-x-4 gap-y-1 border-b border-border py-2 last:border-b-0 sm:grid-cols-[13rem_14rem_minmax(0,1fr)]">
      <code className="type-admin-meta font-semibold text-foreground">--{name}</code>
      <span className="type-admin-meta break-words text-muted-foreground">{written(name)}</span>
      <span className="col-span-2 min-w-0 sm:col-span-1">{children}</span>
    </li>
  )
}
const List = ({ children }: { children: ReactNode }) => <ul className="m-0 list-none p-0">{children}</ul>
const v = (name: string) => `var(--${name})`

export function Foundations() {
  return (
    <DsPage
      title="Foundations"
      intro="Every value the look is made of: colour, fonts, type sizes, weights, letter spacing, corners, shadows, spacing, control heights and motion. This page reads src/app/tokens.css itself, so what you see is what the site and the app use."
      groups={["Colour", "Fonts", "Type sizes", "Type roles", "Weights and letter spacing", "Corners", "Shadows", "Spacing", "Control heights", "Motion"]}
    >
      <DsGroup title="Colour" line="Used as bg-, text-, border- and ring- utilities. A name that points at another shows the name it points at.">
        {COLOUR_GROUPS.map(([title, test]) => (
          <DsItem key={title} name={title} use={`${COLOURS.filter(test).length} tokens`}>
            <List>
              {COLOURS.filter(test).map((n) => (
                <Row key={n} name={n}>
                  <span className="block h-8 w-full max-w-40 rounded-lg border border-border" style={{ background: v(n) }} />
                </Row>
              ))}
            </List>
          </DsItem>
        ))}
      </DsGroup>

      <DsGroup title="Fonts" line="Two faces. The display face names things; the body face says things.">
        <DsItem name="Faces" use="font-display and font-sans">
          <List>
            {FONTS.map((n) => (
              <Row key={n} name={n}>
                <span className="text-2xl text-navy" style={{ fontFamily: v(n) }}>Less time in the yard. 0123456789</span>
              </Row>
            ))}
          </List>
        </DsItem>
      </DsGroup>

      <DsGroup title="Type sizes" line="One ladder. The text- utilities and the type roles both read it.">
        <DsItem name="The ladder" use="text-xs to text-7xl, plus the admin's in-between size and the hero's fluid size">
          <List>
            {SIZES.map((n) => (
              <Row key={n} name={n}>
                <span className="block truncate font-display leading-none text-navy" style={{ fontSize: v(n) }}>Trailhead</span>
              </Row>
            ))}
          </List>
        </DsItem>
      </DsGroup>

      <DsGroup title="Type roles" line="Screens set type by role, never by size: type-title, type-admin-body and the rest. Each role is a step of the ladder.">
        <DsItem name="Roles" use="The customer's roles, then the admin's">
          <List>
            {ROLES.map((n) => (
              <Row key={n} name={n}>
                <span className={cn("block truncate text-navy", n)}>Spring turn-on $145</span>
              </Row>
            ))}
          </List>
        </DsItem>
      </DsGroup>

      <DsGroup title="Weights and letter spacing">
        <DsItem name="Weights" use="font-normal, font-medium, font-semibold, font-bold">
          <List>
            {WEIGHTS.map((n) => (
              <Row key={n} name={n}>
                <span className="text-lg text-foreground" style={{ fontWeight: v(n) }}>We walk you through what we found</span>
              </Row>
            ))}
          </List>
        </DsItem>
        <DsItem name="Letter spacing" use="One base; the steps are worked out from it">
          <List>
            {TRACKING.map((n) => (
              <Row key={n} name={n}>
                <span className="text-base text-foreground" style={{ letterSpacing: v(n) }}>Northern Colorado</span>
              </Row>
            ))}
          </List>
        </DsItem>
      </DsGroup>

      <DsGroup title="Corners" line="One number and one corner: cards, photos, buttons and fields all use it.">
        <DsItem name="Radius" use="rounded-lg everywhere; rounded-full for circles and chips">
          <List>
            <Row name="radius">
              <span className="flex flex-wrap items-end gap-3">
                <span className="space-y-1 text-center">
                  <span className="block size-14 rounded-lg border border-navy bg-stone" />
                  <span className="block type-admin-dense text-muted-foreground">the one corner</span>
                </span>
                <span className="space-y-1 text-center">
                  <span className="block size-14 rounded-full border border-navy bg-stone" />
                  <span className="block type-admin-dense text-muted-foreground">a circle or a chip</span>
                </span>
              </span>
            </Row>
          </List>
        </DsItem>
      </DsGroup>

      <DsGroup title="Shadows" line="Five levels: a resting control, a card, a raised card, a menu, a dialog.">
        <DsItem name="Levels" use="shadow-xs to shadow-xl" tone="cream">
          <List>
            {SHADOWS.map((n) => (
              <Row key={n} name={n}>
                <span className="my-2 block h-12 w-full max-w-40 rounded-lg bg-background" style={{ boxShadow: v(n) }} />
              </Row>
            ))}
          </List>
        </DsItem>
      </DsGroup>

      <DsGroup title="Spacing" line="One unit. Every padding, gap, width and height utility is a multiple of it: p-4 is four units.">
        <DsItem name="The unit and the page rhythm" use="spacing, the section padding, the page gutter and the customer page widths">
          <List>
            {SPACE.map((n) => (
              <Row key={n} name={n}>
                <span className="block h-3 max-w-full bg-primary" style={{ width: n === "spacing" ? `calc(${v(n)} * 4)` : v(n) }} />
              </Row>
            ))}
          </List>
        </DsItem>
        <DsItem name="Steps in use" use="Multiples of the unit: 1, 2, 3, 4, 6, 8, 12, 16">
          <ul className="m-0 flex list-none flex-wrap items-end gap-4 p-0">
            {([["1", "w-1"], ["2", "w-2"], ["3", "w-3"], ["4", "w-4"], ["6", "w-6"], ["8", "w-8"], ["12", "w-12"], ["16", "w-16"]] as const).map(([step, w]) => (
              <li key={step} className="space-y-1 text-center">
                <span className={cn("block h-6 bg-primary", w)} />
                <span className="block type-admin-dense text-muted-foreground">{step}</span>
              </li>
            ))}
          </ul>
        </DsItem>
      </DsGroup>

      <DsGroup title="Control heights" line="A button, a field and a select beside each other are the same height because they read the same name.">
        <DsItem name="Heights" use="Button, Input and Select read these">
          <List>
            {CONTROLS.map((n) => (
              <Row key={n} name={n}>
                <span className="flex w-full max-w-40 items-center justify-center rounded-lg bg-navy type-admin-meta text-white" style={{ height: v(n) }}>{written(n)}</span>
              </Row>
            ))}
          </List>
        </DsItem>
      </DsGroup>

      <DsGroup title="Motion" line="Durations and easings. Everything plays once, in answer to a press, and is off under reduced motion.">
        <DsItem name="Durations and easings" use="Read by the rules in base.css">
          <List>
            {MOTION.map((n) => (
              <Row key={n} name={n} />
            ))}
          </List>
        </DsItem>
      </DsGroup>

      {UNGROUPED.length > 0 && (
        <DsGroup title="Other" line="Tokens with no home on this page yet.">
          <DsItem name="Ungrouped" use="Give each a group in Foundations.tsx">
            <List>
              {UNGROUPED.map((n) => (
                <Row key={n} name={n} />
              ))}
            </List>
          </DsItem>
        </DsGroup>
      )}
    </DsPage>
  )
}
