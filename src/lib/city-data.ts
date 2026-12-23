import { dollars, type Prices } from "@/lib/catalogue/prices"
import { sentenceStart } from "@/lib/site/season-words"

export interface CityData {
  slug: string
  name: string
  county: string
  population: string
  elevation: string
  waterProvider: string
  waterProviderPhone?: string
  waterProviderEmail?: string
  restrictionLevel: "mandatory" | "voluntary" | "none"
  restrictionSummary: string
  wateringDays: string
  wateringTimeRestriction: string
  backflowDeadline: string
  backflowDevice: string
  soilType: string
  housingAge: string
  cityNote: string
  /**
   * City-specific winterization context, surfaced in the blowout section on
   * /services/[city]. Written per city rather than templated so the section
   * isn't near-duplicate copy across pages.
   */
  winterNote?: string
  introText: string
  whyLocal: string
  /** An answer that states a price is a function of the published prices (`Prices`, from the service rows Settings edits); read them with `cityFaqs`. */
  faqs: { question: string; answer: string | ((p: Prices) => string) }[]
  relatedBlogSlugs: string[]
  /**
   * Field-guide content for the Nov 2026 city page template. Optional so a
   * city can ship with the data above and pick these up as photos and
   * Ryan's notes arrive. Sections that need a missing field are skipped.
   */
  guide?: CityGuide
}

export interface CityGuide {
  /** A photo of the town for the "Ryan on {City}" block. */
  placeImage?: string
  placeAlt?: string
  /** Big number on the local sign, e.g. "2". */
  wateringDaysPerWeek?: string
  /** One line on the rebate, with the page it links to. */
  rebate?: { label: string; href: string }
  /** When the watering and backflow rules were last checked. */
  rulesCheckedOn: string
  neighborhoods?: string[]
  /** Ryan, first person, about where he works in this town. */
  ryanNote?: string
  /** One local sentence per service tile, keyed by the tile href. */
  serviceNotes?: Record<string, string>
  /** Authors of Google reviews from customers in this city (see reviews.ts). */
  reviewAuthors?: string[]
}

