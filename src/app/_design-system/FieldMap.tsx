import { Grid } from "@/components/ui/grid"
import { DsGroup, DsItem } from "./ds-kit"

// The screen map, the app icon draft and the build-readiness list of the Field app page. Every screen links to its story in the Admin / Tech view group; the icon is a described brief with one SVG sketch drawn from the logo's own
// parts (the navy badge, the orange sun on a horizon, two peaks), not a final asset.

const story = (id: string) => `/?path=/story/${id}`

const SCREENS: { door: string; name: string; id: string; question: string }[] = [
  { door: "Start", name: "Sign in, email then code", id: "admin-tech-view-app-states--sign-in", question: "Who is this?" },
  { door: "Start", name: "Permission, in context", id: "admin-tech-view-app-states--permission", question: "May we use location or notifications?" },
  { door: "My day", name: "My day, next stop", id: "admin-tech-view-my-day--next-stop", question: "Where next?" },
  { door: "My day", name: "On my way sent, Open visit", id: "admin-tech-view-my-day--on-my-way-sent", question: "Did they get told?" },
  { door: "My day", name: "Past its window", id: "admin-tech-view-my-day--past-window", question: "Am I late?" },
  { door: "My day", name: "Nothing booked / every visit done", id: "admin-tech-view-my-day--nothing-today", question: "What now?" },
  { door: "My day", name: "Visit, before / working", id: "admin-tech-view-at-the-visit--at-the-visit", question: "I'm here" },
  { door: "My day", name: "Not complete, reasons sheet", id: "admin-tech-view-at-the-visit--not-done", question: "Something went wrong" },
  { door: "My day", name: "Collect", id: "admin-tech-view-paid--card-on-file", question: "Paid?" },
  { door: "My day", name: "Collect, declined", id: "admin-tech-view-paid--card-failed", question: "It did not go through" },
  { door: "My day", name: "Paid, next visit", id: "admin-tech-view-paid--paid", question: "What is next?" },
  { door: "Both", name: "Quick create", id: "admin-tech-view-app--quick-create", question: "Start something" },
  { door: "Both", name: "Book a job", id: "admin-tech-view-app--book-a-job", question: "Book it for them" },
  { door: "Both", name: "Send a quote", id: "admin-tech-view-app--send-a-quote", question: "Quote them" },
  { door: "Both", name: "Schedule, a tech", id: "admin-tech-view-my-week--next-days", question: "What is coming?" },
  { door: "Both", name: "Schedule, Ryan with the people picker", id: "admin-tech-view-app--ryan-schedule", question: "What is everyone doing?" },
  { door: "Both", name: "Not complete, then Later: Unscheduled with its reason", id: "admin-tech-view-app--not-done-later", question: "Where did it go?" },
  { door: "Both", name: "Search, a tech (own customers and jobs, New customer)", id: "admin-tech-view-app--search-finds-mine", question: "Find or add someone" },
  { door: "Both", name: "Search, an admin (everyone)", id: "admin-tech-view-app--search-for-an-admin", question: "Find anyone" },
  { door: "Everything", name: "Customers, a tech's own", id: "admin-tech-view-app--customers", question: "Find a customer" },
  { door: "Everything", name: "Customers, an admin", id: "admin-tech-view-app--customers-for-an-admin", question: "Find a customer" },
  { door: "Everything", name: "Jobs (one Filter sheet)", id: "admin-tech-view-app--jobs-phone-list", question: "Find a job" },
  { door: "Both", name: "The bar, a tech: Schedule and Inbox", id: "admin-tech-view-app--bar-for-a-tech", question: "Where am I?" },
  { door: "Both", name: "ONE Schedule: today, the day strip, Week", id: "admin-tech-view-app--one-schedule", question: "What is today, what is next?" },
  { door: "Both", name: "Inbox: Waiting on you, then Earlier", id: "admin-tech-view-app--messages", question: "What needs an answer?" },
  { door: "Both", name: "A message thread, Send a message", id: "admin-tech-view-app--message-thread", question: "What were they told?" },
  { door: "Everything", name: "More, an admin (no Reports or Settings in the app)", id: "admin-tech-view-app--more-for-an-admin", question: "Where is the rest?" },
  { door: "Everything", name: "Notifications, the lock screen and Needs action", id: "admin-tech-view-push-notifications--lock-screen-admin", question: "What needs me?" },
  { door: "Everything", name: "Notifications, one person's settings", id: "admin-tech-view-push-notifications--under-more", question: "What do I get told?" },
  { door: "My day", name: "Notifications, the ask on the first visit", id: "admin-tech-view-push-notifications--ask-on-first-visit", question: "May we tell you?" },
  { door: "My day", name: "On my way with no signal, waiting to send", id: "admin-tech-view-app--offline-on-my-way", question: "Did they get told?" },
  { door: "Both", name: "Move or reassign, the person first", id: "admin-tech-view-app--reassign-for-an-admin", question: "Who has it, and when?" },
  { door: "Both", name: "Place from Unscheduled", id: "admin-tech-view-app--place-from-unscheduled", question: "Where does it go?" },
  { door: "Both", name: "Search: the person, Call, their stop, then documents", id: "admin-tech-view-app--search-people-first", question: "Find them and call" },
  { door: "My day", name: "Collect, no signal", id: "admin-tech-view-paid--offline", question: "Can I charge?" },
  { door: "States", name: "Offline, queue, error, loading, update required", id: "admin-tech-view-app-states--offline", question: "What if it breaks?" },
]

