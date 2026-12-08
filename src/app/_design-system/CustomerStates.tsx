import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/blocks/EmptyState"
import { TRAIL_ICONS, type TrailIconName } from "@/components/blocks/TrailIcon"
import { AccountLoading, CheckoutLoading, PayLoading } from "@/components/blocks/CustomerLoading"
import { DsGroup, DsItem } from "./ds-kit"

// The customer's zero, error, not-found and loading screens, from the same components the routes use. Zero states say "No X yet." and carry one drawing (TrailIcon), once
// per screen, never inside a table. A screen that broke or is not there ends on Try again or a way on, then Text Ryan and Call Ryan.

// These three are whole pages (their own <main> and h1), so each is shown by its real story in a frame: one page cannot hold three mains.
function Screen({ id, title }: { id: string; title: string }) {
  return <iframe title={title} src={`/iframe.html?id=${id}&viewMode=story`} className="h-[28rem] w-full rounded-lg border border-border bg-background" />
}

const SCENES: Record<TrailIconName, { title: string; use: string }> = {
  trail: { title: "No visits yet.", use: "Trail: nothing booked, or the start of something." },
  signpost: { title: "No visits yet.", use: "Signpost: a list that points somewhere (Visits, with Book Online)." },
  compass: { title: "No pass yet.", use: "Compass: lost or not found. Also the page-size error." },
  photo: { title: "No photos yet.", use: "Photo: a photo section that is empty." },
  receipt: { title: "No receipts yet.", use: "Receipt: money that has not happened yet." },
}

export function CustomerStates() {
  return (
    <>
      <DsGroup title="Zero states" line="EmptyState with a scene. The phrase is always No X yet. One action at most.">
        {TRAIL_ICONS.map((scene) => (
          <DsItem key={scene} name={`EmptyState, ${scene}`} use={SCENES[scene].use}>
            <EmptyState scene={scene} size="md" title={SCENES[scene].title} line="We'll show it here as soon as there is one." action={scene === "signpost" ? <Button size="lg">Book Online</Button> : undefined} />
          </DsItem>
        ))}
        <DsItem name="EmptyState, small" use="One quiet row inside a section that has its own heading.">
          <EmptyState scene="photo" size="sm" title="No photos yet." />
        </DsItem>
      </DsGroup>

      <DsGroup title="Errors and not found" line="The compass at page size. One way on, then a person.">
        <DsItem name="CustomerError" use="A page broke on our side. Every customer error.tsx uses it." tone="cream">
          <Screen id="blocks-customererror--laptop" title="CustomerError" />
        </DsItem>
        <DsItem name="AccountNotFound" use="A visit or receipt in the account cannot be opened." tone="cream">
          <Screen id="screens-account-not-found--laptop" title="AccountNotFound" />
        </DsItem>
        <DsItem name="PayNotFound" use="An invoice link is old, wrong or reissued." tone="cream">
          <Screen id="screens-pay-not-found--laptop" title="PayNotFound" />
        </DsItem>
      </DsGroup>

      <DsGroup title="Loading" line="Grey shapes in the layout of the page that is coming. No words, no spinner.">
        <DsItem name="AccountLoading" use="Account pages: home, visits, pass, details."><AccountLoading page="home" /></DsItem>
        <DsItem name="PayLoading" use="The pay page."><PayLoading /></DsItem>
        <DsItem name="CheckoutLoading" use="The Season Pass checkout."><CheckoutLoading /></DsItem>
      </DsGroup>
    </>
  )
}
