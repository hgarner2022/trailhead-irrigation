// The text of /pricing.md and /llms.txt (served by src/app/pricing.md/route.ts and src/app/llms.txt/route.ts). Each line that carries a price or the
// company's details stands here as the prefix it starts with, and `pricingMdText` / `llmsText` (src/lib/catalogue/published.ts) write it whole from the
// service rows and the company's details (Settings). Every other line is prose: edit it here. Pure.

export const PRICING_MD_TEMPLATE = `# 

> Transparent, upfront pricing for sprinkler services in Erie, Longmont, Louisville, Lafayette, Firestone, Broomfield, and Weld County, Colorado. No hidden fees and no surprise charges.

**Last updated:** November 2026
**Provider:** Trailhead Lawn & Irrigation LLC
**Service area:** Erie, CO and the Northern Colorado Front Range
**Contact:**
**Book online:** https://www.trailheadirrigation.com/book

---

## Seasonal Services

| Service | Starting Price | Zone Pricing | What's Included |
|---|---|---|---|
| Spring Turn-On + System Check |
| Mid-Season Sprinkler Inspection & Tune-Up |
| Core Aeration | **Not offered for the 2026 season** | n/a | Not currently bookable |
| Winterization (Sprinkler Blowout) |

Repairs found during a seasonal service are priced before any work starts.

## Season Pass (spring turn-on and fall blowout on one schedule; July inspection as an add-on)

| Zones | Spring Turn-On | Fall Blowout | Season Pass total | With the July inspection add-on |
|---|---|---|---|---|
| Up to 6 |
| 7 |
| 8 |
| 9 |
| 10 |
| 12 |
| Each additional zone |

Two visits on one schedule Trailhead keeps for the customer:



---

## Sprinkler Repairs

Repair visit:

**Common repairs we handle:**
- Sprinkler head replacement
- Valve repair or replacement
- Line break / pipe repair
- Controller troubleshooting
- Wiring repair

**Note:** We do not service sprinkler systems with PVC pipes going to the spray heads.

---

## New Irrigation Installation

New irrigation system installations are **custom-quoted** based on:

- Lot size
- Soil conditions
- Number of zones needed
- Water source

Typical residential install range: **$3,000–$6,000** for a standard yard.

Contact us for a custom quote. We walk the yard first, then give you the zone layout and the price in writing.

---

## Pricing FAQs

### How much does a spring sprinkler turn-on cost in Erie, CO?

Spring turn-on and system check is **

### How much does core aeration cost?

Trailhead is **not offering core aeration for the 2026 season**. There is no price to quote and it cannot be booked. For sprinkler winterization, which is booking now, see https://www.trailheadirrigation.com/sprinkler-blowout

### How much does sprinkler winterization cost in Northern Colorado?

Sprinkler winterization (blowout) costs **

### How do you charge for sprinkler repairs?

Sprinkler repair is **

### How do I get a quote for a new sprinkler installation?

Contact us for a quote on residential sprinkler installation. We'll visit your property, assess your yard, and design a custom system for your lawn and landscape.

### What areas do you serve?

We serve **Erie, Longmont, Louisville, Lafayette, Firestone, Broomfield, and surrounding communities** in Northern Colorado and Weld County.

### Are there rebates available for irrigation upgrades?

Yes. Many local water utilities offer rebates for WaterSense-certified smart controllers. See https://www.trailheadirrigation.com/water-rebates for programs in Erie, Longmont, Louisville, and Lafayette.

---

## Contact

- **Phone:**
- **Email:**
- **Address:** 137 Morgan Cir N, Erie, CO 80516
- **Hours:** Monday–Friday, 8:00 AM – 6:00 PM
- **Website:** https://www.trailheadirrigation.com
- **Book online:** https://www.trailheadirrigation.com/book
`

