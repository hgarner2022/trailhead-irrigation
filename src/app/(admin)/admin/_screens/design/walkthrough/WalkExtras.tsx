"use client"

import { useState } from "react"
import { MessageStory } from "@/emails/messages/MessageStory"
import { JOURNEY_TITLE, MESSAGES, type Journey } from "@/emails/messages/catalog"
import { PageHeader } from "@/components/blocks/PageHeader"
import { Chips } from "./WalkChips"

// A screen of the admin walkthrough that is not a route (Dec 1 2026): what a customer is sent. It reuses the story's screen; nothing is rebuilt and nothing is sent. The empty states are WalkEmpty.tsx.

const JOURNEYS = Object.keys(JOURNEY_TITLE) as Journey[]

/** Every message, one at a time: pick a group, pick a message, read the text and the email. */
export function MessagesView({ phone = false }: { phone?: boolean }) {
  const [journey, setJourney] = useState<Journey>("Booking and visits")
  const rows = MESSAGES.filter((m) => m.journey === journey)
  const [id, setId] = useState(rows[0]!.id)
  const shown = rows.some((m) => m.id === id) ? id : rows[0]!.id
  return (
    <div data-slot="walk-messages" className="space-y-4">
      <PageHeader title="Messages" />
      <Chips label="Messages by group" value={journey} onChange={(v) => setJourney(v as Journey)} options={JOURNEYS.map((j) => ({ value: j, label: j }))} />
      <Chips label="Message" value={shown} onChange={setId} options={rows.map((m) => ({ value: m.id, label: m.name }))} />
      <MessageStory key={shown} id={shown} view={phone ? "phone" : "laptop"} />
    </div>
  )
}
