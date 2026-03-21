---
# Mobile Interface Design -- Full Reference

Detailed implementation guidance for mobile-first design. Companion to the 12 Pillars.

---

## TOUCH TARGETS

**Sources**: Apple Human Interface Guidelines, Material Design 3, WCAG 2.2 SC 2.5.8,
Fitts's Law, Steven Hoober (Touch Research)

Undersized targets are the #1 cause of mobile usability failures.

- **Apple HIG minimum: 44x44pt.** This is the absolute floor. Interactive elements smaller
  than this cause misregistration, especially for users with motor impairments or large fingers.
- **Material Design minimum: 48x48dp.** Google's recommendation accounts for wider device
  diversity across the Android ecosystem. The visual element can be smaller if the touch area
  is padded to 48dp.
- **WCAG 2.2 Target Size (Level AAA): 44x44 CSS px.** Level AA requires 24x24 CSS px minimum,
  but aim higher. Accessibility is not a compliance checkbox.
- **Spacing between targets: 8px minimum.** Adjacent targets without spacing create phantom
  misclicks. Prefer 12-16px between interactive elements.

### Implementation
```css
.touch-target {
  min-width: 44px;
  min-height: 44px;
  padding: 12px;
}

.touch-target-md {
  min-width: 48px;
  min-height: 48px;
}

.icon-button {
  position: relative;
  width: 24px;
  height: 24px;
}
.icon-button::after {
  content: '';
  position: absolute;
  inset: -12px;
}
```

### Quick Reference
```
Target Type          Minimum Size     Recommended
------------------   --------------   --------------
Primary button       48x48dp          56x48dp
Icon button          44x44pt          48x48dp
List row             44pt height      56dp height
Tab bar item         44x44pt          full width / n
Form input           44pt height      48-56dp height
Checkbox/Radio       44x44pt          48x48dp (incl. label)
Close/dismiss        44x44pt          48x48dp
```

---

## THUMB ZONES & REACHABILITY

**Sources**: Steven Hoober (How Do Users Really Hold Mobile Devices?), Scott Hurff
(Designing Products People Love), Luke Wroblewski (Mobile First), Samsung One UI

75% of mobile interactions are thumb-driven. Design for the thumb, not the index finger.

- **Bottom-anchor primary actions.** The natural thumb arc reaches the bottom 40% of the screen
  effortlessly. Place the most important actions there.
- **Top of screen = read zone, not touch zone.** Titles, status information, and passive content
  belong at the top. Actions requiring taps belong at the bottom.
- **The "stretch zone" is hostile.** Top corners (especially top-left on right-handed phones)
  require grip shifts. Never put frequent actions there.
- **Large phones changed everything.** 6"+ screens mean the top 30% is effectively unreachable
  without repositioning. Samsung's One UI moved headers to the lower half for this reason.

### Thumb Zone Map
```
+---------------------+
|   HARD TO REACH     |  Top 20%
|   (stretch zone)    |
+---------------------+
|                     |
|   MODERATE          |  Middle 40%
|   (requires reach)  |
|                     |
+---------------------+
|   EASY / NATURAL    |  Bottom 40%
|   (thumb arc)       |
+---------------------+
```

### Rules
```
- Primary CTA: bottom of screen, full-width or centered
- Secondary actions: bottom bar or bottom sheet
- Navigation: bottom tab bar (iOS) or bottom nav (Material)
- Destructive actions: require confirmation, never in easy-reach zone
```

---

## GESTURE PATTERNS

**Sources**: Apple HIG (Gestures), Material Design (Understanding Gestures), Luke
Wroblewski, Nielsen Norman Group (Mobile Gestures)

Gestures are powerful but invisible. Every gesture needs a visible fallback.

- **Tap is the only universally discovered gesture.** Swipe, pinch, long-press, and drag
  require teaching or visible affordance.
- **Swipe is expected on lists and cards.** But always provide a visible alternative (edit
  button, three-dot menu). Never make swipe the only path.
