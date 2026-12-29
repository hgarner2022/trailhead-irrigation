# How Trailhead shows up in Google: sitelinks and listings audit (Dec 28 2026)

Hannah, Dec 28 2026, looking at the brand search "trailhead irrigation": the links under the main result
are not the most effective. Wanted: "Book your service", then services such as spring turn-ons. Not wanted:
the "Pricing" link as it reads now, and the link titled "$145". Then: audit every listing.

Nothing is changed yet. This is the research and the proposed fixes.

## 1. What can and cannot be controlled

Google picks sitelinks by itself. There is no setting, in Search Console or anywhere, that chooses them.
Google's own page says they are automated and names what it reads:

- the page title and the headings ("informative, relevant, and compact"),
- the site's link structure and the words used in links to a page,
- repetition (it says to avoid it).

A link can only be removed for certain by deleting the page or marking it noindex, which also removes the
page from all of Google. That is too heavy for Pricing, which people search for ("trailhead irrigation
prices" is in "People also search for").

The words in a listing's title come from the `<title>`, the main visual title on the page, the `<h1>` and
`og:title`. The grey description comes from the meta description or from any text on the page; text marked
`data-nosnippet` is never used.

## 2. What was checked

- The six sitelinks in Hannah's screenshot.
- Google's `site:` results: 20 listings read (pages 1 and 3). Google asked for a sign-in after that, so the
  rest of its list was not read.
- All 57 pages in the live sitemap: the title, description, h1 and sharing tags each one serves today.

## 3. Findings

### 3.1 Why each sitelink reads the way it does

| Sitelink | Page | Where the words come from |
|---|---|---|
| Pricing | /pricing | The h1, "Pricing". The description is an FAQ answer about installs ($3,000 to $6,000), not the page's own description |
| Book your service | /book | The h1. The description is the footer's sentence |
| Sprinkler service in Erie ... | /services/erie | The h1. The description is the footer's sentence |
| Contact us | /contact | The h1. The description is the footer's sentence |
| $145 | /sprinkler-repair | Google's copy of the page is old (it still says "$145 a visit", changed Dec 16). With no short heading to use, it took the big price figure in the At a glance card |

So the label of a sitelink is the page's h1, and three of the five descriptions are the same footer sentence.

### 3.2 Problems found across the site

1. **The footer's sentence is the description of at least 7 listings** (the Erie, Louisville and Broomfield
   city pages, Book, Contact, First freeze dates, Christmas lights): "Sprinkler turn-ons, repairs, blowouts
   and new systems across Northern Colorado. Locally owned ...", sometimes with the phone, email and street
   address. Every one of those pages has a good description of its own that Google is passing over.
   No part of the site is marked `data-nosnippet`.
2. **Every page tells Google it is the homepage in its sharing tags.** `og:title`, `og:description` and
   `og:url` are the homepage's on all 37 non-blog pages (only blog posts set their own). `og:title` is one
   of the sources Google reads for a title, so each page sends two different answers. It is also what a
   link pasted into a text, Facebook or Nextdoor shows: every page shares as "Sprinkler Repair & Irrigation
   Installation in Erie, CO" with the homepage's address.
3. **Google's copies of the repair and tune-up pages are old.** Repair still shows "$145 a visit" and
   "price anything bigger before we start"; tune-up still shows "priced list". Both were rewritten Dec 16.
   Google has to fetch them again.
4. **Service pages are not sitelinks because the header's top level is Pricing, About and Blog.** Google's
   `site:` result shows the links Pricing, Service Areas, Services, About: the header bar, word for word.
   The services sit one level down in the dropdown.
5. **Descriptions too long to show whole** (Google shows about 155 to 160 characters): the six city pages
   (205 to 217, so "Book online or call Ryan" is always cut), First freeze dates (206), Installation (192),
   Services (185), Repair (180), Season Pass (179), the homepage (177) and seven more a little over.
6. **Titles too long to show whole** (about 60 characters): 22 pages, because "| Trailhead Lawn &
   Irrigation" adds 30. The worst: Water efficiency (87), Season Pass (81), About, Blowout (75), Tune-up (74).
   Google already cuts them ("... | Trailhead Lawn ...").
