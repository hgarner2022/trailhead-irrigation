import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { PageContainer } from "@/components/ui/page-container"
import { Grid, GridCol } from "@/components/ui/grid"

// What a customer's route shows while its data loads (Next's loading.tsx): grey shapes in the layout of the page that is coming, so nothing jumps when it arrives. No words, no
// spinner; the only motion is the skeleton's own pulse, which is off under prefers-reduced-motion. Each is a main marked busy and hidden from screen readers. Pure render.

const SHAPE = "bg-border"

function Title({ width = "w-48" }: { width?: string }) {
  return <Skeleton className={`h-9 ${width} ${SHAPE}`} />
}

function Rows({ count }: { count: number }) {
  return (
    <ul className="space-y-3">
      {Array.from({ length: count }, (_, i) => (
        <li key={i} className="flex items-center justify-between gap-4 rounded-lg border border-border bg-card p-4">
          <div className="space-y-2">
            <Skeleton className={`h-5 w-40 ${SHAPE}`} />
            <Skeleton className={`h-4 w-28 ${SHAPE}`} />
          </div>
          <Skeleton className={`h-6 w-16 rounded-full ${SHAPE}`} />
        </li>
      ))}
    </ul>
  )
}

/** Account Home: the next visit card, the pass card over its line, the three latest visits. */
function AccountHomeLoading() {
  return (
    <PageContainer as="main" width="page" data-slot="account-loading" data-page="home" aria-busy="true" aria-hidden className="py-8 sm:py-12">
      <div className="mb-6"><Title width="w-72" /></div>
      <Grid cols={{ base: 1, lg: 12 }} gap="lg">
        <GridCol span={{ base: "full", lg: 7 }} className="space-y-6">
          <Card><CardContent className="space-y-4 p-6">
            <Skeleton className={`h-5 w-24 ${SHAPE}`} />
            <Title width="w-64" />
            <Skeleton className={`h-4 w-56 ${SHAPE}`} />
            <div className="flex gap-3"><Skeleton className={`h-11 w-32 ${SHAPE}`} /><Skeleton className={`h-11 w-32 ${SHAPE}`} /></div>
          </CardContent></Card>
          <Rows count={3} />
        </GridCol>
        <GridCol span={{ base: "full", lg: 5 }} className="space-y-3"><Skeleton className={`aspect-[1.6/1] w-full rounded-lg ${SHAPE}`} /><Skeleton className={`h-4 w-48 ${SHAPE}`} /></GridCol>
      </Grid>
    </PageContainer>
  )
}

/** Visits: Coming up, then Past, one list. */
function AccountVisitsLoading() {
  return (
    <PageContainer as="main" width="text" data-slot="account-loading" data-page="visits" aria-busy="true" aria-hidden className="space-y-8 py-8">
      <Title />
      <section className="space-y-3"><Skeleton className={`h-6 w-28 ${SHAPE}`} /><Rows count={2} /></section>
      <section className="space-y-3"><Skeleton className={`h-6 w-16 ${SHAPE}`} /><Rows count={3} /></section>
    </PageContainer>
  )
}

/** Season Pass: the card, its facts, the two visits. */
function AccountPassLoading() {
  return (
    <PageContainer as="main" width="text" data-slot="account-loading" data-page="pass" aria-busy="true" aria-hidden className="space-y-6 py-8">
      <Title width="w-56" />
      <Skeleton className={`aspect-[1.6/1] w-full max-w-md rounded-lg ${SHAPE}`} />
      <div className="space-y-3"><Skeleton className={`h-4 w-64 ${SHAPE}`} /><Skeleton className={`h-4 w-48 ${SHAPE}`} /></div>
      <Rows count={2} />
    </PageContainer>
  )
}

/** Details: a form of labelled fields. */
function AccountDetailsLoading() {
  return (
    <PageContainer as="main" width="text" data-slot="account-loading" data-page="details" aria-busy="true" aria-hidden className="space-y-6 py-8">
      <Title />
      <Card><CardContent className="space-y-5 p-6">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="space-y-2"><Skeleton className={`h-4 w-24 ${SHAPE}`} /><Skeleton className={`h-11 w-full ${SHAPE}`} /></div>
        ))}
        <Skeleton className={`h-11 w-40 ${SHAPE}`} />
      </CardContent></Card>
    </PageContainer>
  )
}

export type AccountLoadingPage = "home" | "visits" | "pass" | "details"

export function AccountLoading({ page }: { page: AccountLoadingPage }) {
  return { home: <AccountHomeLoading />, visits: <AccountVisitsLoading />, pass: <AccountPassLoading />, details: <AccountDetailsLoading /> }[page]
}

/** The pay page: the badge, the title, the lines, the total and the one button, in the same card. */
export function PayLoading() {
  return (
    <main data-slot="pay-loading" aria-busy="true" aria-hidden className="flex min-h-dvh justify-center px-4 py-8 sm:py-12">
      <Card className="h-fit w-full max-w-(--page-form)">
        <CardContent className="space-y-4 p-5 pt-5 sm:p-8 sm:pt-8">
          <Skeleton className={`h-12 w-16 ${SHAPE}`} />
          <Title />
          <Skeleton className={`h-4 w-3/4 ${SHAPE}`} />
          <div className="space-y-3 pt-4">
            <div className="flex justify-between"><Skeleton className={`h-5 w-32 ${SHAPE}`} /><Skeleton className={`h-5 w-14 ${SHAPE}`} /></div>
            <div className="flex justify-between"><Skeleton className={`h-5 w-24 ${SHAPE}`} /><Skeleton className={`h-5 w-14 ${SHAPE}`} /></div>
            <div className="flex justify-between pt-3"><Skeleton className={`h-7 w-20 ${SHAPE}`} /><Skeleton className={`h-7 w-20 ${SHAPE}`} /></div>
          </div>
          <Skeleton className={`h-12 w-full ${SHAPE}`} />
        </CardContent>
      </Card>
    </main>
  )
}

/** The Season Pass checkout: the step count, the question, the options and the Continue bar. */
export function CheckoutLoading() {
  return (
    <PageContainer as="main" width="form" data-slot="checkout-loading" aria-busy="true" aria-hidden className="min-h-dvh py-8">
      <Skeleton className={`h-4 w-24 ${SHAPE}`} />
      <div className="mt-6 space-y-3"><Title width="w-72 max-w-full" /></div>
      <div className="mt-8 space-y-3">
        {Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className={`h-16 w-full rounded-lg ${SHAPE}`} />)}
      </div>
      <div className="mt-10 flex justify-end"><Skeleton className={`h-12 w-36 ${SHAPE}`} /></div>
    </PageContainer>
  )
}
