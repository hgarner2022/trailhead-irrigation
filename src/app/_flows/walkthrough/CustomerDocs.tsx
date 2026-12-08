// The Docs page of "Customer / Walkthrough (clickable)": three lines. Plain JSX so the page needs no MDX in the Storybook config.

export function CustomerDocs() {
  return (
    <div className="mx-auto max-w-3xl space-y-3 px-6 py-8 text-base leading-7 text-foreground">
      <h1 className="font-display text-3xl font-semibold text-navy">How to walk through</h1>
      <p><span className="font-semibold">Who you are.</span> Andrea Dalton, a customer of Trailhead, on your phone: 480 Briggs St, Erie CO 80516, 8 zones, Visa ending 4242, (970) 555-0123, andrea.dalton@example.com.</p>
      <p><span className="font-semibold">The story, and today.</span> Today is Wednesday, April 14, 2027. Last November Ryan repaired a head (paid, $145). On April 8 he did another repair and sent the $145 invoice, due April 22. You booked a spring turn-on for Wednesday, April 28 at 10:30 am. You hold no Season Pass. Steps 1 and 2 are the account before the story (sign in; the Home a customer with nothing booked sees). In step 3 you book another visit and pick its day and time: from then on Home, Your visits and A visit show it, ordered by date, and Start over forgets it. Step 11 is a choice of when a Season Pass is bought (April 14, January 12, July 14, October 12, December 14 or from the website on August 10, each its own today); a pass bought there shows on the Season Pass step and on Home. Every amount is the catalogue price for 8 zones: spring turn-on $145, repair $145, fall blowout $115.</p>
      <p><span className="font-semibold">The steps.</span> Book online, the texts and emails, your account, a visit, pay an invoice, your receipt, Season Pass, Details, a quote.</p>
      <p><span className="font-semibold">What to do.</span> Click Next, or tap anything in the phone.</p>
    </div>
  )
}
