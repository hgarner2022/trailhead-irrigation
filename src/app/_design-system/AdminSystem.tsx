import { Mail } from "lucide-react"
import { StatusPill } from "@/components/blocks/StatusPill"
import { FormRow } from "@/components/blocks/FormRow"
import { Notice } from "@/components/blocks/Notice"
import { TextLink } from "@/components/blocks/TextLink"
import { SectionHeading } from "@/components/blocks/SectionHeading"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { DsGroup, DsItem, DsPage, DsRow } from "./ds-kit"
import { AdminStates } from "./AdminStates"
import { AdminOverlays } from "./AdminOverlays"
import { AdminRoles } from "./AdminRoles"

// Design system / Admin: the office's components, each with its name, one line on when to use it, and the real component. Written in docs/DESIGN.md (the admin type scale,
// "Patterns (Nov 30 2026)", Tables, Links, The recipe). Nothing on this page restyles anything.

const GROUPS = ["Type", "Buttons", "Links", "Status", "Notices", "Forms and errors", "Zero states", "Errors and not found", "Lists", "Dialogs and panels", "Roles"] as const

const ROLES = [
  { cls: "type-admin-title", use: "The one h1 of a list page and a record page.", sample: "Jobs" },
  { cls: "type-admin-card", use: "The title of a card, a Settings entry, an empty state.", sample: "Payments" },
  { cls: "type-admin-section", use: "A part inside a card or a panel.", sample: "At the property" },
  { cls: "type-admin-body", use: "Sentences, cells, facts.", sample: "1450 Main St, Erie. Gate code on file." },
  { cls: "type-admin-label", use: "A field's label, a name in a facts list.", sample: "Access note" },
  { cls: "type-admin-meta", use: "A quiet second line.", sample: "Spring turn-on, Tue Apr 28" },
  { cls: "type-admin-caption", use: "An overline or a short status. Never a sentence.", sample: "Unscheduled" },
  { cls: "type-admin-dense", use: "A visit on the calendar. A name and a time.", sample: "Reyes, 9:00 am" },
  { cls: "type-admin-figure", use: "The number on a stat tile.", sample: "$12,480" },
] as const

export function AdminSystem() {
  return (
    <DsPage title="Design system: Admin" intro="Everything the office sees, built once. Each item is the real component." groups={GROUPS}>
      <DsGroup title="Type" line="Type is set by role. The display face names things, the body face says things.">
        {ROLES.map((r) => (
          <DsItem key={r.cls} name={r.cls} use={r.use}>
            <p className={`${r.cls} text-navy`}>{r.sample}</p>
          </DsItem>
        ))}
        <DsItem name="SectionHeading" use="The heading of a part of a screen, with an optional quiet action at the right.">
          <SectionHeading action={<TextLink href="#edit">Edit</TextLink>}>At the property</SectionHeading>
        </DsItem>
      </DsGroup>

      <DsGroup title="Buttons" line="One filled primary per screen or footer. The rest are outlines, links or live under More.">
        <DsItem name="Primary" use="The next step. One only.">
          <Button>Mark complete</Button>
        </DsItem>
        <DsItem name="Outline and ghost" use="A second action, and a quiet one.">
          <DsRow>
            <Button variant="outline">Move</Button>
            <Button variant="ghost">Edit</Button>
          </DsRow>
        </DsItem>
        <DsItem name="Destructive" use="Hard to take back. Always behind a ConfirmDialog.">
          <Button variant="destructive">Cancel visit</Button>
        </DsItem>
        <DsItem name="Compact" use="A toolbar button on a grid: Columns, Export, Clear filters.">
          <Button className="h-(--control-compact) px-3" variant="outline">Clear filters</Button>
        </DsItem>
      </DsGroup>

      <DsGroup title="Links" line="A link goes somewhere. In a row, the first cell is the one link.">
        <DsItem name="TextLink" use="Navigation. With no href it is a button on the same look.">
          <div className="flex flex-col items-start gap-1">
            <TextLink href="#job">Open the job</TextLink>
            <TextLink onClick={() => undefined}>Edit</TextLink>
            <TextLink onClick={() => undefined} tone="destructive" weight="medium">Refund</TextLink>
          </div>
        </DsItem>
      </DsGroup>

      <DsGroup title="Status" line="A pill is a tint, a dot and one word. Under a title or at a row's right, never in a cell.">
        <DsItem name="StatusPill" use="Where a job, visit, payment or request stands.">
          <DsRow>
            {(["scheduled", "done", "paid", "owed", "overdue", "waiting", "cancelled", "request-new"] as const).map((s) => <StatusPill key={s} status={s} />)}
          </DsRow>
        </DsItem>
      </DsGroup>

      <DsGroup title="Notices" line="A statement that stays while it is true. Never a toast.">
        <DsItem name="Notice" use="Tone says how much it matters.">
          <div className="flex max-w-2xl flex-col gap-3">
            <Notice tone="info">An invoice is out and waiting for Andrea.</Notice>
            <Notice tone="warning">Texts are paused, so messages go by email.</Notice>
            <Notice tone="error" icon={Mail}>Marked Do not service.</Notice>
            <Notice tone="success">Paid in full. Venmo on Nov 18.</Notice>
            <Notice tone="neutral">Refunded. $145 went back to the card.</Notice>
          </div>
        </DsItem>
      </DsGroup>

      <DsGroup title="Forms and errors" line="The error goes under its own field. Nothing saves while typing.">
        <DsItem name="FormRow" use="A label, a 44px control, a hint and the error.">
          <div className="max-w-sm space-y-4">
            <FormRow label="Access note" hint="Gate code, dog, where the controller is." htmlFor="ds-a1"><Input id="ds-a1" className="min-h-(--control-touch)" /></FormRow>
            <FormRow label="Check number" error="Use numbers only." htmlFor="ds-a2"><Input id="ds-a2" className="min-h-(--control-touch)" defaultValue="10x2" aria-invalid /></FormRow>
          </div>
        </DsItem>
      </DsGroup>

      <AdminStates />
      <AdminOverlays />
      <AdminRoles />
    </DsPage>
  )
}
