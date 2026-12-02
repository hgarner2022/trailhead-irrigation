"use client"

import { useState } from "react"
import { Camera, Sun } from "lucide-react"
import { PeopleMenu } from "@/components/blocks/PeopleMenu"
import { PEOPLE } from "@/app/(admin)/admin/_screens/field/field-app-fixture"
import { ActionBar, ChecklistRow, ChoiceRows, FieldChip, FieldEmpty, FieldError, FieldHeader, FieldLoading, FieldStopList, FieldStopRow, GateCodeCallout, HeaderButton, HeaderButtons, InboxList, OfflineBanner, PermissionAsk, PhotoStrip, QuickCreate } from "@/components/blocks/field"
import { Notice } from "@/components/blocks/Notice"
import { PhoneList } from "@/components/blocks/PhoneList"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { DsGroup } from "./ds-kit"
import { Spec, State } from "./FieldSpec"

// The index of every field component with its states beside each other (docs/DESIGN.md, "Field app"). Pure blocks; the stories under Admin / Tech view run them in the screens. Pressed and focused are drawn with the same classes the
// browser applies (a ring and a dimmer fill), because a still page cannot press.

const PHOTO = "data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='88' height='88'%3E%3Crect width='88' height='88' fill-opacity='.2'/%3E%3C/svg%3E"

