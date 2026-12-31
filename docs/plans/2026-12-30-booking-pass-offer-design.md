# Booking: the Season Pass offer and the desktop scroll (for review)

**Asked (Dec 30 2026):** the offer does not say what it adds or what it is; desktop needs a lot of scrolling; "Design things first".

**Seen on the live Details step (spring turn-on):** 1479px tall on a 1280x800 screen, Continue below the first screen; the offer is last and 359px; "Add Season Pass" does not name the fall blowout; pressing it changes the price list higher up and adds the July inspection question there.

**Research.** A web search (Dec 30) found no first-hand study of this pattern: Baymard's cross-sell findings are paywalled (https://baymard.com/checkout-usability/benchmark/step-type/cross-sell) and Jobber's and Housecall Pro's help pages do not show add-ons inside online booking (https://help.getjobber.com/hc/en-us/articles/13808363916951, https://help.housecallpro.com/en/articles/7887829-set-up-new-online-booking-services). Jobber shows optional add-ons on quotes (https://www.lawnandlandscape.com/article/jobber-debuts-new-quoting-features-optional-add-ons). So the three designs rest on the form's own patterns, not on outside proof.

**Designs** (reviewed in Storybook): A, choose one of two in place of the price; B, a shorter card under the price naming only what is added; C, one row. All three keep Back and Continue on screen on a laptop.

**Her review (Dec 30):** no side-by-side boxes; the single row (C) is the one, A and B are removed. She asked to see Review and for a wider layout: 768px on desktop (`--page-form-wide`), Review in two columns, all values from the theme.

**Built (Dec 30, "Make it live"):** the row replaces the card, the form is 768px on desktop, Back and Continue stay at the bottom, Review is two columns. In the fall, when the pass holds one visit, the row reads "Make it a Season Pass". Not built: the July inspection change, two columns on Details, the merged note and photos.