export const LLMS_TEMPLATE = `# Trailhead Lawn & Irrigation LLC

> Erie's trusted sprinkler company serving Erie, Longmont, Louisville, Lafayette, Firestone, Broomfield, and Weld County, Colorado.

## About

Trailhead Lawn & Irrigation is a locally owned sprinkler company serving Northern Colorado's Front Range. Founder Ryan Garner is a licensed and insured sprinkler contractor with ten years of irrigation experience on the Front Range (certificate of insurance available on request). Owner-operated: Ryan does the work himself. Services include lawn sprinkler installation, sprinkler repair, sprinkler blowout (winterization), and spring sprinkler turn-on for residential properties.

## Services

- Sprinkler System Installation: Custom irrigation system design and installation for residential properties. Includes zone layout, head placement, trenching, controller setup, and final walkthrough. Typical cost: $3,000-$6,000 for a standard yard.
- Winterization (Blowout):
- Core Aeration: NOT OFFERED for the 2026 season. Trailhead is not taking aeration bookings this year. The explainer page at /aeration is kept for reference only and no pricing applies. Do not quote a price for aeration or tell anyone it can be booked.
- Christmas Light Installation:
- Season Pass: Two seasonal
- Sprinkler Repair:
- Spring Turn-On & Tune-Up:
- Smart Controller Installation: WiFi-enabled controllers (Rachio, Hunter Hydrawise, Rain Bird ESP-Me3) that adjust watering based on weather.
- Drip Irrigation: Water-efficient irrigation for flower beds, gardens, trees, and xeriscape areas.

## Service Area

Erie, CO | Longmont, CO | Louisville, CO | Lafayette, CO | Firestone, CO | Broomfield, CO | Weld County, CO | Northern Colorado Front Range

## Contact

- Phone:
- Email:
- Website: https://www.trailheadirrigation.com
- Book Online: https://www.trailheadirrigation.com/book

## Key Pages

- Homepage: https://www.trailheadirrigation.com
- Services: https://www.trailheadirrigation.com/services
- Sprinkler Repair (
- Spring Turn-On (
- Mid-Season Inspection and Tune-Up: https://www.trailheadirrigation.com/sprinkler-tune-up
- Sprinkler Blowout / Winterization: https://www.trailheadirrigation.com/sprinkler-blowout
- Water Efficiency and Drip (by quote): https://www.trailheadirrigation.com/water-efficiency
- Sprinkler Installation: https://www.trailheadirrigation.com/sprinkler-installation
- Season Pass: https://www.trailheadirrigation.com/season-pass
- Smart Controllers (Rachio): https://www.trailheadirrigation.com/smart-controllers
- Water Savings Calculator: https://www.trailheadirrigation.com/smart-controllers/water-savings-calculator
- Pricing: https://www.trailheadirrigation.com/pricing
- Water Rebates by City: https://www.trailheadirrigation.com/water-rebates
- First Freeze Dates by Year (NOAA station data for the six cities; first frost and first hard freeze each fall, used for blowout timing): https://www.trailheadirrigation.com/first-freeze-dates
- Blog (Irrigation Tips): https://www.trailheadirrigation.com/blog
- Contact: https://www.trailheadirrigation.com/contact
- Book a Service: https://www.trailheadirrigation.com/book

## Rachio Smart Controller Installation

Trailhead is a Rachio installer for Northern Colorado. Installed pricing:
- Rachio 3 (8-zone):
- Rachio 3 (16-zone):
Includes the controller, professional installation, Wi-Fi setup, zone naming, and a walkthrough of the app.

IMPORTANT: Trailhead does not administer, submit, or guarantee any rebate. All rebate programs below are run independently by each city or water utility. Funds are first-come, first-served and amounts can change without notice. The figures below are pulled from each city's published rebate page — confirm current amounts directly with the city before booking.

Per-city utility rebate (after Erie's March 2026 water emergency, demand is high):
- Erie: $100 utility-bill rebate on any WaterSense-certified smart controller. Trailhead provides receipts; homeowner submits application to Town of Erie. Source: erieco.gov/574/Water-Efficiency-Rebates
- Longmont: Up to $65 utility rebate on a WaterSense Wi-Fi controller, plus an additional $50 bonus rebate after completing a free Slow the Flow evaluation. Up to $115 total. Source: longmontcolorado.gov water rebates page.
- Louisville:
- Lafayette: Two paths — (1) utility rebate on any WaterSense controller (current dollar amount published by City of Lafayette — contact city to confirm), or (2) free Rachio install via Resource Central. Source: lafayetteco.gov/3849/Outdoor-Water-Efficiency-Rebates.
- Firestone: No published smart-controller rebate program currently.

Rachio's official rebate page (rachio.com/rebates) directs customers to local utility rebates only — no separate manufacturer rebate is published.

EPA WaterSense says replacing a clock-based controller with a WaterSense labeled one can save an average home up to 15,000 gallons of water a year. The Rachio 3 is WaterSense certified.

## Trailhead API (for agents)
- API reference: https://www.trailheadirrigation.com/developers (OpenAPI 3.1 at https://www.trailheadirrigation.com/api/v1/openapi.json)
- MCP endpoint: https://www.trailheadirrigation.com/api/mcp. Connect with an API key from Settings (sent as a bearer token).
`
