# Consent for the Season Pass and the booking form (Nov 30 2026)

> **Owner decision Nov 30 2026.** Hannah chose agreement by Continue for the Season Pass, as she decided for the booking form on Nov 25: no renewal checkbox, no renewal-terms block and no marketing line on the checkout, its renewal or the booking form's pass path. One line above the button says "By continuing, you agree to the Season Pass terms and the Trailhead terms of service.", and the renewal terms live in the Season Pass terms that line links (the `/terms` renewal clause still says the pass does not renew and must be rewritten to match). The checkout records the terms (version and time, source "checkout") and no marketing consent. Compliance exposure on record: the research found that ROSCA asks for express informed consent to the recurring charge before the card is charged, which a line agreeing by Continue to linked terms may not meet. It also found that Colorado's C.R.S. 6-1-732 asks for the renewal terms to be shown clearly and conspicuously before purchase, with a written acknowledgment and a notice 25 to 40 days before each renewal of a term of twelve months or more, and neither the notice nor the acknowledgment is built yet.

Not legal advice. This is product research to choose one consent pattern; a Colorado lawyer should read the final wording before launch. Statements marked **(inference)** are my reading, not a source's words.

## The question

The booking form has no checkboxes: Continue agrees to the terms and opts into email offers (Nov 25 decision). The Season Pass checkout had a required terms box and two marketing boxes that started off. The pass renews each season and charges a saved card after each visit. What must be explicit, and can one pattern serve both flows?

## What the sources say

**ROSCA, 15 U.S.C. 8403** (online sales with a negative option feature). A seller may not charge unless it (1) "clearly and conspicuously discloses all material terms of the transaction before obtaining the consumer's billing information", (2) "obtains a consumer's express informed consent before charging", and (3) "provides simple mechanisms for a consumer to stop recurring charges". https://www.law.cornell.edu/uscode/text/15/8403

**FTC negative option rule ("click to cancel").** The Eighth Circuit vacated the 2024 rule in July 2025 on procedural grounds, before it took effect. ROSCA, Section 5 and the 1973 rule still apply, and many state laws are as strict. I found no revival since. https://www.gtlaw.com/en/insights/2025/7/eighth-circuit-vacates-ftcs-click-to-cancel-rule and https://www.wilmerhale.com/en/sitecore/content/whlaunch/home/research/news-publications/20250801-eighth-circuit-vacates-the-ftcs-click-to-cancel-rule-but-federal-and-state-regulators-likely-to-remain-active

**Colorado, C.R.S. 6-1-732** (automatic renewal contracts). Present the renewal terms clearly and conspicuously before the contract is executed ("larger type than the surrounding text", or contrasting type or colour, or set off by marks). The terms include the cancellation policy, any recurring charges to the card, the length of the renewal term and any minimum purchase. Give a written acknowledgment the consumer can keep, with the terms, the cancellation policy and how to cancel. Give a "simple, cost-effective, timely, easy-to-use" way to cancel; a one-step online link after reasonable sign-in qualifies. For a term of twelve months or more, send a notice 25 to 40 days before each renewal. https://colorado.public.law/statutes/crs_6-1-732 and the Attorney General's FAQ https://coag.gov/app/uploads/2022/01/HB-21-1239-FAQ-Sheet_Final-120721-1.pdf

**Colorado SB25-145** (signed June 3 2025). A contract made online must offer online cancellation, one step, with the cancel link kept prominent beside any retention offer. Sources disagree on whether it took full effect in August 2025 or February 2026. https://leg.colorado.gov/bills/SB25-145 and https://ogletree.com/insights-resources/blog-posts/colorado-updates-requirements-for-consumer-and-business-facing-automatically-renewing-contracts/

**Stripe, saving a card for later.** "Add terms to your website or app that state how you plan to save payment method details and allow customers to opt in." To charge when the customer is offline the terms should include "the customer's agreement to your initiating a payment or a series of payments on their behalf for specified transactions", and you keep a record of it. https://docs.stripe.com/payments/save-and-reuse

**CAN-SPAM.** An opt-out law: marketing email needs no prior opt-in, but each message needs a clear opt-out that works for 30 days, honoured within 10 business days, and a physical address. https://www.ftc.gov/business-guidance/resources/can-spam-act-compliance-guide-business

**TCPA, marketing texts.** Prior express written consent (47 CFR 64.1200(f)(9)); practice guidance says it may not be a condition of purchase. A 2026 Fifth Circuit ruling read the statute more loosely, but the rule stands elsewhere. https://www.govinfo.gov/content/pkg/FR-2025-08-29/html/2025-16641.htm and https://www.nixonpeabody.com/insights/alerts/2026/02/27/fifth-circuit-holds-the-tcpa-does-not-require-prior-express-written-consent

## What this means for us (inference)

1. **The pass needs one explicit, unticked box.** "Express informed consent" to a recurring charge on a saved card is safest as an affirmative act that names the renewal and the charge, next to terms shown before the card form. A booking-style "by continuing" line is weaker for a renewal.
2. **A one-off visit needs no box.** It has no negative option. Continue plus a visible terms line is ordinary assent.
3. **Email offers need no box.** CAN-SPAM is opt-out, so "given by completing the purchase, withdrawn in Details or by the unsubscribe link" is lawful, as long as the line says so where the customer agrees. Bundling email consent into the purchase is fine; bundling text consent is not, so we send no marketing texts.
4. **Still owed outside the screens:** the written acknowledgment (the purchase confirmation must restate the renewal terms and how to cancel), a renewal notice 25 to 40 days before each renewal, a one-step cancel in the Trailhead account, and terms that match the screen.

## Recommendation, built

One pattern, `src/lib/consent/given.ts`. A one-off keeps the no-checkbox `TermsLine`. Any Season Pass (the checkout, its renewal, and the booking form when it sells a pass) shows `RenewalConsent` before the card: the renewal terms in a bordered, bold block, one required unticked box, and the email-offers line. Both flows record `{ termsVersion, at, source, marketingEmail: true, marketingText: false, autoRenewal }`, and the API gets terms accepted with email offers on (source "checkout" or "booking").

**PROPOSAL wording** (built from words already on screens): "Your pass renews by itself each year, and we email you about it." (the pass page), "$0 today. We charge the card after each visit." (the checkout summary), "Cancel any time in your Trailhead account." (the terms' "cancel the Pass at any time", with `ACCOUNT_NAME`), and the box: "I agree that my pass renews each year and my card is charged after each visit until I cancel. I accept the Season Pass terms and the Trailhead terms of service." Source for including each: ROSCA (1) and (2), C.R.S. 6-1-732(1)(b) and (2)(a), Stripe's save-and-reuse terms.

## For the owner

- **The published terms contradict the product.** `/terms` section 17 says "The Pass covers one season and does not renew on its own", while the pass page and the plans say it renews by itself. The terms need a renewal clause (and a new `TERMS_VERSION`) before the pass sells; a lawyer should write it.
- The terms' "Messages" line ("Marketing messages are sent only if you opted in") should say email offers come with a booking or purchase.
- The renewal notice (25 to 40 days before) and the confirmation's renewal and cancel wording are not built.
