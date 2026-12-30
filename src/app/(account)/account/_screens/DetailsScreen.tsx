import type { SeasonTiming } from "@/lib/settings/season-windows"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import type { PortalCustomerType } from "@/api/v1/portal/schemas"
import { DEFAULT_COMPANY_DETAILS, type Company } from "@/lib/settings/company"
import { SCHEDULE_NOTE_EACH } from "@/lib/booking/pass-words"
import { TIMING_KEPT } from "@/lib/portal/preference-words"
import { ContactForm, PreferencesForm, YardForm, type SaveResult, type TimingPreferences } from "./DetailsForms"
import { DetailsMarketing } from "./DetailsMarketing"
import { PageContainer } from "@/components/ui/page-container"

// Details: the name and mobile (editable), the email (shown, with how to change it), Preferences (for a Season Pass holder: the timing they want for the spring turn-on and the fall blowout, kept for
// every season; Hannah, Nov 22 2026), each service address with the yard facts the customer knows best (editable), and the card on file with Update your card. Sign out is in the account menu, once. The email is not editable here: a sign-in link must only ever go to an address on record,
// so a change is one text to Ryan. Marketing is the one switch, Tips and offers by email, when the page binds its action. Pure composition; the actions are server actions the page binds.

export interface DetailsScreenProps {
  customer: PortalCustomerType
  /** the season dates and timing numbers Settings holds (`loadSeasonTiming`), for the months in words; the seed's when absent */
  timing?: SeasonTiming
  /** the business's details (Settings, Company settings) for "text us at"; the seed's when absent */
  company?: Company
  onSaveContact?: (fields: { firstName: string; lastName: string; phone: string }) => Promise<SaveResult> | SaveResult
  /** the timing the customer prefers for each visit we schedule for them; our recommended until they say otherwise. Shown only to someone who holds a Season Pass. */
  preferences?: TimingPreferences
  onSavePreferences?: (preferences: TimingPreferences) => Promise<SaveResult> | SaveResult
  onSaveYard?: (propertyId: string, fields: Record<string, unknown>) => Promise<SaveResult> | SaveResult
  /** saves the Tips and offers by email switch (`customer.emailOffers` is its current state); the switch is shown only when this is given */
  onEmailOffers?: (on: boolean) => Promise<SaveResult> | SaveResult
  /** sends the customer to Stripe's hosted page; a form action */
  onUpdateCard?: () => void | Promise<void>
}

const expiry = (ym: string) => `${ym.slice(5, 7)}/${ym.slice(2, 4)}`
const brandWord = (b: string | null) => (b ? `${b.charAt(0).toUpperCase()}${b.slice(1)}` : "Card")

function Title({ id, children }: { id: string; children: string }) {
  return (
    <h2 id={id} className="type-heading text-navy">
      {children}
    </h2>
  )
}

const RECOMMENDED: TimingPreferences = { "turn-on": "recommended", blowout: "recommended" }

export function DetailsScreen({ company = DEFAULT_COMPANY_DETAILS, customer, timing, preferences = RECOMMENDED, onSavePreferences, onSaveContact, onSaveYard, onEmailOffers, onUpdateCard }: DetailsScreenProps) {
  const card = customer.card
  return (
    <PageContainer as="main" width="text" data-slot="account-details" className="space-y-6 py-8">
      <h1 className="type-title text-navy">Details</h1>

      <Card>
        <CardHeader>
          <Title id="details-you">You</Title>
        </CardHeader>
        <CardContent className="space-y-5">
          <ContactForm customer={customer} onSave={onSaveContact} />
          <div className="space-y-1 border-t border-border pt-4">
            <p className="type-label text-foreground">Email</p>
            <p className="type-body text-foreground">{customer.email ?? "No email on file"}</p>
            <p className="type-meta text-muted-foreground">
              {"To change your email, "}
              <a href={company.phoneSms} className="-my-3 inline-block min-w-11 py-3 text-center font-semibold text-primary-deep underline underline-offset-2">
                text us
              </a>
              {` at ${company.textDisplay}.`}
            </p>
          </div>
        </CardContent>
      </Card>

      {customer.hasHeldPass && (
        <Card data-slot="details-preferences">
          <CardHeader>
            <Title id="details-preferences">Preferences</Title>
            <p className="type-body text-muted-foreground">{`${SCHEDULE_NOTE_EACH} ${TIMING_KEPT}`}</p>
          </CardHeader>
          <CardContent>
            <PreferencesForm timing={timing} value={preferences} onSave={onSavePreferences} />
          </CardContent>
        </Card>
      )}

      {customer.properties.map((p) => (
        <Card key={p.id} data-slot="details-property">
          <CardHeader>
            <Title id={`details-${p.id}`}>Service address</Title>
            <p className="type-body text-foreground">{[p.address, p.town].filter(Boolean).join(", ")}</p>
            <p className="type-meta text-muted-foreground">
              {"To change the address, "}
              <a href={company.phoneSms} className="-my-3 inline-block min-w-11 py-3 text-center font-semibold text-primary-deep underline underline-offset-2">
                text us
              </a>
              .
            </p>
          </CardHeader>
          <CardContent>
            <YardForm property={p} onSave={onSaveYard} />
          </CardContent>
        </Card>
      ))}

      <Card data-slot="details-card">
        <CardHeader>
          <Title id="details-card-title">Card on file</Title>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-4">
          <p className="type-body text-foreground">
            {card ? `${brandWord(card.brand)} ending ${card.last4}${card.expires ? `, expires ${expiry(card.expires)}` : ""}` : "No card on file."}
            {card?.failedAt && <span className="block type-meta text-destructive">{"The last charge didn't go through. Update your card and we'll try again."}</span>}
          </p>
          <form action={onUpdateCard}>
            <Button variant="outline" type={onUpdateCard ? "submit" : "button"}>
              {card ? "Update your card" : "Add your card"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {onEmailOffers && <DetailsMarketing key={String(customer.emailOffers)} on={customer.emailOffers} onChange={onEmailOffers} />}
    </PageContainer>
  )
}
