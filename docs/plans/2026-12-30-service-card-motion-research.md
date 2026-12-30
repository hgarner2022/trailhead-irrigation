# Motion on the service cards (Dec 30 2026)

Hannah asked for the booking form's animations on the homepage and city page service cards, saw three designs in Storybook and chose A ("draw in") without the corner arrow.

## Outside guidance (design-system and developer sources; no NN/g article turned up)
- Offer a reduced-motion version: https://camoa.github.io/dev-guides/css/css-craft/micro-interactions
- Phones have no hover, so the drawing plays when the card scrolls into view.
- One guideline says not to animate cards in on entry: https://designsystem.neuwo.ai/design-system/animations/. Only the drawing moves.

## What was built
`ServiceLinkCard` (both grids) with `ServiceCardArt` over the booking form's `ServiceIcon` (moved to `components/ui`, since sections may not import blocks) and its motion tokens. Each drawing plays once on view and again on mouse hover or keyboard focus. Nothing loops. Installation has a new drawing, not used by the booking form.