const READY: [string, string, string][] = [
  ["FieldHeader, ActionBar, FieldChip, StopRow, ChecklistRow, ChoiceRows, FieldStates, QuickCreate, InboxList, PermissionAsk", "View, Text, Pressable styled from src/lib/field/tokens.ts", "1:1, no native module"],
  ["AppTabBar, Nav header, search", "Expo Router native tabs and Stack (headerLargeTitle, headerSearchBarOptions)", "Expo Router; real UIKit chrome"],
  ["FieldSheet, PhoneList Filter", "Expo UI BottomSheet with detents (or @gorhom/bottom-sheet)", "Expo UI SwiftUI module"],
  ["Directions, Call, Text", "Linking.openURL with the same maps, tel: and sms: links", "No module"],
  ["Copy on the gate code", "expo-clipboard", "Expo module"],
  ["PhotoStrip + camera", "expo-image-picker, upload through the outbox", "Expo module + permission"],
  ["DayCalendar, TimeChips", "Custom View grid; the booking logic in src/lib/booking is shared TypeScript", "Build once; no native equivalent"],
  ["Haptics", "expo-haptics, per the haptic map", "Expo module"],
  ["Offline banner and outbox", "expo-network + expo-sqlite outbox with idempotency keys", "Expo modules; the queue is the real work"],
  ["Notifications, inbox badge", "expo-notifications + APNs key", "Expo module + Apple setup"],
  ["Sign-in link and code", "Universal Link into the app; expo-secure-store for the device token", "Associated domains file on the website"],
  ["Tap to Pay on iPhone", "@stripe/stripe-terminal-react-native (dev build, RN 0.83+)", "Native module, Apple entitlement; full-screen amount-first checkout"],
  ["Next-stop widget, Live Activity, App Intents", "SwiftUI WidgetKit extension via a config plugin", "Native target; after v1"],
]

export function FieldMap() {
  return (
    <>
      <DsGroup title="Screen map" line="Every screen, the question it answers, and its story. My day answers three questions in a row: where next, I'm here, paid. Everything answers: find it. Both doors read the same records.">
        <DsItem name="Flow" use="Four presses a stop (Dec 2 2026): On my way texts at once and opens the stop (Undo is the line at the bottom, 'Start without notifying' is under More), Mark complete acts at once ('Complete on another day' is under More), Charge $95, then Next: the next street. Check or cash is five. Not complete is four: Not complete, a reason, Move and text, with Later the quiet way.">
          <ol className="flex flex-wrap items-center gap-2 text-sm font-semibold" aria-label="The visit flow">
            {["Schedule, today", "On my way", "Mark complete", "Charge", "Next"].map((s, i) => (
              <li key={s} className="flex items-center gap-2">
                {i > 0 && <span aria-hidden>→</span>}
                <span className="rounded-full bg-navy/10 px-3 py-1 text-navy">{s}</span>
              </li>
            ))}
          </ol>
        </DsItem>
        <DsItem name="Screens" use="Click to open the story.">
          <Grid as="ul" cols={{ sm: 2 }} gapX="lg" gapY="xs" align="stretch" className="text-sm" data-slot="field-screen-map">
            {SCREENS.map((s) => (
              <li key={s.id} className="flex justify-between gap-3 border-b border-border py-1">
                <a href={story(s.id)} target="_top" className="font-semibold text-primary-dark underline underline-offset-2">
                  {s.name}
                </a>
                <span className="text-muted-foreground">{s.door}: {s.question}</span>
              </li>
            ))}
          </Grid>
        </DsItem>
      </DsGroup>
      <DsGroup title="App icon and name" line="A brief and one sketch, not a final asset.">
        <DsItem name="Icon sketch" use="Home-screen name: Trailhead. The logo's own parts: the navy badge, the orange sun on its horizon, two peaks in white. No text in the icon, no gradient, no shadow baked in (iOS adds the corner mask).">
          <div className="flex items-center gap-6">
            <svg role="img" aria-label="Trailhead app icon sketch" viewBox="0 0 120 120" className="size-28 rounded-[26px]">
              <rect width="120" height="120" className="fill-navy" />
              <path d="M12 86 L46 44 L64 66 L82 40 L108 86 Z" className="fill-background" />
              <path d="M46 44 L52 52 L46 50 L40 52 Z" className="fill-navy" />
              <path d="M40 40 a14 14 0 0 1 28 0 Z" transform="translate(30 4)" className="fill-primary" />
              <rect x="12" y="86" width="96" height="6" className="fill-primary" />
            </svg>
            <ul className="text-sm">
              <li>Navy ground (#2B3544), white peaks, the orange sun on a short flat horizon.</li>
              <li>Splash: the same badge centred on navy, nothing else, so the launch screen never needs updating.</li>
              <li>Dark mode icon: the same artwork; tinted variant uses the white peaks alone.</li>
              <li>Final art: Hannah&apos;s logo file redrawn at 1024 by a designer; this sketch is for direction only.</li>
            </ul>
          </div>
        </DsItem>
      </DsGroup>
      <DsGroup title="Build readiness" line="What translates 1:1 to React Native and what needs a native module. The tokens are already one file (src/lib/field/tokens.ts) with a drift test against the web CSS.">
        <DsItem name="Translation table" use="Left is the web block; the app builds the right.">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="text-muted-foreground">
                <th className="py-1 pr-4">Web block</th>
                <th className="pr-4">App</th>
                <th>Needs</th>
              </tr>
            </thead>
            <tbody>
              {READY.map(([a, b, c]) => (
                <tr key={a} className="border-t border-border align-top">
                  <td className="py-1 pr-4">{a}</td>
                  <td className="pr-4">{b}</td>
                  <td>{c}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </DsItem>
      </DsGroup>
    </>
  )
}