- **Pinch-to-zoom is expected on images and maps.** Resist overriding default zoom behavior.
- **Long-press for secondary actions.** Use sparingly -- users who don't know about it will
  never find it. Always duplicate functionality in a visible menu.
- **Avoid custom gestures.** Three-finger swipe, two-finger rotate, edge swipe -- these
  conflict with OS gestures and confuse users.

### Gesture Discoverability
```
Gesture          Discoverability Strategy
--------------   -----------------------------------------------
Swipe            Show peek of action on first visit (iOS Mail pattern)
                 Use handle/grabber affordance on draggable elements
Long-press       Show tooltip: "Hold for more options"
Pinch            Show zoom controls as fallback (+/- buttons)
Pull-to-refresh  Show subtle arrow indicator at top of scrollable content
Drag-to-reorder  Show drag handle (grip dots) on reorderable items
```

---

## RESPONSIVE BREAKPOINTS

**Sources**: Google Analytics device data (2024), Apple device catalog, Tailwind CSS,
Bootstrap 5, Material Design adaptive layouts

Design for real devices, not abstract widths.

- **360px -- small Android.** The true minimum. Samsung Galaxy A series, budget phones worldwide.
- **390px -- iPhone 15/16 standard.** Most common single viewport in many Western markets.
- **428px -- iPhone 15/16 Plus/Pro Max.** Large phone. Content can breathe here.
- **768px -- iPad Mini / small tablets.** Phone-to-tablet inflection point.
- **1024px -- iPad / landscape tablet.** Sidebar navigation becomes viable.
- **1440px -- standard desktop.** Primary desktop design target.

### Breakpoint System
```css
@media (min-width: 360px)  { /* Small phone -- single column, compact */ }
@media (min-width: 390px)  { /* Standard phone -- single column, comfortable */ }
@media (min-width: 428px)  { /* Large phone -- optional: wider cards/grids */ }
@media (min-width: 768px)  { /* Tablet portrait -- two columns, sidebar viable */ }
@media (min-width: 1024px) { /* Tablet landscape -- full sidebar, split views */ }
@media (min-width: 1440px) { /* Desktop -- max content width, 3+ cols */ }
```

### Tailwind Configuration
```ts
export default {
  theme: {
    screens: {
      'xs':  '360px',   // small phone
      'sm':  '390px',   // standard phone
      'md':  '768px',   // tablet portrait
      'lg':  '1024px',  // tablet landscape / small desktop
      'xl':  '1440px',  // desktop
      '2xl': '1920px',  // large desktop
    },
  },
}
```

### What Changes at Each Breakpoint
```
Breakpoint   Layout              Navigation         Typography
----------   ------------------  -----------------  --------------
< 768px      Single column       Bottom tab bar     16px body
768px        2-column optional   Bottom or sidebar  16px body
1024px       Sidebar + content   Sidebar nav        16px body
1440px       Sidebar + content   Sidebar nav        18px body (optional)
             + 3-col grids
```

---

## NATIVE VS WEB PATTERNS

**Sources**: Apple HIG, Material Design, Nielsen Norman Group (Mobile Web vs Apps),
Baymard Institute

Users have learned platform-specific patterns. Violating them creates friction.

- **Respect the platform you're on.** iOS users expect bottom tab bars, swipe-back navigation,
  and large titles. Android users expect top app bars, back button, and FAB.
- **Web apps live in browser constraints.** No access to haptics, limited gesture support,
  address bar steals vertical space.
- **Hybrid is fine if you pick a lane.** Pick a neutral design system and be consistent.
- **Don't mimic native chrome in a web app.** Fake status bars and fake tab bars that don't
  behave like real ones are worse than no attempt at all.

