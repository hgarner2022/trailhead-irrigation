"use client"

import { BellOff } from "lucide-react"
import { FieldEmpty, FieldHeader, InboxList, type InboxItem } from "@/components/blocks/field"
import { FieldShell } from "./FieldShell"

// The inbox (docs/plans/2026-12-01-field-app-design.md, section 2): everything that sent a push, in one list, plus what only waits here. Empty says "Nothing needs you." (Home's own words).

export function InboxScreen({ items, onOpen, onBack }: { items: InboxItem[]; onOpen?: (id: string) => void; onBack?: () => void }) {
  return (
    <FieldShell header={<FieldHeader title="Inbox" back={onBack ? { label: "More", onBack } : undefined} />}>
      {items.length === 0 ? <FieldEmpty icon={BellOff} title="Nothing needs you." /> : <InboxList items={items} onOpen={onOpen} />}
    </FieldShell>
  )
}
