---
# Dashboard & Data Visualization Design -- Full Reference

Detailed implementation guidance for dashboards, charts, tables, and data-dense interfaces.
Companion to the 12 Pillars.

---

## INFORMATION DENSITY & COGNITIVE LOAD

**Sources**: Edward Tufte (The Visual Display of Quantitative Information), George Miller
(The Magical Number Seven), Steve Krug (Don't Make Me Think), Nielsen Norman Group
(Information Dashboard Design)

A dashboard's job is to compress information without losing meaning. Density is good.
Clutter is not. They are different things.

- **Maximize data-ink ratio.** Every pixel should either convey data or help the user understand
  data. Decorative borders, 3D effects, gradient fills, and grid lines that don't aid reading
  are chartjunk (Tufte).
- **7 plus or minus 2 chunks.** Working memory holds 5-9 items (Miller). A dashboard with 15
  unrelated KPIs exceeds cognitive capacity. Group related metrics into 4-6 logical clusters.
- **Glanceable first, explorable second.** The dashboard should answer "is everything OK?" in
  under 5 seconds. Detailed exploration happens on click/hover.
- **Reduce decisions, not information.** Users can absorb high density if the organization is
  clear. Bloomberg Terminal is dense but learnable because spatial mapping is consistent.

### Rules
```
- 5-7 KPI cards maximum at the top level
- Group related metrics visually (proximity + shared heading)
- Use consistent spatial positions -- users build muscle memory
- If a metric doesn't drive a decision, remove it
- Provide context for every number (comparison, trend, threshold)
- Default to the most useful time range, not "all time"
```

---

## CHART SELECTION GUIDE

**Sources**: Edward Tufte, Stephen Few (Show Me the Numbers), Google Charts documentation,
D3.js gallery, Storytelling with Data (Cole Nussbaumer Knaflic)

Choosing the wrong chart type is the most common data visualization mistake. This decision
table eliminates guesswork.

### Decision Table

| Question You're Answering | Data Shape | Chart Type | Example |
|---|---|---|---|
| How much? (single value) | 1 number | KPI card | Revenue: $2.4M |
| How does it compare? (categories) | Categorical, 2-12 items | Bar chart (horizontal) | Revenue by territory |
| How does it rank? (ordered) | Categorical, ranked | Bar chart (sorted desc) | Top 10 properties by value |
| How has it changed? (over time) | Time series, 1-3 lines | Line chart | Monthly searches over 12mo |
| What's the composition? (parts) | Proportions, 2-5 segments | Donut chart | Lead sources (web, referral, ads) |
| What's the distribution? | Continuous range | Histogram or box plot | Property price distribution |
| Is there a relationship? | Two variables | Scatter plot | Lot size vs assessed value |
| Where is it? (spatial) | Geo-coded | Choropleth or bubble map | Properties per ZIP code |
| What's the intensity? | Matrix of values | Heatmap | Activity by day-of-week x hour |
| How does it flow? | Source to destination | Sankey or alluvial | Lead stage progression |
| What's the cumulative trend? | Time series, stacked | Stacked area chart | Revenue by source over time |

### Anti-Patterns
```
NEVER use:
- Pie chart with > 5 slices (use bar chart instead)
- 3D charts of any kind (distort perception)
- Dual Y-axis (confuses scale relationships -- use two charts)
- Donut with center metric unrelated to the segments
- Area chart for comparing non-stacked series (occlusion)
- Radar/spider charts (angles distort comparison)

PREFER:
- Horizontal bar > vertical bar (labels are readable)
- Line > area for comparison (less occlusion)
- Small multiples > one overloaded chart
- Tables > charts when exact values matter
```

---

## DATA-INK RATIO (TUFTE PRINCIPLES)

**Sources**: Edward Tufte (The Visual Display of Quantitative Information, 1983),
Envisioning Information, Beautiful Evidence

Data-ink ratio = (ink used to display data) / (total ink used in the graphic). Maximize it.

- **Erase non-data ink.** Remove grid lines, borders, backgrounds, legends that repeat axis
  labels, and any element that can be removed without losing information.
- **Erase redundant data ink.** If a bar chart has value labels, the Y-axis ticks are redundant.
  Choose one.
- **Revise and edit.** Every chart should go through at least one round of "what can I remove?"
  before shipping.
- **Direct labeling > legends.** Label data series directly on the chart. Legends force the eye
  to bounce back and forth.

### Implementation
```css
.chart-container {
  border: none;
  background: transparent;
  box-shadow: none;
}

.chart-container :is(.tick line, .domain) {
  stroke: none;
}

.chart-container .grid-line {
  stroke: hsl(0 0% 90%);
  stroke-dasharray: 2 4;
}

.chart-container .axis-label {
  fill: hsl(0 0% 45%);
  font-size: 12px;
}
```

---

## KPI CARD DESIGN

**Sources**: Stephen Few (Information Dashboard Design), Material Design (Data
Visualization), Stripe Dashboard, Linear App

KPI cards are the heartbeat of a dashboard. A well-designed card communicates value,
direction, and urgency in a single glance.

- **Number is king.** The metric value should be the visually dominant element -- largest
  font size, highest contrast, most prominent position.
- **Trend is queen.** A number without context is meaningless. Show direction (up/down),
  magnitude (percentage change), and period (vs last week/month/year).
- **Sparklines add context without complexity.** A tiny inline chart shows pattern and
  trajectory in minimal space (Tufte's invention).
- **Threshold coloring communicates status.** Green/amber/red or on-track/at-risk/behind
  provides instant assessment without reading.

### Anatomy of a KPI Card
```
+------------------------------+
|  Total Properties            |  <- Label: subtle, small (text-sm, text-muted)
|                              |
|  2,847                       |  <- Value: dominant (text-3xl, font-bold)
|                              |
|  ^ 12.3% vs last month      |  <- Trend: colored directional (text-sm)
+------------------------------+
```

### Implementation
```tsx
function KpiCard({ label, value, change, changeLabel, sparklineData, status }) {
  const isPositive = change >= 0;
  const statusColors = {
    good: 'text-green-600',
    warning: 'text-amber-600',
    critical: 'text-red-600',
    neutral: 'text-gray-500',
  };

  return (
    <div className="rounded-xl border bg-white p-5 space-y-2">
      <p className="text-sm text-muted-foreground font-medium">{label}</p>
      <p className="text-3xl font-bold tracking-tight tabular-nums">{value}</p>
      <div className={cn("flex items-center gap-1.5 text-sm", statusColors[status])}>
        {isPositive ? (
          <TrendingUp className="w-4 h-4" />
        ) : (
          <TrendingDown className="w-4 h-4" />
        )}
        <span className="font-medium tabular-nums">
          {isPositive ? '+' : ''}{change}%
        </span>
        <span className="text-muted-foreground">{changeLabel}</span>
      </div>
      {sparklineData && (
        <Sparkline data={sparklineData} width={200} height={32}
          className="text-primary/40" />
      )}
    </div>
  );
}
```

### Rules
```
- tabular-nums on all metric values (prevents layout shift)
- Format numbers: 1,234 (< 10K), 12.3K (10K-999K), 1.2M (1M+)
- Always show comparison period ("vs last month", not just "+12%")
- Green = positive outcome, not just "up" (cost going up = red)
- Sparkline: min 30 data points, no axes, no labels
- Card height: consistent across all cards in a row
```

---

## TABLE DESIGN

**Sources**: Baymard Institute (E-commerce Table UX), Nielsen Norman Group (Data Tables),
Refactoring UI (Wozniak & Schoger), GOV.UK Design System

Tables are the workhorse of data-dense interfaces. Get them right, and users can scan
hundreds of rows efficiently.

- **Zebra striping: yes, but subtle.** Alternating row backgrounds aid horizontal tracking.
  Use 2-4% opacity difference, not bold color bands.
- **Sticky headers are mandatory for scrolling tables.** If the user scrolls past the header,
  every column becomes ambiguous.
- **Right-align numbers, left-align text.** Numbers align on the decimal point for comparison.
  Text reads left-to-right.
- **Truncate with care.** Truncated text must have a hover/focus tooltip showing the full value.
  Never truncate numbers or status indicators.
- **Sortable columns need visible affordance.** Show sort direction (arrow icon) on the active
  column and a subtle hover indicator on sortable headers.

### Column Width Guidelines
```
Content Type         Min Width    Alignment    Truncate?
------------------   ---------    ----------   ---------
ID / code            80px         left         no
Name / title         150px        left         yes (tooltip)
Email                180px        left         yes (tooltip)
Date                 100px        left         no
Currency             100px        right        no
Percentage           80px         right        no
Status badge         100px        center       no
Actions              auto         right        no
Address              200px        left         yes (tooltip)
```

---

## COLOR FOR DATA

**Sources**: Cynthia Brewer (ColorBrewer 2.0), Tufte, Material Design Data Visualization,
D3.js color schemes, Tableau color research

Color in data visualization serves communication, not decoration. The wrong palette
obscures patterns; the right one reveals them.

### Palette Types

**Sequential** -- ordered low-to-high, single hue darkening:
```
Use for: magnitude, density, temperature, progression
Example: population density, revenue heatmap

Light to Dark (Green, matches Maptelli brand):
#E8F5E9  #A5D6A7  #66BB6A  #388E3C  #1B5E20

Light to Dark (Blue, neutral alternative):
#E3F2FD  #90CAF9  #42A5F5  #1E88E5  #0D47A1
```

**Diverging** -- two hues meeting at a neutral midpoint:
```
Use for: above/below average, positive/negative, gain/loss
Center = neutral gray or white; extremes = saturated opposing hues

Orange <-> Blue (colorblind safe):
#E65100  #FB8C00  #F5F5F5  #42A5F5  #0D47A1
```

**Categorical** -- distinct hues for unrelated groups:
```
Use for: categories, segments, sources, types
Max 8 colors -- beyond that, use patterns or direct labeling

Maptelli categorical palette:
#388E3C  green   (primary)
#1E88E5  blue
#F4511E  orange
#8E24AA  purple
#FDD835  yellow
#00897B  teal
#D81B60  pink
#6D4C41  brown
```

### Colorblind Safety
```
8% of men and 0.5% of women have color vision deficiency.

Rules:
- Never encode meaning with red/green distinction alone
- Add shape, pattern, or label as redundant channel
- Test with Coblis or Chrome DevTools color blindness simulator
- Safe pairs: blue/orange, blue/red, purple/green

Avoid relying solely on:
- Red vs green (protanopia, deuteranopia)
- Blue vs purple (tritanopia)
- Adjacent hues with similar lightness
```

---

## DASHBOARD LAYOUT PATTERNS

**Sources**: Nielsen Norman Group (F-Shaped Reading Pattern), Gutenberg Diagram,
Steve Krug, Material Design responsive layouts

How information is arranged spatially determines what gets seen first and what gets
ignored entirely.

- **F-pattern for data-heavy dashboards.** Users scan the top row fully, then scan down the
  left edge. Place KPIs at top, navigation at left, detail below.
- **Z-pattern for simple dashboards.** Top-left (logo/nav) > top-right (KPI/actions) >
  bottom-left (secondary data) > bottom-right (CTA). Works for < 6 elements.
- **Inverted pyramid for narrative dashboards.** Summary at top (widest), supporting detail
  in middle, raw data at bottom (narrowest audience).

### F-Pattern Layout (Most Common)
```
+------------------------------------------------------+
|  KPI  |  KPI  |  KPI  |  KPI  |  KPI                | <- Row 1: scanned fully
+-------+-------+-------+-------+----------------------+
|                                                      |
|  Primary Chart (full width or 2/3)    |  Side Panel  | <- Row 2: scanned left
|                                       |  (filters,   |
|                                       |   alerts)    |
+---------------------------------------+--------------+
|                                                      |
|  Table or Detail View (full width)                   | <- Row 3: on-demand
|                                                      |
+------------------------------------------------------+
```

### Grid System
```css
.dashboard-grid {
  display: grid;
  grid-template-columns: repeat(12, 1fr);
  gap: 24px;
  padding: 24px;
  max-width: 1440px;
  margin: 0 auto;
}

.kpi-row {
  grid-column: 1 / -1;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 16px;
}

.chart-primary { grid-column: span 8; }
.chart-secondary { grid-column: span 4; }
.table-section { grid-column: 1 / -1; }

@media (max-width: 1024px) {
  .chart-primary, .chart-secondary { grid-column: 1 / -1; }
}
```

---

## REAL-TIME DATA UPDATES

**Sources**: Nielsen Norman Group (Indicators of System Status), Material Design,
Stripe Dashboard patterns, Datadog design system

Dashboards showing live data must communicate freshness without creating anxiety.

- **Show last-updated timestamp.** "Updated 30 seconds ago" is more useful than a spinning
  indicator. Users need to judge data freshness for decisions.
- **Stale data warnings.** If data is older than expected (API failure, sync delay), show an
  explicit warning. Never silently show stale data as if it were current.
- **Avoid jarring value changes.** Animate number transitions (count up/down) rather than
  instant replacement. Instant swaps cause "did that just change?" anxiety.
- **Polling indicators should be subtle.** A small pulsing dot or thin progress bar at the
  top -- not a spinner that blocks the entire view.

---

## EMPTY STATES & ZERO-DATA STATES

**Sources**: Material Design (Empty States), Nielsen Norman Group, Basecamp (Getting
Real), Luke Wroblewski

An empty dashboard is a critical moment -- the user's first impression or a signal that
something is wrong. Never leave it blank.

- **Distinguish zero-data from no-access from error.** "No data yet" (new user), "No results
  match your filters" (wrong query), and "Failed to load" (error) require different messaging
  and different CTAs.
- **Guide toward the first action.** A new user seeing an empty dashboard should immediately
  understand what to do to populate it.
- **Empty states are onboarding.** Use them to teach the purpose of the feature, not just to
  say "nothing here."
- **Never show broken layouts.** A chart with zero data should not render axes and gridlines
  around nothing. Replace the entire chart with an empty state.

### Empty State Hierarchy
```
State                Message Pattern                          CTA
-----------------    -------------------------------------    ------------------
First-time empty     "Add your first [thing] to see [value]"  Create / Import
Filtered empty       "No results match your filters"          Clear filters
Search empty         "No results for '[query]'"               Suggestions
Error state          "Unable to load -- [reason]"             Retry
Permission denied    "You need access to view this"           Request access
Maintenance          "This data is being updated"             Expected time
```

---

## NUMBER FORMATTING

**Sources**: ICU (International Components for Unicode), CLDR locale data, GOV.UK
Content Design Guide, Intl.NumberFormat specification

How numbers are displayed determines whether they're understood at a glance or require
mental parsing.

- **Use locale-aware formatting.** 1,234.56 (en-US) vs 1.234,56 (de-DE). The Intl API
  handles this. Never manually insert commas.
- **Abbreviate large numbers.** Dashboards are for glancing. Show "2.4M" not "2,384,291"
  at the summary level. Full precision on hover or detail view.
- **Align on decimal for comparison.** In tables, numbers stack vertically. Use tabular-nums
  and right-align for instant visual comparison.
- **Consistent decimal places.** If one metric shows "12.3%", don't show another as "8%".
  Match precision within a visual group.

### Abbreviation Thresholds
```
Value Range            Display        Example
--------------------   ------------   ----------
0 - 999                exact          847
1,000 - 9,999          comma          4,231
10,000 - 999,999       K (1 decimal)  42.3K
1,000,000 - 999M       M (1 decimal)  2.4M
1,000,000,000+         B (1 decimal)  1.2B
```

### Implementation
```ts
function formatMetric(value, options) {
  const {
    style = 'number',
    compact = false,
    currency = 'USD',
    decimals,
    locale = 'en-US',
  } = options ?? {};

  const formatOptions = {
    notation: compact ? 'compact' : 'standard',
    maximumFractionDigits: decimals ?? (compact ? 1 : 0),
  };

  if (style === 'currency') {
    formatOptions.style = 'currency';
    formatOptions.currency = currency;
  } else if (style === 'percent') {
    formatOptions.style = 'percent';
    formatOptions.maximumFractionDigits = decimals ?? 1;
  }

  return new Intl.NumberFormat(locale, formatOptions).format(value);
}
```

### CSS for Numeric Display
```css
.metric-value {
  font-variant-numeric: tabular-nums;
  font-feature-settings: 'tnum';
}

td.numeric {
  text-align: right;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
```

---

## RESPONSIVE DASHBOARD BEHAVIOR

**Sources**: Material Design (Responsive Layout Grid), Ant Design Pro, Grafana
responsive patterns, Stripe Dashboard

Dashboards are built for large screens but must degrade gracefully to tablets and
occasionally to phones.

- **Desktop is primary.** Dashboards are work tools. Design for 1024-1440px first.
  Mobile is a monitoring fallback, not the primary experience.
- **Stack, don't shrink.** Cramming a 4-column grid into a phone screen is illegible.
  Stack cards vertically. Let charts span full width.
- **Prioritize on mobile.** Show only the top 3-5 KPIs on phone. Move tables and detailed
  charts behind a "View details" tap.
- **Side-by-side charts become tabbed on mobile.** Two charts side-by-side on desktop should
  become swipeable tabs or a segmented toggle on phone.

### Responsive Behavior Matrix
```
Component        Desktop (1024+)      Tablet (768-1023)    Phone (< 768)
--------------   ------------------   ------------------   --------------
KPI cards        4-5 in a row         2-3 in a row         2 per row, compact
Primary chart    8/12 columns         Full width           Full width, shorter
Secondary chart  4/12 columns         Full width           Hidden or tab
Data table       Full with scroll     Full with scroll     Card list view
Filters          Inline bar           Collapsible panel    Bottom sheet
Date range       Inline picker        Inline picker        Full-screen picker
Sidebar nav      Visible              Collapsed (icon)     Bottom nav
```

---

## FILTER & DATE RANGE UX

**Sources**: Baymard Institute (E-commerce Filtering UX), Nielsen Norman Group (Search
Filters), Ant Design Pro, Metabase filter patterns

Filters are how users ask questions. Bad filter UX means users can't get answers.

- **Show active filter count.** Users forget what's filtered. A badge count on the filter
  button and a visible chip bar for active filters prevent confusion.
- **Clear all, or clear one.** Each filter chip should be individually dismissible. Plus a
  global "Clear all" button when any filter is active.
- **Date range presets save time.** "Last 7 days", "Last 30 days", "This month", "This
  quarter" cover 80% of use cases. Custom range for the rest.
- **Filter results update live.** On desktop, filter as the user selects (no "Apply" button).
  On mobile, use an "Apply" button in a filter sheet to avoid expensive reloads.

### Date Range Presets
```
Preset            Start                    End
----------------  -----------------------  --------
Today             start of today           now
Yesterday         start of yesterday       end of yesterday
Last 7 days       7 days ago               now
Last 30 days      30 days ago              now
This month        1st of current month     now
Last month        1st of previous month    end of previous month
This quarter      1st of current quarter   now
Last quarter      1st of previous quarter  end of previous quarter
Year to date      Jan 1 of current year    now
Last 12 months    12 months ago            now
Custom range      user-selected            user-selected
```

### Rules
```
- Default to a sensible time range (last 30 days, not all time)
- Show result count that matches current filters
- Persist filter state in URL params (shareable, back-button friendly)
- Disable filter options that would yield zero results
- Date picker: show calendar for custom range, not just text inputs
- On mobile: filters live in a bottom sheet with an "Apply" button
- Keyboard accessible: Tab through filters, Enter to select, Escape to close
```
