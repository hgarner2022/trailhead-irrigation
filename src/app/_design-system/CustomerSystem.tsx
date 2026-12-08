import { StatusPill } from "@/components/blocks/StatusPill"
import { PriceLines, PriceTotal } from "@/components/blocks/PriceLines"
import { FormRow } from "@/components/blocks/FormRow"
import { StepField } from "@/components/blocks/StepField"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { DsGroup, DsItem, DsPage, DsRow } from "./ds-kit"
import { CustomerStates } from "./CustomerStates"

// Design system / Customer: the customer's components, each with its own name, one line on when to use it, and the real component. Patterns are written in docs/DESIGN.md
// ("Patterns (Nov 30 2026)", "Customer zero state", "The customer type scale"). Nothing on this page restyles anything.

const GROUPS = ["Type", "Buttons", "Status", "Forms and errors", "Cards and lists", "Zero states", "Errors and not found", "Loading"] as const

const ROLES = [
  { cls: "type-title", name: "type-title", use: "The page's one h1.", sample: "Your next visit" },
  { cls: "type-heading", name: "type-heading", use: "A section, a card, or the question over a set of options.", sample: "Pick a day" },
  { cls: "type-option", name: "type-option", use: "The name on something to choose.", sample: "Spring turn-on" },
  { cls: "type-body", name: "type-body", use: "Sentences, line items, inputs.", sample: "We'll text you the day before." },
  { cls: "type-label", name: "type-label", use: "A field's label.", sample: "Email address" },
  { cls: "type-meta", name: "type-meta", use: "A quiet second line.", sample: "Tuesday at 8 am" },
  { cls: "type-caption", name: "type-caption", use: "An overline or a short status.", sample: "Season Pass" },
  { cls: "type-value", name: "type-value", use: "A line item's value. Heavier, right aligned.", sample: "$145" },
  { cls: "type-figure", name: "type-figure", use: "The one total on a screen.", sample: "$1,405" },
] as const

export function CustomerSystem() {
  return (
    <DsPage title="Design system: Customer" intro="Everything a customer sees, built once. Each item is the real component." groups={GROUPS}>
      <DsGroup title="Type" line="Type is set by role, never by size.">
        {ROLES.map((r) => (
          <DsItem key={r.name} name={r.name} use={r.use}>
            <p className={`${r.cls} text-navy`}>{r.sample}</p>
          </DsItem>
        ))}
      </DsGroup>

      <DsGroup title="Buttons" line="One primary per screen. Everything else is an outline or a link.">
        <DsItem name="Primary" use="The one thing to do next. Large, full width on a phone.">
          <Button size="lg">Book this visit</Button>
        </DsItem>
        <DsItem name="Outline" use="A second way on: Back, Pick another day.">
          <DsRow>
            <Button size="lg">Continue</Button>
            <Button size="lg" variant="outline">Back</Button>
          </DsRow>
        </DsItem>
        <DsItem name="Destructive" use="Something hard to take back. Never the primary.">
          <Button size="lg" variant="destructive">Cancel visit</Button>
        </DsItem>
      </DsGroup>

      <DsGroup title="Status" line="A pill is a tint, a dot and one word.">
        <DsItem name="StatusPill" use="Where a visit, invoice or pass stands. Pass a label for the customer's own word.">
          <DsRow>
            <StatusPill status="active" label="Reserved" />
            <StatusPill status="scheduled" label="Booked" />
            <StatusPill status="paid" />
            <StatusPill status="overdue" />
            <StatusPill status="cancelled" label="Canceled" />
          </DsRow>
        </DsItem>
      </DsGroup>

      <DsGroup title="Forms and errors" line="A problem is said under its own field. No summary box. Continue is never off.">
        <DsItem name="FormRow" use="A label, a control, a hint and the error under it.">
          <div className="max-w-sm space-y-4">
            <FormRow label="Email address" hint="We send your receipt here." htmlFor="ds-email"><Input id="ds-email" defaultValue="andrea.dalton@example.com" /></FormRow>
            <FormRow label="Phone" error="Add a phone number we can text." htmlFor="ds-phone"><Input id="ds-phone" aria-invalid /></FormRow>
          </div>
        </DsItem>
        <DsItem name="StepField" use="Puts the error under a control that has none of its own: cards, chips.">
          <StepField error="Pick a service.">
            <DsRow>
              <Button variant="outline" size="lg">Spring turn-on</Button>
              <Button variant="outline" size="lg">Fall blowout</Button>
            </DsRow>
          </StepField>
        </DsItem>
      </DsGroup>

      <DsGroup title="Cards and lists">
        <DsItem name="Card" use="One thing a customer can read at a glance." tone="cream">
          <Card className="max-w-md">
            <CardContent className="space-y-2 p-5 pt-5">
              <p className="type-caption text-muted-foreground">Next visit</p>
              <p className="type-heading text-navy">Tuesday, May 5</p>
              <p className="type-meta text-muted-foreground">Spring turn-on, 8 zones</p>
            </CardContent>
          </Card>
        </DsItem>
        <DsItem name="PriceLines and PriceTotal" use="Every list of money: name left, value right, one total.">
          <div className="max-w-md">
            <PriceLines lines={[{ name: "Spring turn-on", value: "$145", notes: ["April to May"] }, { name: "Fall blowout", value: "$115", notes: ["October"] }]} />
            <PriceTotal value="$260" />
          </div>
        </DsItem>
      </DsGroup>

      <CustomerStates />
    </DsPage>
  )
}
