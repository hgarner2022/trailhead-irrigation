"use client"

import { useState } from "react"
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import type { Pass } from "@/lib/admin/types"
import { Button } from "@/components/ui/button"
import { ConfirmDialog } from "@/components/blocks/ConfirmDialog"
import { DataGrid } from "@/components/blocks/DataGrid"
import { passColumns } from "@/components/blocks/data-grid-columns"
import { RecordFooter } from "@/components/blocks/RecordFooter"
import { RecordPanel } from "@/components/blocks/RecordPanel"
import { SectionHeading } from "@/components/blocks/SectionHeading"
import { DsGroup, DsItem, DsRow } from "./ds-kit"

// The admin's lists and its dialogs and panels. A dialog and a panel open from a button, the way they open in the app. The grid is a table from 768 up and one card per row below it.

const passes = (snapshot.passes as Pass[]).slice(0, 4)
const noop = () => undefined

export function AdminOverlays() {
  const [dialog, setDialog] = useState<"confirm" | "blocked" | null>(null)
  const [panel, setPanel] = useState(false)
  return (
    <>
      <DsGroup title="Lists" line="One DataGrid. A table on a laptop, a card per row on a phone.">
        <DsItem name="DataGrid" use="Any list of records. The first cell is the row's one link; a click anywhere on the row opens it. Resize the window to see the cards.">
          <DataGrid
            columns={passColumns}
            data={passes}
            getRowId={(p: Pass) => p.id}
            search={{ column: "name", placeholder: "Search by name" }}
            onOpen={noop}
            card={{ title: "name", line: ["town"], state: "status", when: ["nextVisit"], money: "charged" }}
            emptyTitle="No passes yet."
            emptyLine="Passes appear here as customers reserve their season."
            noMatchTitle="No passes match."
          />
        </DsItem>
      </DsGroup>

      <DsGroup title="Dialogs and panels" line="A button acts with Undo or opens one dialog. A record opens in a panel.">
        <DsItem name="ConfirmDialog" use="One question, one confirm, a way out. Destructive when it cannot be taken back; blocked when it cannot go ahead.">
          <DsRow>
            <Button size="touch" variant="outline" onClick={() => setDialog("confirm")}>Open the confirm</Button>
            <Button size="touch" variant="outline" onClick={() => setDialog("blocked")}>Open a blocked one</Button>
          </DsRow>
          <ConfirmDialog open={dialog === "confirm"} onOpenChange={(o) => !o && setDialog(null)} title="Cancel Dana Reed's repair on Fri, Nov 20?" message="$145 will not be charged." confirmLabel="Cancel visit" destructive />
          <ConfirmDialog open={dialog === "blocked"} onOpenChange={(o) => !o && setDialog(null)} title="Cancel this job?" blocked="This job has a payment. Refund it first." confirmLabel="Cancel job" />
        </DsItem>
        <DsItem name="RecordPanel with RecordFooter" use="A record beside its list: header, facts, sections, and a footer with one primary, up to two outlines, More and one destructive.">
          <Button size="touch" variant="outline" onClick={() => setPanel(true)}>Open the panel</Button>
          <RecordPanel
            open={panel}
            onOpenChange={setPanel}
            title="Andrea Reyes"
            subtitle="Spring turn-on, Tue Apr 28"
            facts={[["When", "Tue Apr 28, any time"], ["Who", "Ryan Garner"], ["Price", "$145"]]}
            footer={<RecordFooter primary={{ label: "Mark complete", onClick: noop }} secondary={[{ label: "Move", onClick: noop }]} more={[{ label: "Edit", onClick: noop }]} destructive={{ label: "Cancel visit", onClick: noop }} />}
          >
            <section aria-labelledby="ds-prop">
              <SectionHeading id="ds-prop">At the property</SectionHeading>
              <p className="mt-2 type-admin-body">1450 Main St, Erie.</p>
            </section>
          </RecordPanel>
        </DsItem>
      </DsGroup>
    </>
  )
}