export const CITY_DATA: CityData[] = [
  {
    slug: "erie",
    name: "Erie",
    county: "Weld & Boulder County",
    population: "42,700+",
    elevation: "5,000 ft",
    waterProvider: "Town of Erie Water Department",
    waterProviderPhone: "303-926-2870",
    restrictionLevel: "voluntary",
    restrictionSummary: "Erie is on a voluntary two-day-a-week schedule right now, and the Town can add a third day during hot stretches.",
    wateringDays: "Even addresses water Monday and Thursday, odd addresses Tuesday and Friday. During extreme heat, the Town may authorize a third day (even adds Saturday, odd adds Sunday).",
    wateringTimeRestriction: "The Town recommends watering in the cool morning hours, when less water is lost to evaporation. It publishes no time-of-day rule.",
    backflowDeadline: "Colorado state law requires annual testing. Contact the Town of Erie at 303-926-2870 for the local compliance deadline.",
    backflowDevice: "PVB or RPZ assemblies accepted per Colorado state requirements.",
    soilType: "Heavy clay-loam soil that expands when wet and contracts when dry. Cycle-and-soak irrigation is essential to prevent runoff.",
    housingAge: "Predominantly newer construction (post-2000). Major communities include Erie Highlands, Collier's Hill, Flatiron Meadows, Compass, and Brennan.",
    cityNote: "Erie went through a water supply emergency in early 2026 that banned residential sprinkler use through March. The town now asks for two watering days a week.",
    winterNote:
      "Every zone blown clear with compressed air before the first hard freeze, which near Erie usually comes in the second half of October.",
    introText: "Trailhead installs, repairs, blows out and turns on sprinkler systems across Erie. We know Erie's heavy clay, the Town's watering schedule and the neighborhoods.",
    whyLocal: "We know the soil, the watering rules and the neighborhoods. We've worked in Erie Highlands, Collier's Hill, Flatiron Meadows and most of the newer developments in town.",
    faqs: [
      {
        question: "What are Erie's watering restrictions in 2026?",
        answer: "Erie is under a voluntary 2-day-per-week schedule. Even addresses water Monday and Thursday, odd addresses water Tuesday and Friday. The Town may authorize a third day during extreme heat. Check erieco.gov/drought for the latest updates.",
      },
      {
        question: "How much does sprinkler installation cost in Erie?",
        answer: "Most installs in Erie run $3,000 to $6,000, depending on yard size, the number of zones and the controller. Ryan walks the yard, designs the zone layout and gives you the layout and the price before anyone digs.",
      },
      {
        question: "When should I turn on my sprinklers in Erie?",
        answer: (p) => `${sentenceStart(p.season.turnOnBest)}, once nights stay above freezing for about a week. At the turn-on we bring the system up slowly, run every zone, adjust the heads, check for leaks and program the controller for Erie's schedule.`,
      },
      {
        question: "Does Erie require annual backflow testing?",
        answer: "Colorado state law requires annual backflow testing for every irrigation system connected to municipal water. Call the Town of Erie at 303-926-2870 for your deadline.",
      },
    ],
    relatedBlogSlugs: ["spring-sprinkler-startup-colorado", "water-optimization-tips-colorado", "colorado-water-restrictions-2026"],
    guide: {
      placeImage: "/images/erie-old-town-briggs-street.jpg",
      placeAlt: "Looking down Briggs Street in Old Town Erie, Colorado",
      wateringDaysPerWeek: "2",
      rebate: { label: "Town of Erie rebate on WaterSense smart controllers", href: "/water-rebates/erie" },
      rulesCheckedOn: "November 1, 2026",
      neighborhoods: ["Erie Highlands", "Collier's Hill", "Flatiron Meadows", "Compass", "Brennan", "Old Town"],
      ryanNote:
        "Erie is home. I know the clay, the Town's watering schedule and just about every neighborhood here. I've worked in Erie Highlands, Collier's Hill, Flatiron Meadows, Compass and most of the newer developments, and in Old Town too.",
      serviceNotes: {
        "/spring-turn-on": "Erie asks for two watering days a week, so at turn-on we set the controller to the Town's schedule.",
        "/sprinkler-repair": "Most Erie homes were built after 2000 and still run the builder's original system, and we work on all of them.",
        "/sprinkler-blowout": "Every zone blown clear with compressed air before the first hard freeze, which near Erie usually comes in the second half of October.",
        "/sprinkler-installation": "Erie's clay-loam swells when wet and shrinks when dry, so we design for cycle-and-soak watering from the start.",
        "/smart-controllers": "The Town of Erie offers a rebate on WaterSense controllers like the Rachio 3.",
        "/water-efficiency": "Rotator nozzles and drip lines stretch Erie's two-day watering schedule further.",
      },
      reviewAuthors: ["Joanna Toy", "Jeremy Hampton", "Brent Bell", "Alyson Tobyne"],
    },
  },
  {
    slug: "longmont",
    name: "Longmont",
    county: "Boulder County",
    population: "98,900+",
    elevation: "4,979 ft",
    waterProvider: "City of Longmont Water Department",
    waterProviderPhone: "303-651-8416",
    waterProviderEmail: "backflow@longmontcolorado.gov",
    restrictionLevel: "voluntary",
    restrictionSummary: "Longmont holds some of the most senior water rights on the South Platte River, which gives it a steadier supply than its neighbors. The city is at a Drought Watch level, with voluntary guidelines only.",
    wateringDays: "Voluntary guideline: water no more than twice per week. No mandatory odd/even schedule.",
    wateringTimeRestriction: "Voluntary: water before 10 AM or after 6 PM. The city asks you to wait until May to turn on automatic sprinklers.",
    backflowDeadline: "Annual testing is required between April and September, and the city assigns each property its own deadline. Results go to backflow@longmontcolorado.gov.",
    backflowDevice: "RPZ (Reduced Pressure Zone) assemblies required. DCVAs (Double Check Valve Assemblies) are no longer allowed for new irrigation connections.",
    soilType: "Heavy clay-loam soil consistent with the Northern Front Range. Alkaline pH with poor natural drainage. Cycle-and-soak irrigation recommended to prevent runoff on clay.",
    housingAge: "Most homes built in the 1970s-1980s. Many irrigation systems are aging and may need updates, repairs, or full replacements. Newer developments on the south and east edges include Somerset Meadows and Idaho Creek.",
    cityNote: "Longmont's senior water rights make severe mandatory restrictions less likely here than in other Front Range cities. The city also runs a well-established backflow program.",
    winterNote:
      "A lot of Longmont systems were built to drain on their own, and a compressed-air blowout clears what gravity leaves behind.",
    introText: "Trailhead serves Longmont. We install, repair, blow out and turn on sprinkler systems across the city. A lot of the homes here have systems from the 1970s and 80s that need repair or upgrading.",
    whyLocal: "A lot of the systems here are 30 to 40 years old, and the usual problems are low pressure and worn valves. We go through the system, walk you through what we found and help you plan what's next.",
    faqs: [
      {
        question: "Does Longmont have watering restrictions in 2026?",
        answer: "Longmont is at a Drought Watch level with voluntary guidelines. The city asks you to water no more than twice a week, before 10 AM or after 6 PM.",
      },
      {
        question: "How much does sprinkler repair cost in Longmont?",
        answer: (p) => `Sprinkler repair is ${dollars(p.repair.hourly)} an hour, plus parts. We come out, diagnose the problem and take care of small fixes where we can. If there's more going on, we walk you through what we found before we start.`,
      },
      {
        question: "Does Longmont require backflow testing?",
        answer: "The City of Longmont requires annual backflow testing between April and September and assigns each property its own deadline. Only RPZ devices are accepted for new installations. Questions go to backflow@longmontcolorado.gov or 303-651-8416.",
      },
      {
        question: "My sprinkler system in Longmont is old. Should I replace it?",
        answer: "If you're seeing frequent repairs, low pressure or uneven coverage, a new system can be the better choice. We go through the system, walk you through what we found and help you plan what's next for your yard.",
      },
    ],
    relatedBlogSlugs: ["signs-irrigation-system-needs-repair", "smart-irrigation-controllers-worth-it", "how-much-does-sprinkler-system-cost-colorado"],
    guide: {
      placeImage: "/images/longmont-main-street-aerial.jpg",
      placeAlt: "Main Street in Longmont, Colorado from the air on a summer evening",
      wateringDaysPerWeek: "2",
      rebate: { label: "Longmont rebates on Wi-Fi controllers, nozzles and drip", href: "/water-rebates/longmont" },
      rulesCheckedOn: "November 1, 2026",
      neighborhoods: ["Old Town", "Prospect", "Southmoor Park", "Somerset Meadows", "Idaho Creek", "Ute Creek"],
      ryanNote:
        "Longmont has some of the most established yards around, with big trees and lawns that have been cared for over decades. I enjoy working on those older systems and keeping them running well. I work all over town, from Old Town out to the newer streets on the south and east side.",
      serviceNotes: {
        "/spring-turn-on": "Longmont asks you to hold off on automatic sprinklers until May, so we schedule turn-ons here to match.",
        "/sprinkler-repair": "Many Longmont systems date to the 70s and 80s, and we work on the older brass and galvanized parts as well as new PVC.",
        "/sprinkler-blowout": "A lot of Longmont systems were built to drain on their own, and a compressed-air blowout clears what gravity leaves behind.",
        "/sprinkler-installation": "Longmont requires an RPZ backflow on new irrigation connections, and we install to that standard.",
        "/smart-controllers": "Longmont pays a rebate on Wi-Fi controllers, with a bonus after a free Slow the Flow evaluation.",
        "/water-efficiency": "Longmont also pays rebates on rotary nozzles, drip conversion and rain sensors, so these upgrades cost less here.",
      },
      reviewAuthors: ["Scott Przygocki", "Brian Salts-Halcomb", "Lori Larrabee"],
    },
  },
  {
    slug: "louisville",
    name: "Louisville",
    county: "Boulder County",
    population: "20,600+",
    elevation: "5,335 ft",
    waterProvider: "City of Louisville Public Works / Water Division",
    waterProviderPhone: "303-335-4785",
    waterProviderEmail: "backflow@LouisvilleCO.gov",
    restrictionLevel: "voluntary",
    restrictionSummary: "Louisville is under voluntary drought restrictions. The city recommends watering no more than twice per week during evening, night, or early morning hours.",
    wateringDays: "Voluntary guideline: water no more than twice per week. No mandatory odd/even schedule published.",
    wateringTimeRestriction: "Recommended: water in the evening, overnight or early morning. The city asks you to wait until May or June to turn on sprinklers.",
    backflowDeadline: "September 30 each year. Test results are submitted through BSI Online (bsionline.com). Questions go to backflow@LouisvilleCO.gov or 303-335-4785.",
    backflowDevice: "RPZ or PVB assemblies accepted. Testing must be performed by a state-licensed backflow tester (required since July 2024).",
    soilType: "Clay-loam soil at the base of the foothills. Terrain is slightly more varied than the plains cities, with some hillier lots near Coal Creek and the western edges of town. Slopes may need different head types and zone configurations.",
    housingAge: "Median home built around 1991. Mix of 1970s-1990s neighborhoods with some newer development. The Marshall Fire (December 2021) destroyed 1,000+ homes in the Louisville/Superior area. Rebuilt homes present opportunities for modern irrigation systems.",
    cityNote: "Many Louisville homes rebuilt after the Marshall Fire now have brand-new irrigation systems with smart controllers.",
    winterNote:
      "Louisville sits at 5,335 feet, so the first freeze can come a little earlier here. Booking your blowout early in the season gives you the widest choice of days.",
    introText: "Trailhead serves Louisville. We install, repair, winterize and turn on sprinkler systems across the city, on established yards and brand-new ones.",
    whyLocal: "Louisville's lots near Coal Creek and on the west side of town are hillier than the plains cities, so a head layout that works in Erie doesn't always work here. We lay out zones and pick heads for the slope.",
    faqs: [
      {
        question: "Does Louisville have watering restrictions?",
        answer: "Louisville is under voluntary drought restrictions. The city recommends watering no more than twice a week, in the evening or early morning, and waiting until May or June to turn on sprinklers.",
      },
      {
        question: "When is the backflow testing deadline in Louisville?",
        answer: "September 30 each year. Results are submitted through BSI Online. Questions go to backflow@LouisvilleCO.gov or 303-335-4785.",
      },
      {
        question: "Do you install sprinkler systems for rebuilt homes in Louisville?",
        answer: "We do. Ryan designs the system for your yard, with a smart controller, rotary nozzles and drip for the flower beds, and gives you the layout and the price before anyone digs.",
      },
      {
        question: "How do I winterize my sprinklers in Louisville?",
        answer: (p) => `Book a sprinkler blowout between ${p.season.blowoutFrom} and ${p.season.blowoutTo}, before the first hard freeze. Louisville sits at 5,335 feet, so freezes can come earlier here than in lower towns. A blowout is ${dollars(p.blowout.price)} for up to ${p.blowout.includedZones} zones, plus ${dollars(p.blowout.extraZonePrice)} for each additional zone.`,
      },
    ],
    relatedBlogSlugs: ["when-to-winterize-sprinklers-colorado", "what-to-expect-sprinkler-installation", "smart-irrigation-controllers-worth-it"],
    guide: {
      placeImage: "/images/louisville-flatirons-fall.jpg",
      placeAlt: "Fall color and the Flatirons, looking west from Louisville, Colorado",
      wateringDaysPerWeek: "2",
      rebate: { label: "Free Rachio installs for eligible customers through Resource Central, limited each season", href: "/water-rebates/louisville" },
      rulesCheckedOn: "November 1, 2026",
      neighborhoods: ["Old Town", "Coal Creek Ranch", "Harper Lake", "Centennial Valley", "Steel Ranch", "North End"],
      ryanNote:
        "Louisville has some of the prettiest streets around, with mature trees and yards people really care about. I work all over town, from Old Town out to Coal Creek Ranch and Harper Lake, on brand-new systems and on ones that have been there for decades.",
      serviceNotes: {
        "/spring-turn-on": "Louisville's lots get hillier near Coal Creek, so at turn-on we check the slope zones and the heads at the bottom of them.",
        "/sprinkler-repair": "Louisville's older streets have beautiful mature trees, and we're used to working around their roots when we repair a line.",
        "/sprinkler-blowout": "Louisville sits at 5,335 feet, so the first freeze can come a little earlier here. Booking your blowout early in the season gives you the widest choice of days.",
        "/sprinkler-installation": "Louisville's terrain varies more than the plains towns, so we lay out zones and head types by slope.",
        "/smart-controllers": "Resource Central has offered free Rachio installs to eligible Louisville water customers, limited each season. If you already have one, we can set it up and dial it in.",
        "/water-efficiency": "Louisville residents can get a free Slow the Flow evaluation, and we can do the nozzle and drip upgrades it recommends.",
      },
    },
  },
  {
    slug: "lafayette",
    name: "Lafayette",
    county: "Boulder County",
    population: "30,700+",
    elevation: "5,236 ft",
    waterProvider: "City of Lafayette Water Division",
    waterProviderPhone: "303-665-5588",
    restrictionLevel: "mandatory",
    restrictionSummary: "Lafayette's water conservation rules are permanent and apply year-round, whatever the drought level (enacted 2013). Outdoor watering is limited to 3 days a week, with no watering between 10 AM and 6 PM.",
    wateringDays: "Up to 3 days a week, for every address. Low-volume drip irrigation is exempt from the 3-day limit.",
    wateringTimeRestriction: "Mandatory: no outdoor watering between 10 AM and 6 PM. Hand-watering with a shut-off nozzle is allowed, and new plantings may be watered for up to 30 consecutive days from planting.",
    backflowDeadline: "The testing cycle runs January through August, with results submitted through BSI Online (backflow.com, 888-966-6050). Missing it can mean fees and water service interruptions.",
    backflowDevice: "PVB (Pressure Vacuum Breaker) for systems without injector pumps. RPZ (Reduced Pressure Assembly) required for systems with injector pumps.",
    soilType: "Clay-loam soil consistent with the Northern Front Range. Western portions closer to the foothills may have rockier, thinner soil that drains faster and needs different irrigation approaches.",
    housingAge: "Mix of older and newer neighborhoods. Popular areas include Indian Peaks, Waneka Lake, White Hawk Ranch, Spring Creek, and Blue Heron.",
    cityNote: "Lafayette's watering rules are permanent: up to three days a week and no watering between 10 AM and 6 PM. A smart controller that keeps to both rules on its own is a good fit here.",
    winterNote:
      "Every zone blown clear with compressed air before the first hard freeze, so the system comes up clean for Lafayette's three-day schedule in spring.",
    introText: "Lafayette's watering rules are permanent, three days a week with no watering between 10 AM and 6 PM, so we design and program systems to work inside them.",
    whyLocal: "We program controllers for the 3-day limit and the 10 AM to 6 PM window, and we recommend smart controllers that adjust for the weather.",
    faqs: [
      {
        question: "What are Lafayette's watering restrictions?",
        answer: "Lafayette's rules are permanent and apply year-round, whatever the drought level: up to 3 days a week and no watering between 10 AM and 6 PM. Low-volume drip irrigation is exempt from the 3-day limit, and new plantings get a 30-day exception.",
      },
      {
        question: "When is the backflow testing deadline in Lafayette?",
        answer: "Lafayette's backflow testing cycle runs January through August, through BSI Online. Call 888-966-6050 with questions.",
      },
      {
        question: "Do I need a smart controller in Lafayette?",
        answer: "We recommend one. A smart controller like the Rachio 3 or Hunter Hydrawise keeps to the 3-day limit and the 10 AM to 6 PM window on its own, and adjusts for rain and temperature.",
      },
      {
        question: "How much does a sprinkler system cost in Lafayette?",
        answer: "Most installs in Lafayette run $3,000 to $6,000, depending on yard size and zone count. Ryan designs the zone layout and gives you the layout and the price before anyone digs, and we can set up a smart controller programmed for Lafayette's three-day schedule.",
      },
    ],
    relatedBlogSlugs: ["smart-irrigation-controllers-worth-it", "colorado-water-restrictions-2026", "drip-irrigation-vs-spray-heads"],
    guide: {
      placeImage: "/images/lafayette-town.jpg",
      placeAlt: "Waneka Lake in Lafayette, Colorado in fall, with snow on the peaks behind it",
      wateringDaysPerWeek: "3",
      rebate: { label: "City of Lafayette smart controller rebate and free Rachio installs", href: "/water-rebates/lafayette" },
      rulesCheckedOn: "November 1, 2026",
      neighborhoods: ["Old Town", "Indian Peaks", "Waneka Lake", "White Hawk Ranch", "Spring Creek", "Blue Heron"],
      ryanNote:
        "I'm in Lafayette most weeks. There's a nice mix here, from the older streets around Old Town to Indian Peaks and Waneka Lake, and a lot of homeowners who take real pride in their gardens and drip beds.",
      serviceNotes: {
        "/spring-turn-on": "Lafayette limits watering to three days a week year-round, so at turn-on we set the controller to fit that schedule.",
        "/sprinkler-repair": "Lafayette mixes 70s neighborhoods with new builds, and we work on the old brass and the new PVC alike.",
        "/sprinkler-blowout": "Every zone blown clear with compressed air before the first hard freeze, so the system comes up clean for Lafayette's three-day schedule in spring.",
        "/sprinkler-installation": "Lots on Lafayette's west side can be rockier and drain faster, so we design zones for the soil we actually find.",
        "/smart-controllers": "Lafayette pays a rebate on WaterSense controllers, and Resource Central runs a free Rachio install program.",
        "/water-efficiency": "Drip is exempt from Lafayette's three-day limit, so converting beds to drip gives you more room to water.",
      },
      reviewAuthors: ["Lori Ginn", "Daniel Cooperider", "Nicole Duke", "Todd Camnitz"],
    },
  },
  {
    slug: "firestone",
    name: "Firestone",
    county: "Weld County",
    population: "20,800+",
    elevation: "4,971 ft",
    waterProvider: "Town of Firestone (water supplied by Central Weld County Water District)",
    waterProviderPhone: "303-833-3291",
    restrictionLevel: "none",
    restrictionSummary:
      "Firestone has no mandatory watering schedule right now. The Town asks for sensible conservation, and we set run times to match.",
    wateringDays: "No mandatory schedule is published. The Town asks for voluntary conservation: water in the cool morning hours and only as much as the lawn needs.",
    wateringTimeRestriction: "The Town recommends watering in the cool morning hours, when less water is lost to evaporation. It publishes no time-of-day rule.",
    backflowDeadline: "Colorado state law requires annual backflow testing. Call the Town of Firestone Water Department at 303-833-3291 for local requirements.",
    backflowDevice: "Per Colorado state requirements. Contact the Town for specific device requirements.",
    soilType: "Clay to sandy-loam mix. Firestone sits on the eastern plains side of I-25, where soils trend slightly sandier than foothills communities. Expansive clay is still present in many areas.",
    housingAge: "Almost entirely newer construction (post-2000). Firestone grew from under 2,000 residents in 2000 to over 20,000 today. Most homes are in planned subdivisions with HOA-managed common areas.",
    cityNote: "Firestone's water supply is changing. The Central Weld County Water District contract ends in August 2028, and the Town is securing other sources, so an efficient system is a good thing to have here.",
    winterNote:
      "Firestone's newer systems want a blowout every fall too. The town is open and breezy, so we like to get blowouts here done early in the season while the weather is still nice.",
    introText: "Almost every home in Firestone was built after 2000, so most systems are fairly new. We handle repairs, blowouts and spring turn-ons across Firestone.",
    whyLocal: "Nearly every system in Firestone is newer construction. A new system still wants a blowout each fall, a turn-on each spring and a head replaced now and then after the mower finds it.",
    faqs: [
      {
        question: "Does Firestone have watering restrictions?",
        answer: "Firestone has no mandatory watering schedule right now, only voluntary conservation guidelines. We set your run times for the soil and the weather here.",
      },
      {
        question: "Do you service sprinkler systems in Firestone?",
        answer: "We do sprinkler repair, fall blowouts, spring turn-ons and new installations throughout Firestone.",
      },
      {
        question: "My Firestone home is newer. Does the sprinkler system still need maintenance?",
        answer: "A newer system still wants a fall blowout and a spring turn-on every year. Heads get clipped by mowers and controllers need a seasonal reset, and a check each spring keeps everything running well for years.",
      },
      {
        question: "How much is a sprinkler blowout in Firestone?",
        answer: (p) => `A sprinkler blowout is ${dollars(p.blowout.price)} for up to ${p.blowout.includedZones} zones, plus ${dollars(p.blowout.extraZonePrice)} for each additional zone. Book between ${p.season.blowoutFrom} and ${p.season.blowoutTo} to get on the schedule before the first freeze.`,
      },
    ],
    relatedBlogSlugs: ["when-to-winterize-sprinklers-colorado", "signs-irrigation-system-needs-repair", "how-to-adjust-sprinkler-heads"],
    guide: {
      placeImage: "/images/firestone-fall-pond.jpg",
      placeAlt: "Fall cottonwoods reflected in a pond in Firestone, Colorado",
      rulesCheckedOn: "November 1, 2026",
      neighborhoods: ["Saddleback", "Saint Vrain Ranch", "Booth Farms", "Stoneridge", "Barefoot Lakes", "Historic Firestone"],
      ryanNote:
        "Firestone is growing fast, and most of the yards here are newer, which makes for clean systems that are a pleasure to keep running right. I work in Saddleback, Saint Vrain Ranch and most of the newer subdivisions in town.",
      serviceNotes: {
        "/spring-turn-on": "Firestone has no mandatory watering schedule, so at turn-on we set run times for the sandier soil on this side of I-25.",
        "/sprinkler-repair": "Most Firestone systems went in with the house after 2000, and we know the parts the builders used.",
        "/sprinkler-blowout": "Firestone's newer systems want a blowout every fall too. The town is open and breezy, so we like to get blowouts here done early in the season while the weather is still nice.",
        "/sprinkler-installation": "Firestone's soil runs sandier than the foothills towns, with pockets of expansive clay, so we check the soil before we lay out zones.",
        "/smart-controllers": "A Rachio 3 skips watering before rain or a freeze and adjusts run times by season. EPA WaterSense says a labeled controller can save an average home up to 15,000 gallons of water a year.",
        "/water-efficiency": "Firestone's newer lots are big and open, and rotary nozzles cut wind drift on the wide zones.",
      },
    },
  },
  {
    // Sources (verified 2026-08-17):
    //   broomfield.org/4491/Drought-Levels-and-Status  — Drought Watch declared Feb 9 2026
    //   broomfield.org/4490/Water-Use-Ordinance        — even/odd days, 6pm-10am window
    //   broomfield.org/4249/Water-Use-and-Drought-Levels — 3 days normal / 2 requested
    // Broomfield is a consolidated city-county, so there is no separate county.
    slug: "broomfield",
    name: "Broomfield",
    county: "City and County of Broomfield",
    population: "80,200+",
    elevation: "5,344 ft",
    waterProvider: "City and County of Broomfield (Public Works)",
    waterProviderPhone: "303-469-3301",
    restrictionLevel: "voluntary",
    restrictionSummary:
      "Broomfield has been under a Drought Watch since February 2026. The City asks residents to water two days a week instead of the three the ordinance normally allows, and only between 6 p.m. and 10 a.m.",
    wateringDays:
      "Under the standing ordinance, addresses ending in an even number may water Monday, Wednesday, and Friday. Odd-numbered addresses may water Tuesday, Thursday, and Sunday. Under the current Drought Watch, the City asks you to use no more than two of your allowed days.",
    wateringTimeRestriction:
      "Watering is allowed only between 6 p.m. and 10 a.m. The 10 a.m. to 6 p.m. blackout is part of Broomfield's permanent water use ordinance. Leaking sprinkler systems must be repaired within 10 days of notice.",
    backflowDeadline:
      "Colorado state law requires annual backflow testing on any irrigation system connected to municipal water. Broomfield runs its cross-connection control program through Public Works. Call them at 303-469-3301 for your deadline.",
    backflowDevice:
      "PVB or RPZ assemblies per Colorado state requirements. Contact Broomfield Public Works to confirm what's approved for your connection.",
    soilType:
      "Expansive clay that varies noticeably between neighborhoods, sometimes within a few blocks. It swells when wet and shrinks when dry, and that movement shifts sprinkler heads and pipe over time. Cycle-and-soak watering lets the water soak in where long single runs would run off.",
    housingAge:
      "A wide mix. Original Broomfield dates to the 1950s and 60s, while Anthem, Anthem Ranch, Anthem Highlands, The Broadlands, and Wildgrass are largely post-2000. Baseline, the former North Park development in northeast Broomfield, is still building out toward roughly 9,000 homes.",
    cityNote:
      "Broomfield's watering window is a tight one. The 10 a.m. to 6 p.m. blackout is permanent and the Drought Watch asks for two days a week, so your system delivers a full week of water in a narrow overnight window. Good zone timing and efficient heads make the most of it.",
    winterNote:
      "Original Broomfield's systems have seen a lot of winters, and a compressed-air blowout each fall keeps them, and the newer Anthem, Broadlands and Baseline systems, ready for spring.",
    introText:
      "Broomfield has a permanent 10 a.m. to 6 p.m. watering blackout and a Drought Watch asking for two days a week, so zone layout and run times matter here. We handle repairs, blowouts, spring turn-ons and new installations across Broomfield.",
    whyLocal:
      "We know the even and odd schedule, the overnight watering window and how much the clay varies between Original Broomfield and the newer Anthem and Baseline neighborhoods, which helps when we set run times or work out why one zone floods while another stays dry.",
    faqs: [
      {
        question: "What days can I water my lawn in Broomfield?",
        answer:
          "Even-numbered addresses may water Monday, Wednesday, and Friday. Odd-numbered addresses may water Tuesday, Thursday, and Sunday. Broomfield has been under a Drought Watch since February 2026 and asks residents to voluntarily use no more than two of those days. Watering is only allowed between 6 p.m. and 10 a.m.",
      },
      {
        question: "Are Broomfield's watering restrictions mandatory?",
        answer:
          "The two-day-a-week reduction is voluntary under the current Drought Watch. The 10 a.m. to 6 p.m. watering blackout is mandatory year-round under Broomfield's permanent water use ordinance. Check broomfield.org for the current status.",
      },
      {
        question: "How much is a sprinkler blowout in Broomfield?",
        answer:
          (p) => `A sprinkler blowout is ${dollars(p.blowout.price)} for up to ${p.blowout.includedZones} zones, plus ${dollars(p.blowout.extraZonePrice)} for each additional zone. Book in ${p.season.blowoutMonths.join(" or ")} to get a date before the first hard freeze.`,
      },
      {
        question: "Do you service older sprinkler systems in Original Broomfield?",
        answer:
          "We do, happily. The original neighborhoods have systems that have seen a lot of winters, and we keep them running well. We repair, replace and winterize them, and we walk you through what we found and help you plan what's next.",
      },
      {
        question: "Does Broomfield require annual backflow testing?",
        answer:
          "Colorado state law requires annual testing on any irrigation system tied to municipal water, and Broomfield runs its program through Public Works. Call them at 303-469-3301 for your deadline.",
      },
    ],
    relatedBlogSlugs: ["when-to-winterize-sprinklers-colorado", "water-optimization-tips-colorado", "smart-irrigation-controllers-worth-it"],
    guide: {
      placeImage: "/images/broomfield-town.jpg",
      placeAlt: "Broomfield, Colorado with the Flatirons and the snowy Front Range behind it",
      wateringDaysPerWeek: "2",
      rulesCheckedOn: "November 1, 2026",
      neighborhoods: ["Original Broomfield", "Anthem", "Anthem Ranch", "The Broadlands", "Wildgrass", "Baseline"],
      ryanNote:
        "Broomfield has a bit of everything, from the original neighborhoods with their big trees to Anthem, the Broadlands and Baseline. I like the variety. I work all over the city and know how the soil and the watering window change from one part of town to the next.",
      serviceNotes: {
        "/spring-turn-on": "Broomfield only allows watering between 6 p.m. and 10 a.m., so at turn-on we set the controller to finish inside that window.",
        "/sprinkler-repair": "Broomfield asks homeowners to fix leaks within 10 days of notice, and we keep that in mind when we schedule repairs here.",
        "/sprinkler-blowout": "Original Broomfield's systems have seen a lot of winters, and a compressed-air blowout each fall keeps them, and the newer Anthem, Broadlands and Baseline systems, ready for spring.",
        "/sprinkler-installation": "Broomfield's clay changes noticeably between neighborhoods, so we design zones for the soil on your lot.",
        "/smart-controllers": "A smart controller fits a full week of water into Broomfield's overnight window better than a mechanical timer.",
        "/water-efficiency": "With two watering days under the Drought Watch, efficient nozzles and drip get more out of each day in Broomfield.",
      },
      reviewAuthors: ["Reesa Rennecker", "Pate Katechis", "Jooseok Lee"],
    },
  },
]

export function getCityData(slug: string): CityData | undefined {
  return CITY_DATA.find((c) => c.slug === slug)
}

/** A city's questions with every answer as text, the prices read from `p` (the service rows, through `loadSiteFacts`). */
export const cityFaqs = (city: CityData, p: Prices): { question: string; answer: string }[] =>
  city.faqs.map((f) => ({ question: f.question, answer: typeof f.answer === "function" ? f.answer(p) : f.answer }))