export function FieldComponents() {
  const [who, setWho] = useState("me")
  const [box, setBox] = useState(false)
  const [q, setQ] = useState("")
  const [pay, setPay] = useState("check")
  return (
    <>
      <DsGroup title="Actions" line="One primary per screen, pinned, verb and object. Everything else is quiet.">
        <Spec name="Button" use="The admin's button at 48 (size field); the pinned bar's primary is the admin's filled orange. Primary, secondary (outline), destructive, quiet (ghost)." never="A second primary on a screen; a label that is not the effect." rn="Pressable with our Button styled from tokens.ts; android_ripple off; expo-haptics on press where the haptic map says.">
          <State label="Primary"><Button size="field">Add line</Button></State>
          <State label="Pressed"><Button size="field" className="brightness-90">Add line</Button></State>
          <State label="Focused"><Button size="field" className="ring-2 ring-ring ring-offset-2">Add line</Button></State>
          <State label="Disabled"><Button size="field" disabled>Add line</Button></State>
          <State label="Secondary"><Button size="field" variant="outline">Not done</Button></State>
          <State label="Destructive"><Button size="field" variant="destructive">Cancel visit</Button></State>
          <State label="Quiet"><Button size="field" variant="ghost">Cancel</Button></State>
          <State label="Loading"><Button size="field" disabled aria-busy>Sending</Button></State>
        </Spec>
        <Spec name="ActionBar" use="The one sticky bottom: On my way, Open visit, Mark done, Collect, Charge $95. A quiet secondary beside it." never="Two filled buttons; a label that changes meaning mid-press." rn="Pinned View in the screen layout under SafeAreaView with the keyboard avoiding; Pressable for the buttons.">
          <State label="One primary" wide><ActionBar primary={{ label: "On my way" }} /></State>
          <State label="With secondary" wide><ActionBar primary={{ label: "Mark done" }} secondary={{ label: "Not done" }} /></State>
          <State label="Disabled, with a note" wide><ActionBar primary={{ label: "Charge $95", disabled: true }} note="No signal. A tap needs signal." /></State>
        </Spec>
      </DsGroup>
      <DsGroup title="Status and lists">
        <Spec name="Chip / status" use="A dot and one word for a state: Paid, Unpaid, Invoice sent, Past its window, Active." never="Colour as the only signal; a sentence." rn="View with a dot View and Text; the same tones from tokens.ts.">
          {(["quiet", "info", "good", "warn", "bad"] as const).map((t) => <State key={t} label={t}><FieldChip tone={t}>{t === "good" ? "Paid, card" : t === "warn" ? "Unpaid" : t === "bad" ? "Failed" : t === "info" ? "Active" : "Done"}</FieldChip></State>)}
        </Spec>
        <Spec name="ListRow (stop)" use="A stop: time, street, customer and service, one state. The whole row opens it." never="A chevron, a second action, a swipe as the only way." rn="FlatList of Pressable rows; Expo UI SwipeActions for On my way and Call, never the only path; hit slop 0, the row is already 72.">
          <State label="Default" wide><FieldStopList label="a"><FieldStopRow time="10 am" street="206 Coal Creek Dr" line="Christopher Bishop · Fall blowout" /></FieldStopList></State>
          <State label="Past its window" wide><FieldStopList label="b"><FieldStopRow time="10 am" street="206 Coal Creek Dr" line="Christopher Bishop · Fall blowout" state={{ tone: "warn", label: "Past its window" }} /></FieldStopList></State>
          <State label="Done and paid" wide><FieldStopList label="c"><FieldStopRow time="8 am" street="100 Briggs St" line="Amy Dawson · Fall blowout" done state={{ tone: "good", label: "Paid, Venmo" }} /></FieldStopList></State>
          <State label="Long text" wide><FieldStopList label="d"><FieldStopRow time="Any time" street="1234 Extraordinarily Long Boulevard Northwest Unit 5B" line="Bartholomew Featherstonehaugh-Smythe · Mid-season inspection" /></FieldStopList></State>
        </Spec>
        <Spec name="Checklist row" use="One step of the visit; the whole row is the box." never="Strike-through text; a box under 48." rn="Pressable accessibilityRole=checkbox with accessibilityState; haptic impact light.">
          <State label="Open" wide><ChecklistRow label="Walk the zones" checked={box} onChange={setBox} /></State>
          <State label="Done" wide><ChecklistRow label="Find the leak" checked onChange={() => undefined} /></State>
        </Spec>
        <Spec name="Avatar / PeopleMenu" use="Whose schedule: the admin's one People button (a summary, a bottom sheet with Me and Everyone, a checkbox list, search from 8 people, Done), for an admin only." never="A row of pills (it does not scale); shown to a tech." rn="A Pressable opening a native sheet with a list; the avatar is a View with initials.">
          <State label="Menu" wide><PeopleMenu people={PEOPLE} hidden={[]} onToggle={() => undefined} me="me" onSet={() => undefined} className="min-h-12" /></State>
          <State label="Avatar"><HeaderButton label="Ryan Garner">RG</HeaderButton></State>
        </Spec>
      </DsGroup>
      <DsGroup title="Containers and choices">
        <Spec name="Card + Callout" use="The next stop card with the gate code as one calm callout, Copy beside it." never="A grey box of stacked labels; a second card inside." rn="View with border and radius; expo-clipboard for Copy.">
          <State label="Gate code" wide><GateCodeCallout code="4512" note="Must be home. Side gate sticks." /></State>
          <State label="Note only" wide><GateCodeCallout note="Ring the bell; the dog is friendly." /></State>
        </Spec>
        <Spec name="Sheet (detents) and Dialog" use="Every choice that is not the screen's one action: Not done, Book a job, Send a quote. Medium detent first, large to expand, one primary in a pinned footer. A Dialog only for a yes or no that moves no money." never="A sheet over a sheet; a dialog for a form." rn="Expo UI BottomSheet (native detents) or @gorhom/bottom-sheet; Alert.alert for a dialog.">
          <State label="Create" wide><div className="rounded-t-xl border border-border bg-background p-4"><p className="type-admin-title text-navy">Create</p><QuickCreate onPick={() => undefined} className="mt-3" /></div></State>
        </Spec>
        <Spec name="PaymentMethodPicker / ChoiceRows" use="Any one-of-many: how it is paid, which service, why not done, send by." never="A select; a dropdown." rn="Pressable rows with accessibilityRole=radio in a radiogroup View.">
          <State label="Default" wide><ChoiceRows legend="Service" value="a" onChange={() => undefined} options={[{ value: "a", label: "Spring turn-on", detail: "$145" }, { value: "b", label: "Fall blowout", detail: "$95" }]} /></State>
          <State label="Chosen" wide><ChoiceRows legend="How is this paid?" value={pay} onChange={setPay} options={[{ value: "check", label: "Check" }, { value: "venmo", label: "Venmo" }, { value: "cash", label: "Cash" }]} /></State>
        </Spec>
      </DsGroup>
      <DsGroup title="Entry, photos and search">
        <Spec name="TextField / MoneyField" use="Name, mobile, street, an amount for a line; the right keyboard each time. 48 high, 16 pt so iOS never zooms." never="A date or time typed; an amount that is the visit's price (it is never typed in the field)." rn="TextInput with inputMode and autoComplete; money as inputMode decimal with a $ prefix View.">
          <State label="Default" wide><Input className="h-14" aria-label="Name" placeholder="Name" /></State>
          <State label="Amount" wide><Input className="h-14" aria-label="Amount" inputMode="decimal" defaultValue="35" /></State>
          <State label="Error" wide><Input className="h-14" aria-label="Mobile" aria-invalid defaultValue="303" /><p role="alert" className="mt-1 text-sm font-semibold text-destructive">Enter a mobile number.</p></State>
        </Spec>
        <Spec name="DayCalendar + TimeChips" use="The one day picker of the product, inside a sheet; times are chips." never="A native date picker wheel for a booking (it hides open days)." rn="A custom View grid (no native equivalent); TimeChips are Pressable chips. Built once, shared with the web's logic in src/lib/booking." built>
          <State label="See the Book a job story" wide><a className="inline-flex min-h-12 items-center text-sm font-semibold underline" href="/?path=/story/admin-tech-view-app--book-a-job" target="_top">Admin / Tech view / App, Book a job</a></State>
        </Spec>
        <Spec name="PhotoStrip + camera" use="Photos of a visit; Add photo is the first tile and opens the camera." never="Upload with no queue; asking for the camera at launch." rn="FlatList horizontal; expo-image-picker (camera) after the in-context permission; the upload goes to the outbox.">
          <State label="With photos" wide><PhotoStrip photos={[{ id: "1", url: PHOTO, alt: "Visit photo" }]} /></State>
          <State label="Uploading" wide><PhotoStrip photos={[]} uploading /></State>
          <State label="Error" wide><PhotoStrip photos={[]} error="Upload failed. Try again." /></State>
        </Spec>
        <Spec name="Search + filter (PhoneList)" use="One search box, one Filter button holding every filter, a short card list. Every office grid is this on a phone (DataGridToolbar phone): Jobs, Customers, Invoices, Requests, the Schedule's List." never="Filters, Columns or Export stacked on the screen." rn="headerSearchBarOptions on the Expo Router screen; Filter is a bottom sheet; FlatList of cards.">
          <State label="Default" wide><PhoneList rows={[{ id: "1", title: "Nick Larson", line: "Repair", status: "needs-a-day", money: "$145 unpaid" }]} query={q} onQuery={setQ} placeholder="Search jobs" filters={[{ id: "s", label: "Status", options: [{ value: "o", label: "Open" }], value: [] }]} emptyTitle="No jobs match." /></State>
          <State label="Empty" wide><PhoneList rows={[]} query="zzz" onQuery={() => undefined} placeholder="Search jobs" emptyTitle="No jobs match." /></State>
        </Spec>
      </DsGroup>
      <DsGroup title="Chrome and feedback">
        <Spec name="Nav header (large title)" use="The screen's title and its line. Inside the shell the ONE create (+) and the ONE search are the top bar's, on every screen; the plus here is drawn only when a screen stands alone." never="A title and a second page header; actions in the tab bar." rn="Expo Router Stack with headerLargeTitle; headerRight for the bell and plus.">
          <State label="Root" wide><FieldHeader level={2} title="Today" line="Thursday, November 12 · 5 visits" door={<HeaderButtons unread />} /></State>
          <State label="Drill-in" wide><FieldHeader level={2} title="206 Coal Creek Dr" line="Christopher Bishop · Fall blowout" back={{ label: "Today", onBack: () => undefined }} /></State>
        </Spec>
        <Spec name="Tab bar" use="The office phone's own bar (one shell, no field bar): My day in Home's place, Schedule, Customers, Jobs and the office More sheet with its counts." never="A second bar of the field's own; an action as a tab." rn="Expo Router native tabs (UITabBarController), same five places.">
          <State label="Office bar" wide><p className="type-admin-body text-foreground">Drawn by AdminTabBar with `mine`; see Admin / Tech view / App.</p></State>
        </Spec>
        <Spec name="Banner, toast, notice" use="Offline with what waits; a success line after a payment; an error with a way on." never="A toast that hides the primary; a code." rn="A View above the header (offline); Reanimated for toasts; expo-network for the state.">
          <State label="Offline" wide><OfflineBanner waiting={2} /></State>
          <State label="Success" wide><Notice tone="success" role="status" className="type-admin-body">Paid, card. Receipt emailed to Christopher.</Notice></State>
          <State label="Error" wide><Notice tone="error" role="alert" className="type-admin-body">The card didn't go through. Pick another way.</Notice></State>
        </Spec>
        <Spec name="Empty, error, loading" use="Nothing booked; a failed load with Try again; skeleton rows while loading." never="A spinner with no frame; a blank screen." rn="View with SF Symbol; Reanimated pulse for the skeleton.">
          <State label="Empty" wide><FieldEmpty icon={Sun} title="Nothing booked today." /></State>
          <State label="Error" wide><FieldError title="Couldn't load your day." line="Your changes are safe on this phone." onRetry={() => undefined} /></State>
          <State label="Loading" wide><FieldLoading /></State>
        </Spec>
        <Spec name="Permission ask + Inbox row" use="A permission in context with its one sentence (notifications: on My day when the first visit is assigned); a push is an alert the office already has, see Admin / Tech view / Push notifications." never="Asking at launch; a badge with no list behind it." rn="expo-notifications, expo-location, expo-image-picker request calls after Allow; FlatList for the inbox.">
          <State label="Permission" wide><PermissionAsk kind="location" title="Use your location for Directions?" line="Only while the app is open." /></State>
          <State label="Inbox" wide><InboxList items={[{ id: "1", kind: "reply", title: "Nick Larson replied", line: "Can you come after 3?", time: "10:52 am", unread: true }, { id: "2", kind: "paid", title: "Paid, card", line: "Christopher Bishop, $95", time: "9:40 am" }]} /></State>
        </Spec>
        <Spec name="Stepper, Signature / approval" use="Not built: a quote is approved on the customer's own phone from the text link (decision 1); a line has no quantity." never="A signature pad before the legal wording is decided." rn="Stepper: Expo UI Stepper; signature: react-native-signature-canvas if ever needed." built={false} />
        <Spec name="Camera capture" use="The Add photo tile opens the system camera; permission is asked on the first press." never="A custom camera screen." rn="expo-image-picker launchCameraAsync; expo-camera only if we need more.">
          <State label="Tile"><span className="flex size-22 items-center justify-center rounded-lg border-2 border-dashed border-navy"><Camera className="size-6" aria-hidden /></span></State>
        </Spec>
      </DsGroup>
    </>
  )
}