### Platform Comparison
```
Pattern              iOS                      Android / Material
------------------   -----------------------  -------------------------
Navigation           Bottom tab bar           Bottom nav or nav drawer
Back                 Swipe from left edge     System back button/gesture
Primary action       Top-right bar button     FAB (bottom-right)
Titles               Large title, collapses   Top app bar, centered/left
Modals               Full-screen sheet        Bottom sheet or dialog
Search               Pull-down or bar         Top app bar with search icon
Destructive action   Swipe + red button       Long-press + contextual bar
Selections           Checkmark in circle      Checkbox
```

---

## BOTTOM NAVIGATION & TAB BARS

**Sources**: Apple HIG (Tab Bars), Material Design 3 (Navigation Bar), Nielsen Norman
Group (Bottom Navigation)

- **3-5 items maximum.** Fewer than 3 doesn't warrant a bar. More than 5 creates undersized
  targets and cognitive overload.
- **Icons + labels always.** Icon-only navigation fails usability tests consistently. Labels
  disambiguate (NNg research). The label is not optional.
- **Active state must be unmistakable.** Color fill, weight change, and label together. Don't
  rely on color alone (accessibility).
- **Tab bar is persistent.** It stays visible during navigation within a tab. Only full-screen
  experiences (video playback, immersive maps) may hide it.

---

## PULL-TO-REFRESH & SWIPE ACTIONS

**Sources**: Loren Brichter (original inventor, Tweetie), Apple HIG, Material Design,
Nielsen Norman Group

- **Pull-to-refresh is expected on any list of dynamic content.** Users will attempt it.
  If it does nothing, the interface feels broken.
- **Show clear state transitions.** Pulling > threshold > refreshing > done. Each state
  needs visual distinction (spinner, checkmark, snap-back).
- **Swipe actions on list items: max 2 per side.** Left side = positive action (archive, pin).
  Right side = destructive (delete).
- **Swipe actions need velocity thresholds.** A slow drag reveals; a fast swipe triggers.

---

## SAFE AREAS

**Sources**: Apple HIG (Layout), CSS env() specification, Android window insets,
WebKit safe area documentation

Modern phones have notches, dynamic islands, rounded corners, and home indicators.
Ignoring safe areas clips content and breaks touch targets.

- **Use env() safe area insets in CSS.** The only reliable way to avoid hardware obstructions.
- **Bottom safe area is critical for fixed elements.** The home indicator on iPhone overlaps
  the bottom 34pt. Any fixed bottom bar must account for this.
- **Status bar area is not yours.** Content can scroll behind it, but interactive elements
  must not live there.
- **Rounded corners clip content.** Maintain interior padding on devices with 20-40px radii.

### Implementation
```css
.app-shell {
  padding-top: env(safe-area-inset-top, 0px);
  padding-bottom: env(safe-area-inset-bottom, 0px);
  padding-left: env(safe-area-inset-left, 0px);
  padding-right: env(safe-area-inset-right, 0px);
}

.bottom-bar {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  padding-bottom: calc(16px + env(safe-area-inset-bottom, 0px));
}

.pb-safe { padding-bottom: env(safe-area-inset-bottom, 0px); }
.pt-safe { padding-top: env(safe-area-inset-top, 0px); }
```

### Safe Area Values (Common Devices)
```
Device                   Top      Bottom    Left/Right
---------------------    -------  --------  ----------
iPhone SE (3rd gen)      20pt     0pt       0pt
iPhone 15                59pt     34pt      0pt
iPhone 15 Pro Max        59pt     34pt      0pt
iPhone 15 (landscape)    0pt      21pt      59pt
iPad Pro                 24pt     20pt      0pt
Android (typical)        24dp     0dp       0dp
Android (gesture nav)    24dp     16dp      0dp
```

---

## HAPTIC FEEDBACK

**Sources**: Apple HIG (Playing Haptics), Material Design (Haptic Feedback), Android
Vibration API, Web Vibration API

Haptics add a physical dimension to digital interactions. Used well, they confirm actions
without visual attention. Used poorly, they annoy.

