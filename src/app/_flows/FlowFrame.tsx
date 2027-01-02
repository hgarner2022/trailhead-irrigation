"use client"

// The frame around a clickable flow in Storybook: a "Flow" strip listing the steps with the present one lit, Start over, the screen itself, and at its right (under it on a phone) the
// texts and emails the customer would get so far, drawn as phone bubbles from the real renderers. Prototype furniture only: nothing here ships and nothing is sent.

export interface FlowText {
  id: string
  /** "text" is a phone bubble, "email" a card with a subject */
  channel: "text" | "email"
  subject?: string
  body: string
}