7. **Two pages have the same title**: /smart-controllers and /smart-controllers/erie are both "Rachio Smart
   Controllers in Erie, CO".
8. **One description breaks the savings rule**: the blog post "Are Smart Sprinkler Controllers Worth It"
   says "cut outdoor water use by 20-40%". The rule since Dec 15 is the EPA WaterSense line only.
9. Lawn Aeration and Christmas Lights are out of the nav but still in the sitemap and in Google. That is
   as decided Dec 15 (the pages stay up); listed so it is a known thing.

### 3.3 What is fine

Every page has exactly one h1, its own canonical address and its own description. The turn-on, blowout,
water rebates, Rachio Erie and blog listings show the description we wrote.

## 4. Proposed fixes

Small and safe, no words a customer reads on a page change:

- A. Mark the footer (blurb, phone, email, address) and the header `data-nosnippet`, so a listing's
  description comes from the page itself or its own meta description.
- B. Give every page its own `og:title`, `og:description` and `og:url` (one helper, so a page cannot forget).
- C. Shorten the long descriptions to under 155 characters, keeping their facts, with the action at the
  front. Shorten the long titles; a different title for the Rachio hub; fix the 20-40% line.
- D. After the deploy: IndexNow for Bing, and in Search Console request indexing for the homepage, Repair,
  Tune-up, Pricing, Book, Contact and the six city pages. Sitelinks then follow in days to weeks, on
  Google's timing.

Needs Hannah's answer (these change what a visitor sees):

- E. **Which pages should be the sitelinks.** To favour Book, Spring turn-on, Repair, Blowout and
  Installation, the strongest lever is the header: Google mirrors its top level. Options: leave the header
  and rely on A to D; or move Pricing from the header bar to the footer so the service pages are the
  prominent links. Pricing would stay in Google either way.
- F. **Short headings for the sitelink labels.** The label is the h1, and the service h1s are long
  ("Sprinkler blowout and winterization in Northern Colorado" is cut to "Sprinkler blowout and ..."). They
  were set Dec 16 on purpose, so they stay unless she wants them shorter.
- G. **The Pricing listing's description.** With A done it should fall back to the page's own description.
  If "I don't want pricing" means no install range in Google at all, the install FAQ answer on /pricing is
  where it comes from.

## Sources

- Google Search Central, Sitelinks: https://developers.google.com/search/docs/appearance/sitelinks
- Google Search Central, Influencing your title links: https://developers.google.com/search/docs/appearance/title-link
- Google Search Central, Link best practices: https://developers.google.com/search/docs/crawling-indexing/links-crawlable
- Google Search Central, Missing features in search results: https://support.google.com/webmasters/answer/9079920
- Search Engine Journal, noindex for sitelinks (John Mueller): https://www.searchenginejournal.com/noindex-for-sitelinks/494203/

## 5. Decisions and what was built (Hannah, Dec 28 2026)

- Pricing stays in the header and stays a sitelink. Its description was the problem: the install range
  ($3,000 to $6,000) under a link that says only "Pricing" reads as the price of everything.
- Built on branch `search-listings`:
  - The Pricing description now states the three prices people look up, read from Settings: "Spring
    turn-on $145 up to 8 zones. Fall blowout $95 up to 6 zones. Sprinkler repair $145 an hour, plus parts.
    Book online." The install block and the install FAQ answer on /pricing are `data-nosnippet`
    (`FaqItem.noSnippet`); a visitor reads them as before.
  - The footer's brand block and copyright line are `data-nosnippet`.
  - `withShare` (`src/lib/seo.ts`) gives every page its own sharing tags; `src/lib/site/share-tags.test.ts`
    fails on a (site) page that exports metadata without it.
  - Descriptions over 160 characters shortened on 14 pages and templates (no new facts, words cut only).
- Not changed, on purpose: page titles (they carry the search phrase; a long one is only cut at the brand
  name), the duplicate Rachio title, the service h1s, the header. The "20-40%" smart controller claim is in
  the blog post's body as well as its description, so it is a content decision, not a trim: still open.
- Still to do after the deploy: IndexNow, and Request indexing in Search Console (by hand) for the
  homepage, Pricing, Repair, Tune-up, Book, Contact and the six city pages. The "$145" sitelink goes away
  when Google re-reads the repair page.
