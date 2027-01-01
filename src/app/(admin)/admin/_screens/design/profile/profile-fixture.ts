import type { TimeOffRequest } from "@/components/blocks/time-off-requests"
import type { ProfilePerson } from "./ProfileScreen"

// SAMPLE people and requests for the Profile prototype; the day is Wednesday, April 14, 2027, the walkthrough's day.

export const PROFILE_TODAY = "2027-04-14"

/** The site's own picture of Ryan (the blog's byline), standing in for an uploaded photo. */
export const SAMPLE_PHOTO = "/images/ryan-avatar.jpg"

export const AARON: ProfilePerson = { id: "person_truck-2", name: "Aaron Lee", email: "aaron.lee@example.com", phone: "(970) 555-0142", startAddress: "", role: "tech", takesVisits: true }
export const RYAN: ProfilePerson = { id: "person_truck-1", name: "Ryan Garner", email: "ryan@example.com", phone: "(970) 555-0100", startAddress: "480 Briggs St, Erie, CO 80516", role: "admin", takesVisits: true }

const aaron = { personId: AARON.id, personName: AARON.name }

export const PENDING: TimeOffRequest = {
  ...aaron,
  id: "req-1",
  from: "2027-04-23",
  to: "2027-04-23",
  start: null,
  end: null,
  note: "Family in the city",
  state: "pending",
  inside: [
    { id: "v1", label: "Cassie, Erie" },
    { id: "v2", label: "Dana, Lafayette" },
  ],
}

export const AARON_REQUESTS: TimeOffRequest[] = [
  PENDING,
  { ...aaron, id: "req-2", from: "2027-05-03", to: "2027-05-05", start: null, end: null, note: "", state: "approved" },
  { ...aaron, id: "req-3", from: "2027-04-30", to: "2027-04-30", start: 720, end: 840, note: "Dentist", state: "approved" },
  { ...aaron, id: "req-4", from: "2027-04-16", to: "2027-04-16", start: null, end: null, note: "", state: "declined", declineNote: "We have six turn-ons that day. Can you take the Monday?" },
]

export const RYAN_TIME_OFF: TimeOffRequest[] = [{ personId: RYAN.id, personName: RYAN.name, id: "req-9", from: "2027-05-28", to: "2027-05-28", start: null, end: null, note: "", state: "approved" }]
