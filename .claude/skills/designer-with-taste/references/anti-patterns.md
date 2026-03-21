---
# Design Anti-Patterns & Taste Killers — Post-Design Checklist

A comprehensive reference of what NOT to do. Review against this list before shipping any design.
Use alongside `pillars.md` — the pillars say what to pursue; this says what to avoid.

---

## VISUAL ANTI-PATTERNS

Things that look "designed" but actually erode trust, readability, and professionalism.

- **Excessive gradients.** Multi-color or heavy gradients on backgrounds, buttons, and cards that
  scream "I just discovered the gradient tool." They add visual noise and date a design instantly.
  _Instead_: Use flat or subtly tinted surfaces. If a gradient is needed, keep it two close tones
  with a shallow angle.

- **Inconsistent spacing.** Different margins and padding on every element — 12px here, 17px there,
  23px somewhere else. It creates subliminal unease even when users can’t articulate it.
  _Instead_: Use a spacing scale with a 4px base. Every value should be a deliberate step on the
  scale (4, 8, 12, 16, 24, 32, 48, 64).

- **Too many fonts.** Three or more typefaces competing for attention. Each font carries personality;
  multiple personalities is visual schizophrenia.
  _Instead_: Maximum 2 families — one for headings, one for body. Differentiate with weight and
  size, not with more families.

- **Rainbow color usage.** Every element gets its own color. Red sidebar, blue header, green cards,
  purple buttons. It signals "no design system" louder than anything.
  _Instead_: One dominant neutral, one accent, one secondary. Semantic colors (error, success,
  warning, info) round out the palette. That’s it.

- **Centered-everything layouts.** All text center-aligned, all content stacked and centered. It
  destroys reading rhythm and makes content harder to scan.
  _Instead_: Left-align body text. Center only headings, CTAs, or hero content with deliberate
  intent. Reading flows left-to-right — respect that.

- **Uniform card grids.** A page of identically-sized cards in a perfect grid, all competing equally
  for attention. No hierarchy, no focal point, no story.
  _Instead_: Vary card sizes to signal importance. Feature one item prominently. Use asymmetric
  layouts to create visual interest and guide scanning.

- **Pure black on pure white.** `#000000` text on `#FFFFFF` backgrounds. The contrast is technically
  excellent but optically harsh — it causes eye strain on bright screens.
  _Instead_: Use off-black for text (`#1a1a1a` to `#2d2d2d`) and warm/cool whites for backgrounds
  (`#fafafa`, `#f8f9fa`). The difference is subtle but significant over long reading sessions.

- **Tiny click targets.** Buttons, links, or interactive elements smaller than 44x44px. Mobile
  users will miss them. Accessibility suffers. Frustration compounds.
  _Instead_: Minimum 44x44px touch target (WCAG 2.5.5). Desktop can use smaller visual elements
  but extend the clickable area with padding.

- **Decorative-only icons.** Icons placed next to labels purely for decoration that add no semantic
  value. They slow scanning rather than aid comprehension.
  _Instead_: Icons should clarify, differentiate, or replace text — not echo it. If removing the
  icon changes nothing about comprehension, remove it.
---

## LAYOUT ANTI-PATTERNS

Structural decisions that fight against how people actually use interfaces.

- **Modal overuse.** Modals for confirmations, settings, forms, lists, detail views, and everything
  in between. Each modal breaks context and demands full attention for potentially minor actions.
  _Instead_: Inline expansion, slide-over panels, or dedicated pages. Reserve modals for
  genuinely disruptive confirmations ("Delete this permanently?").