- **Use haptics for confirmation, not decoration.** Toggle switches, successful submission,
  destructive action confirmation. Not every tap.
- **Match intensity to significance.** Light tap for selection, medium for confirmation,
  heavy for warnings or errors.
- **Web Vibration API is limited.** Only pattern/duration control, no intensity. Use sparingly.

### Implementation
```ts
const haptics = {
  light()   { if ('vibrate' in navigator) navigator.vibrate(10); },
  medium()  { if ('vibrate' in navigator) navigator.vibrate(25); },
  heavy()   { if ('vibrate' in navigator) navigator.vibrate([30, 50, 30]); },
  success() { if ('vibrate' in navigator) navigator.vibrate([15, 80, 15]); },
  error()   { if ('vibrate' in navigator) navigator.vibrate([20, 40, 20, 40, 20]); },
};
```

### When to Use Haptics
```
Action                  Haptic Type    Rationale
----------------------  -------------  ------------------------------
Toggle switch           Light          Confirms state change
Pull-to-refresh snap    Light          Confirms threshold reached
Swipe action trigger    Medium         Confirms destructive/archival
Form submission OK      Success        Confirms completion
Validation error        Error          Draws attention without modal
Long-press recognized   Light          Confirms gesture detected
Delete confirmation     Heavy          Warns of irreversibility

NEVER: on scroll, on every tap, on page load, continuously
```

---

## MOBILE TYPOGRAPHY SCALING

**Sources**: Material Design Type System, Apple Dynamic Type, WCAG 1.4.4, Iain Lamb
(Typographic Scale), Fluid Type (Utopia)

- **16px is the mobile body minimum.** Anything smaller causes squinting and abandonment.
  Browser default is 16px for a reason.
- **Support Dynamic Type / text scaling.** Users who set large text in OS settings must not
  get a broken layout. Use relative units (rem) and test at 200% scale.
- **Tighter scale on mobile.** Desktop might use 1.25-1.333 scale. Mobile benefits from
  1.125-1.2 (Major Second to Minor Third) to avoid oversized headings.
- **Line length: 35-50 characters on phone.** Shorter than desktop's 60-80ch. The narrow
  viewport naturally constrains this, but watch landscape mode.

### Type Scale
```
Role           Size (rem)   Size (px)   Weight    Line-height
-----------    ----------   ---------   -------   -----------
Display        2.0          32          700       1.2
Heading 1      1.5          24          700       1.3
Heading 2      1.25         20          600       1.3
Heading 3      1.125        18          600       1.4
Body           1.0          16          400       1.5
Body small     0.875        14          400       1.5
Caption        0.75         12          400       1.4
Overline       0.6875       11          600       1.5  (uppercase, tracked)
```

### Implementation
```css
:root {
  --text-body: clamp(1rem, 0.95rem + 0.25vw, 1.125rem);
  --text-h1: clamp(1.5rem, 1.25rem + 1.25vw, 2.5rem);
  --text-h2: clamp(1.25rem, 1.1rem + 0.75vw, 2rem);
  --text-h3: clamp(1.125rem, 1rem + 0.5vw, 1.5rem);
  --text-small: clamp(0.875rem, 0.85rem + 0.125vw, 1rem);
}

html {
  font-size: 100%;
  -webkit-text-size-adjust: 100%;
  text-size-adjust: 100%;
}
```

---

## ONE-HANDED USE OPTIMIZATION

**Sources**: Steven Hoober (Design for Fingers, Touch, and People), Samsung One UI
Design Philosophy, Apple Large Screen Guidelines

- **Anchor interactions to the bottom half.** The top half is for reading; the bottom half
  is for doing. This maps to natural thumb reach.
- **Bottom sheets over modals.** A modal centered on screen puts the dismiss button and
  primary action in the stretch zone. A bottom sheet keeps everything reachable.
- **Floating action buttons work.** The FAB pattern (bottom-right) lands in the natural
  thumb rest position for right-handed users. Consider left-handed accessibility.
- **Avoid horizontal reach.** Full-width buttons are easier than side-positioned ones.
  Center-aligned actions beat left or right-aligned on mobile.

---

## INPUT DESIGN ON MOBILE

**Sources**: Luke Wroblewski (Mobile Input), Baymard Institute (Mobile Form Usability),
Nielsen Norman Group (Mobile Input), Apple HIG (Text Fields)

Mobile input is slow, error-prone, and frustrating. Minimize it ruthlessly.

- **Avoid dropdowns on mobile.** Native select spawns a full-screen picker on iOS that hides
  context. Use segmented controls, radio buttons, or chips for < 7 options.
- **Use the right keyboard.** inputmode="email" for email, inputmode="tel" for phone,
  inputmode="numeric" for numbers. This single attribute eliminates 30% of input errors.
- **Large tap targets for inputs.** 48-56dp height. Label above, never inside (placeholder
  disappears on focus, destroying context).
- **Autocomplete and autofill.** Set autocomplete attributes on every form field. The
  browser fills more than you think.
- **Steppers over text input for small numbers.** Quantity, rating, number of rooms -- use
  a stepper (+/-) instead of a text field.

### Input Type Reference
```
Data Type          inputmode      type          autocomplete
----------------   ------------   -----------   ------------------
Email              email          email         email
Phone              tel            tel           tel
Credit card        numeric        text          cc-number
ZIP/postal code    numeric        text          postal-code
Quantity           numeric        number        off
Currency           decimal        text          off
Search             search         search        off
Password           text           password      current-password
New password       text           password      new-password
One-time code      numeric        text          one-time-code
Street address     text           text          street-address
```

### Rules
```
- Minimize typing: use selection, toggles, steppers where possible
- Never require formatting (dashes in phone, spaces in card number)
- Show format hints BEFORE the field, not as error after
- Auto-advance between fields where unambiguous (OTP codes)
- Dismiss keyboard: tap outside, explicit "Done" button, or scroll
- Never auto-focus a field that would obscure important content
```

---

## PERFORMANCE PERCEPTION ON MOBILE

**Sources**: Google Web Vitals, Nielsen (Response Time Limits), Ilya Grigorik (High
Performance Browser Networking), Apple HIG (Launch Experience)

Mobile networks are unreliable. CPU is constrained. Battery is finite. Perceived speed
matters more than actual speed.

- **< 100ms feels instant.** Touch feedback, state toggles, and micro-interactions must
  respond within this window.
- **< 1 second feels seamless.** Page transitions, data fetches with cache, and navigation
  should complete here.
- **> 3 seconds = abandonment.** 53% of mobile users abandon after 3s (Google). Show
  progress if you cannot deliver speed.
- **Skeleton screens > spinners.** Skeletons communicate structure and reduce perceived
  wait time by up to 30% (Bill Chung, 2020). Spinners communicate only "wait."

### Performance Budget
```
Metric               Target        Measured With
-------------------  ------------  ------------------
First Contentful     < 1.8s        Lighthouse, CrUX
Largest Contentful   < 2.5s        Lighthouse, CrUX
Interaction to Next  < 200ms       Lighthouse, CrUX
Cumulative Layout    < 0.1         Lighthouse, CrUX
Time to Interactive  < 3.5s        Lighthouse
Total Bundle (JS)    < 200KB gz    Webpack analyzer
Image (hero)         < 100KB       Squoosh, AVIF/WebP
```

### Perception Techniques
```
Technique                When to Use
-----------------------  ------------------------------------
Skeleton screens         Any content loading (lists, cards, pages)
Optimistic updates       Toggles, likes, saves, minor mutations
Prefetch on hover/focus  Links likely to be tapped next
Stale-while-revalidate   Show cached data, refresh in background
Progressive images       Blur-up placeholder -> full resolution
Lazy load below fold     Images and components not in viewport
Chunked rendering        Long lists (virtualize with react-window)
```