- **Infinite scroll without position indicator.** Content loads endlessly with no sense of progress,
  no way to return to a specific position, and footer content permanently unreachable.
  _Instead_: Paginate, or if using infinite scroll, show a position indicator (e.g., "Showing
  1-50 of ~2,400"), a "back to top" button, and move footer content elsewhere.

- **Content behind hamburger menus on desktop.** Hiding primary navigation behind a hamburger icon
  when there is ample horizontal space. It costs one extra click for every navigation action.
  _Instead_: Show primary navigation directly on desktop (top bar or sidebar). Reserve hamburger
  menus for mobile where space genuinely demands it.

- **Fixed headers eating viewport.** Headers taller than 60-80px that stay fixed on scroll, consuming
  precious vertical space — especially painful on laptops with short viewports.
  _Instead_: Keep fixed headers slim (48-64px). Consider hiding on scroll-down and showing on
  scroll-up. Or make the header static and provide a floating "back to top" instead.

- **Sidebar-itis.** Adding a sidebar for every category of content until the main content area is
  squeezed into a narrow column. Three-panel layouts where one panel would suffice.
  _Instead_: Question whether the sidebar earns its space. Can its content live in a top bar,
  collapsible panel, or contextual menu? Main content should get the lion’s share of width.

---

## FORM ANTI-PATTERNS

Forms are where users do work. Bad form design is bad product design.

- **Placeholder-as-label.** Using placeholder text as the only label for an input. It disappears on
  focus, forcing users to delete their input to remember what the field wants.
  _Instead_: Always use a visible label above the input. Placeholder text is supplementary
  ("e.g., john@example.com"), never primary.

- **Disabled submit without explanation.** A grayed-out submit button with no indication of what
  needs to change to enable it. Users stare at the form wondering what they missed.
  _Instead_: Either always enable the button and show validation errors on click, or display a
  clear message explaining what’s incomplete ("Fill in all required fields to continue").

- **Required asterisks without legend.** Red asterisks (*) scattered across a form with no legend
  explaining what they mean. First-time users guess. Experienced users assume. Neither is reliable.
  _Instead_: Add a legend ("* Required") near the top, or better yet, mark the optional fields
  instead — most fields in well-designed forms are required anyway.

- **Inline validation on every keystroke.** Showing error messages as the user types each character.
  The field screams "Invalid email!" after the user types "j". It’s aggressive and distracting.
  _Instead_: Validate on blur (when the user leaves the field). For long fields, validate after a
  debounce (500ms+ of inactivity). Success validation can be shown immediately.

- **Dropdowns for fewer than 5 options.** A `<select>` element for Yes/No, or for picking from 3
  items. The dropdown interaction is heavier than it needs to be — open, scan, select, close.
  _Instead_: Use radio buttons or segmented controls for 2-5 mutually exclusive options. They
  show all choices at once with a single click to select.
---

## INTERACTION ANTI-PATTERNS

Behaviors that break trust, interrupt flow, or fight user expectations.

- **Autoplay anything.** Video, audio, or animation that starts without user consent. It surprises,
  annoys, consumes bandwidth, and can be genuinely hostile in quiet environments.
  _Instead_: Present media in a paused state with a clear play button. Let the user decide when
  they’re ready to engage. The only exception is muted, subtle background animation.

- **Hover-only information.** Critical content or actions that only appear on mouse hover. Mobile
  users have no hover. Keyboard users miss it. Even mouse users may never discover it.
  _Instead_: Make all essential information and actions visible by default. Hover can enhance
  (show a preview, highlight) but should never be the only path to content.

- **No loading states.** Clicking a button and seeing nothing happen for 2 seconds while data loads.
  Users click again. And again. Triple-submitted forms, duplicate requests, broken trust.
  _Instead_: Show loading feedback within 100ms — spinner, skeleton, progress bar, or at minimum
  a disabled state on the button. Every async action needs a loading state.

- **Jarring page transitions.** Full white-flash page reloads, content that pops in without
  transition, layout shifts that jump the scroll position mid-read.
  _Instead_: Use smooth transitions between views. Maintain scroll position where appropriate.
  Skeleton screens during data fetching. Animate layout changes so the eye can track movement.

- **Scroll hijacking.** Overriding native scroll behavior to create "storytelling" experiences where
  each scroll tick advances a slide or triggers an animation sequence. It removes user control.
  _Instead_: Let the browser handle scrolling natively. Trigger animations based on scroll position
  (Intersection Observer) without hijacking the scroll event itself.

---

## DARK PATTERNS

Intentionally deceptive design. These are not taste failures — they are ethical failures. Never use them.

- **Confirmshaming.** Guilt-tripping users into opting in: "No thanks, I don’t want to save money."
  It’s manipulative and breeds resentment.
  _Instead_: Neutral, respectful opt-out language. "No thanks" or "Maybe later" — nothing more.

- **Forced continuity.** Free trial silently converts to paid subscription with no warning, no
  reminder email, and a cancellation flow buried seven clicks deep.
  _Instead_: Send a reminder before trial ends. Make cancellation as easy as signup. One click
  to start, one click to stop.

- **Roach motel.** Easy to get into, nearly impossible to get out of. Account creation takes 30
  seconds; account deletion requires a phone call, a 14-day wait, and a blood oath.
  _Instead_: Exit paths should be as clear as entry paths. Account deletion belongs in settings,
  not behind a support ticket.

- **Misdirection.** Drawing attention to one option while hiding the one users actually want.
  Giant "Accept all cookies" button next to a tiny, gray, low-contrast "Manage preferences" link.
  _Instead_: Present options with equal visual weight. Let users make genuine choices.

- **Hidden costs.** Prices that balloon at checkout with fees, taxes, and surcharges not shown
  upfront. Users feel deceived — because they were.
  _Instead_: Show total cost as early as possible. Itemize fees clearly. No surprises at the
  final step.

- **Friend spam.** Requesting contact list access under the guise of "Find your friends" and then
  emailing every contact without explicit, informed consent.
  _Instead_: Never send messages on behalf of a user without their clear, per-message approval.

- **Trick questions.** Double negatives, pre-checked boxes, and confusing phrasing designed to make
  users accidentally opt into things they don’t want.
  _Instead_: Straightforward language. Unchecked boxes by default. One concept per checkbox. If
  a 10-year-old can’t understand the question, rewrite it.
---

## TYPOGRAPHY ANTI-PATTERNS

Text is the interface. Typography mistakes undermine everything else.

- **All-caps body text.** Full paragraphs in uppercase. ALL-CAPS REDUCES READING SPEED BY 10-20%
  because word shapes become uniform rectangles.
  _Instead_: Reserve uppercase for short labels, badges, or overlines (1-3 words). Body text is
  always sentence or title case.

- **Justified text on web.** Full justification creates uneven spacing between words ("rivers of
  white") because the web lacks the fine typographic controls of print.
  _Instead_: Left-align body text. Ragged right edges are natural on screen and produce consistent
  word spacing.

- **Orphaned headings.** A heading sits at the bottom of a column or viewport with its content
  starting on the next page/scroll position. The heading is disconnected from what it introduces.
  _Instead_: Ensure headings have at least 2-3 lines of following content visible. Use
  `break-after: avoid` in CSS or add appropriate bottom-margin/padding.

- **Inconsistent heading hierarchy.** Jumping from H1 to H4, using H3 for emphasis when it’s not a
  real section, or styling H2 and H3 identically so the hierarchy is invisible.
  _Instead_: Sequential heading levels (H1 > H2 > H3). Each level should be visually distinct.
  Heading level = document structure, not a styling convenience.

---

## QUICK-SCAN CHECKLIST

Run through this before shipping. Each "No" is a green light. Each "Yes" needs fixing.

```
VISUAL
[ ] Are there more than 2 font families?
[ ] Are there gradients that don’t serve a clear purpose?
[ ] Is spacing inconsistent or using arbitrary values?
[ ] Are there more than 5 non-semantic colors in active use?
[ ] Is all body text center-aligned?
[ ] Are cards uniform with no visual hierarchy?
[ ] Is pure #000000 used on pure #FFFFFF?
[ ] Are any click targets smaller than 44x44px?
[ ] Are there icons that add no meaning if removed?

LAYOUT
[ ] Are modals used for anything other than destructive confirmations?
[ ] Is infinite scroll used without a position indicator?
[ ] Is primary navigation hidden behind a hamburger on desktop?
[ ] Is the fixed header taller than 64px?
[ ] Are there sidebars that could be collapsed or removed?

FORMS
[ ] Are any inputs using placeholder text as the only label?
[ ] Is the submit button ever disabled without an explanation?
[ ] Are required fields marked with * but no legend is present?
[ ] Does inline validation fire on every keystroke?
[ ] Are dropdowns used for fewer than 5 options?

INTERACTION
[ ] Does any media autoplay with sound?
[ ] Is any content or action accessible ONLY on hover?
[ ] Are there async actions without loading states?
[ ] Do page transitions cause white flashes or layout shifts?
[ ] Is native scroll behavior overridden?

DARK PATTERNS
[ ] Does any opt-out copy guilt-trip the user?
[ ] Is cancellation harder than signup?
[ ] Are options presented with unequal visual weight to manipulate choice?
[ ] Are costs hidden until the final step?
[ ] Are checkboxes pre-checked or phrased with double negatives?

TYPOGRAPHY
[ ] Is body text set in all-caps?
[ ] Is body text fully justified?
[ ] Are any headings orphaned at the bottom of a viewport?
[ ] Do heading levels skip (H1 → H4) or lack visual distinction?
```
