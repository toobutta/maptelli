# Topology Layouts

Layout rules for each of the 8 supported topologies. Each section defines the CSS layout approach, container structure, connection rendering, spacing, and responsive behavior.

All topologies share the same wrapper, canvas, theme, component, and animation systems defined in the other reference files. This file covers only the topology-specific layout logic.

---

## 1. Nested

Hierarchical containment — layers wrapping layers. Used for Docker networking, K8s pods, OSI model, VPC subnets.

### CSS Layout Approach

Flexbox column for vertical layer stacking. Each layer is a container with padding that visually nests inside its parent.

```css
.nested-layout {
  display: flex;
  flex-direction: column;
  gap: 0;
  width: 100%;
}

.layer {
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 20px;
  position: relative;
  min-height: 80px;
}

.layer .layer {
  margin-top: 14px;
}
```

Layer border colors follow the layer color assignment from `references/typography-and-colors.md`:
- Outermost layer: `border-color` with `var(--red)` at 0.35 opacity
- Second layer: `var(--orange)` at 0.35 opacity
- Third layer: `var(--blue)` at 0.35 opacity
- Fourth layer: `var(--cyan)` at 0.35 opacity

```css
.layer-1 { border-color: rgba(255,77,106,0.35); background: rgba(255,77,106,0.04); }
.layer-2 { border-color: rgba(255,140,66,0.35); background: rgba(255,140,66,0.04); }
.layer-3 { border-color: rgba(45,122,255,0.35); background: rgba(45,122,255,0.04); }
.layer-4 { border-color: rgba(0,212,255,0.35); background: rgba(0,212,255,0.04); }
```

### Container Structure

```html
<div class="wrapper">
  <h1>Title with <span class="highlight">keyword</span></h1>
  <p class="subtitle">SUBTITLE TEXT</p>

  <div class="nested-layout">
    <div class="layer layer-1">
      <div class="layer-label">Outer Layer · metadata</div>

      <div class="layer layer-2">
        <div class="layer-label">Middle Layer · metadata</div>

        <div class="layer layer-3">
          <div class="layer-label">Inner Layer · metadata</div>
          <div class="node-grid">
            <div class="node-card">...</div>
            <div class="node-card">...</div>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- Bus line (optional — for shared networks, buses, communication channels) -->
  <div class="bus-line">
    <div class="bus-label">Bus / Network Name</div>
  </div>

  <!-- Callout (optional) -->
  <div class="callout">...</div>

  <div class="legend">...</div>
</div>
```

### Node Grid Inside Layers

```css
.node-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
  gap: 10px;
  margin-top: 10px;
}
```

When exact node count is known, prefer explicit column count per safety rule 4:
```css
.node-grid { grid-template-columns: repeat(N, 1fr); }
```

### Bus Line (optional shared-channel element)

```css
.bus-line {
  background: rgba(45,122,255,0.08);
  border: 1px solid rgba(45,122,255,0.25);
  border-radius: 10px;
  padding: 10px 20px;
  text-align: center;
  margin-top: 14px;
  animation: pulse-glow 2.5s ease-in-out infinite;
}
.bus-label {
  font-family: 'JetBrains Mono', monospace;
  font-size: 0.65rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.15em;
  color: var(--blue);
}
```

### Arrow / Connection Rendering

Connections between layers are implied by visual nesting. **Do not use SVG lines.** If drop-down arrows are needed between sibling nodes and a bus line, use CSS pseudo-elements:

```css
.drop-line {
  width: 2px;
  height: 20px;
  background: var(--border);
  margin: 0 auto;
}
```

### Spacing Rules

| Element | Spacing |
|---|---|
| Layer padding | 20px |
| Nested layer margin-top | 14px |
| Node grid gap | 10px |
| Bus line margin-top | 14px |
| Legend margin-top | 28px |

### Responsive Behavior

At viewports below 600px:
```css
@media (max-width: 600px) {
  .layer { padding: 12px; }
  .node-grid { grid-template-columns: 1fr; }
}
```

---

## 2. Left-to-Right

Sequential flow from A to Z. Used for OAuth flows, CI/CD pipelines, user journeys, request lifecycles.

### CSS Layout Approach

Flexbox row with `nowrap`. The canvas system handles horizontal overflow via pan & zoom — do not allow wrapping, which breaks the sequential flow.

```css
.ltr-flow {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 0;
  flex-wrap: nowrap;
  width: max-content;
}

#canvas {
  width: max-content;
}
```

### Step Count Scaling Table

Count the steps in the diagram and apply these values. This is mandatory for left-to-right topology.

| Step count | Step `max-width` | Arrow width | Step `font-size` | Arrow label `font-size` |
|---|---|---|---|---|
| 2-3 steps | 180px | 36px | default (0.85rem) | 0.6rem |
| 4 steps | 160px | 32px | default (0.85rem) | 0.6rem |
| 5-6 steps | 130px | 24px | 0.78rem | 0.55rem |
| 7-8 steps | 110px | 20px | 0.75rem | 0.52rem |
| 9-10 steps | 100px | 16px | 0.72rem | 0.5rem |
| 11+ steps | 90px | 14px | 0.7rem | 0.48rem |

Apply via CSS class on the flow container:

```css
/* 2-3 steps */
.ltr-flow.steps-2, .ltr-flow.steps-3 { }
.steps-2 .step-card, .steps-3 .step-card { max-width: 180px; }
.steps-2 .arrow, .steps-3 .arrow { width: 36px; }

/* 4 steps */
.steps-4 .step-card { max-width: 160px; }
.steps-4 .arrow { width: 32px; }

/* 5-6 steps */
.steps-5 .step-card, .steps-6 .step-card { max-width: 130px; font-size: 0.78rem; }
.steps-5 .arrow, .steps-6 .arrow { width: 24px; }
.steps-5 .arrow-label, .steps-6 .arrow-label { font-size: 0.55rem; }

/* 7-8 steps */
.steps-7 .step-card, .steps-8 .step-card { max-width: 110px; font-size: 0.75rem; }
.steps-7 .arrow, .steps-8 .arrow { width: 20px; }
.steps-7 .arrow-label, .steps-8 .arrow-label { font-size: 0.52rem; }

/* 9-10 steps */
.steps-9 .step-card, .steps-10 .step-card { max-width: 100px; font-size: 0.72rem; }
.steps-9 .arrow, .steps-10 .arrow { width: 16px; }
.steps-9 .arrow-label, .steps-10 .arrow-label { font-size: 0.5rem; }

/* 11+ steps */
.steps-11-plus .step-card { max-width: 90px; font-size: 0.7rem; }
.steps-11-plus .arrow { width: 14px; }
.steps-11-plus .arrow-label { font-size: 0.48rem; }
```

### Container Structure

```html
<div class="wrapper">
  <h1>Title with <span class="highlight">keyword</span></h1>
  <p class="subtitle">SUBTITLE TEXT</p>

  <div class="ltr-flow steps-N">
    <div class="step-card" style="border-color: rgba(R,G,B,0.35)">
      <div class="step-number">01</div>
      <span class="step-emoji">🔑</span>
      <div class="node-name">Step Name</div>
      <div class="node-detail">detail text</div>
    </div>

    <div class="arrow">
      <div class="arrow-line"></div>
      <div class="arrow-label">LABEL</div>
    </div>

    <div class="step-card" style="border-color: rgba(R,G,B,0.35)">
      ...
    </div>
    <!-- repeat step-card + arrow pairs -->
  </div>

  <div class="callout">...</div>
  <div class="legend">...</div>
</div>
```

### Step Card

```css
.step-card {
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 16px 14px;
  text-align: center;
  flex: 0 1 auto;
  transition: border-color 0.2s;
}
.step-card:hover { border-color: var(--cyan); }

.step-number {
  font-family: 'JetBrains Mono', monospace;
  font-size: 0.6rem;
  font-weight: 700;
  color: var(--dim);
  letter-spacing: 0.1em;
  margin-bottom: 6px;
}

.step-emoji {
  display: block;
  font-size: 1.4rem;
  margin-bottom: 8px;
}
```

### Arrow

```css
.arrow {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  position: relative;
}

.arrow-line {
  height: 2px;
  width: 100%;
  background: var(--border);
  position: relative;
}

.arrow-line::after {
  content: '';
  position: absolute;
  right: -1px;
  top: 50%;
  transform: translateY(-50%);
  border-left: 6px solid var(--border);
  border-top: 4px solid transparent;
  border-bottom: 4px solid transparent;
}

.arrow-label {
  font-family: 'JetBrains Mono', monospace;
  font-size: 0.6rem;
  font-weight: 400;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--dim);
  margin-top: 4px;
  white-space: nowrap;
}
```

### Spacing Rules

| Element | Spacing |
|---|---|
| Step card padding | 16px 14px |
| Arrow width | per scaling table |
| Step number margin-bottom | 6px |
| Emoji margin-bottom | 8px |
| Arrow label margin-top | 4px |

### Responsive Behavior

Left-to-right does **not** wrap — the infinite canvas handles horizontal overflow. At narrow viewports the user pans horizontally.

```css
@media (max-width: 600px) {
  .step-card { padding: 12px 10px; }
}
```

---

## 3. Hub-and-Spoke

Central node connected to N surrounding nodes. Used for API gateways, microservices, load balancers, team structures.

### CSS Layout Approach

Absolute positioning with JavaScript-calculated coordinates. The hub sits at center; spoke nodes are placed in a circle around it. **This is the only topology that uses absolute positioning and SVG lines** (per safety rule 3 and 8).

```css
.hub-layout {
  position: relative;
  width: 600px;
  height: 600px;
  margin: 0 auto;
}

.hub-center {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: 2;
}

.spoke-node {
  position: absolute;
  transform: translate(-50%, -50%);
  z-index: 2;
}

.hub-svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: 1;
  pointer-events: none;
}
```

### Container Structure

```html
<div class="wrapper">
  <h1>Title with <span class="highlight">keyword</span></h1>
  <p class="subtitle">SUBTITLE TEXT</p>

  <div class="hub-layout" id="hub-layout">
    <!-- SVG lines drawn by JS -->
    <svg class="hub-svg" id="hub-svg"></svg>

    <!-- Central hub node -->
    <div class="hub-center node-card">
      <span>🌐</span>
      <div class="node-name">Hub Name</div>
      <div class="node-detail">detail</div>
    </div>

    <!-- Spoke nodes — positioned by JS -->
    <div class="spoke-node node-card" id="spoke-0">
      <span>📦</span>
      <div class="node-name">Spoke 1</div>
      <div class="node-detail">detail</div>
    </div>
    <!-- repeat for each spoke -->
  </div>

  <div class="legend">...</div>
</div>
```

### JavaScript — Spoke Positioning & SVG Lines

Place at end of `<script>`, before the canvas pan/zoom code.

```javascript
(function() {
  const layout = document.getElementById('hub-layout');
  const svg = document.getElementById('hub-svg');
  const center = layout.querySelector('.hub-center');
  const spokes = layout.querySelectorAll('.spoke-node');

  const cx = layout.offsetWidth / 2;
  const cy = layout.offsetHeight / 2;
  const radius = Math.min(cx, cy) - 80;

  spokes.forEach((spoke, i) => {
    const angle = (2 * Math.PI * i / spokes.length) - Math.PI / 2;
    const x = cx + radius * Math.cos(angle);
    const y = cy + radius * Math.sin(angle);
    spoke.style.left = x + 'px';
    spoke.style.top = y + 'px';

    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('x1', cx);
    line.setAttribute('y1', cy);
    line.setAttribute('x2', x);
    line.setAttribute('y2', y);
    line.setAttribute('stroke', 'var(--border)');
    line.setAttribute('stroke-width', '1.5');
    line.setAttribute('stroke-dasharray', '4 4');

    const anim = document.createElementNS('http://www.w3.org/2000/svg', 'animate');
    anim.setAttribute('attributeName', 'stroke-dashoffset');
    anim.setAttribute('from', '0');
    anim.setAttribute('to', '-8');
    anim.setAttribute('dur', '0.6s');
    anim.setAttribute('repeatCount', 'indefinite');
    line.appendChild(anim);

    svg.appendChild(line);
  });
})();
```

### Spoke Count Adjustments

| Spoke count | Layout radius | Hub layout size |
|---|---|---|
| 2-4 spokes | 160px | 440px x 440px |
| 5-6 spokes | 200px | 520px x 520px |
| 7-8 spokes | 240px | 600px x 600px |
| 9+ spokes | 280px | 680px x 680px |

Adjust the `radius` variable and `.hub-layout` width/height to match.

### Arrow / Connection Rendering

SVG dashed lines with animated `stroke-dashoffset` (per `references/components.md` SVG dash animation). This is the **only** topology that uses SVG for connections.

### Spacing Rules

| Element | Spacing |
|---|---|
| Hub center offset | translate(-50%, -50%) at 50%/50% |
| Spoke offset from edge | 80px (radius calculation) |
| Node card padding | 16px 20px (standard) |

### Responsive Behavior

```css
@media (max-width: 600px) {
  .hub-layout {
    width: 360px;
    height: 360px;
  }
}
```

The JS recalculates positions on load. For narrow viewports the canvas zoom system handles scaling.

---

## 4. Timeline

Ordered vertical sequence of events or steps. Used for deploy pipelines, project roadmaps, historical events.

### CSS Layout Approach

Flexbox column with a vertical line running down the left side. Each event is a row with a dot marker and content card.

```css
.timeline-layout {
  display: flex;
  flex-direction: column;
  gap: 0;
  position: relative;
  padding-left: 40px;
  width: 100%;
  max-width: 700px;
  margin: 0 auto;
}

.timeline-line {
  position: absolute;
  left: 15px;
  top: 0;
  bottom: 0;
  width: 2px;
  background: var(--border);
}

.timeline-item {
  position: relative;
  padding: 0 0 28px 0;
}

.timeline-dot {
  position: absolute;
  left: -33px;
  top: 4px;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--blue);
  box-shadow: 0 0 8px var(--blue);
  z-index: 2;
}

.timeline-content {
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 16px 20px;
  transition: border-color 0.2s;
}

.timeline-content:hover {
  border-color: var(--cyan);
}

.timeline-date {
  font-family: 'JetBrains Mono', monospace;
  font-size: 0.6rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: var(--dim);
  margin-bottom: 6px;
}
```

### Container Structure

```html
<div class="wrapper">
  <h1>Title with <span class="highlight">keyword</span></h1>
  <p class="subtitle">SUBTITLE TEXT</p>

  <div class="timeline-layout">
    <div class="timeline-line"></div>

    <div class="timeline-item">
      <div class="timeline-dot" style="background: var(--red); box-shadow: 0 0 8px var(--red);"></div>
      <div class="timeline-content">
        <div class="timeline-date">Date / Phase Label</div>
        <span>🚀</span>
        <div class="node-name">Event Name</div>
        <div class="node-detail">description</div>
      </div>
    </div>

    <!-- repeat timeline-item for each event -->
  </div>

  <div class="legend">...</div>
</div>
```

### Arrow / Connection Rendering

The vertical `.timeline-line` CSS element serves as the connector. Individual `.timeline-dot` elements mark each event. **Do not use SVG lines.** Dot colors should cycle through accent colors to differentiate phases or categories.

### Spacing Rules

| Element | Spacing |
|---|---|
| Timeline padding-left | 40px |
| Timeline line left offset | 15px |
| Dot left offset | -33px (relative to timeline-item) |
| Item bottom padding | 28px |
| Content card padding | 16px 20px |
| Date label margin-bottom | 6px |

### Responsive Behavior

```css
@media (max-width: 600px) {
  .timeline-layout { padding-left: 30px; }
  .timeline-line { left: 10px; }
  .timeline-dot { left: -27px; }
  .timeline-content { padding: 12px 14px; }
}
```

---

## 5. Grid

Matrix or table comparison, feature grids. Used for feature comparisons, skill maps, competitive landscapes.

### CSS Layout Approach

CSS Grid with explicit columns. The first row is the header row, subsequent rows are data rows.

```css
.grid-layout {
  display: grid;
  grid-template-columns: minmax(100px, 160px) repeat(N, 1fr);
  gap: 8px;
  width: 100%;
}

.grid-header {
  background: rgba(45,122,255,0.08);
  border: 1px solid rgba(45,122,255,0.25);
  border-radius: 10px;
  padding: 12px 14px;
  text-align: center;
  font-family: 'Syne', sans-serif;
  font-weight: 700;
  font-size: 0.8rem;
  color: var(--text);
}

.grid-row-label {
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 12px 14px;
  font-family: 'Syne', sans-serif;
  font-weight: 700;
  font-size: 0.78rem;
  color: var(--text);
  display: flex;
  align-items: center;
}

.grid-cell {
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 12px 14px;
  text-align: center;
  font-family: 'JetBrains Mono', monospace;
  font-size: 0.72rem;
  color: var(--text);
  transition: border-color 0.2s;
}

.grid-cell:hover {
  border-color: var(--cyan);
}

.grid-cell.positive {
  border-color: rgba(0,229,160,0.3);
  background: rgba(0,229,160,0.06);
  color: var(--green);
}

.grid-cell.negative {
  border-color: rgba(255,77,106,0.3);
  background: rgba(255,77,106,0.06);
  color: var(--red);
}

.grid-cell.neutral {
  color: var(--dim);
}
```

### Container Structure

```html
<div class="wrapper">
  <h1>Title with <span class="highlight">keyword</span></h1>
  <p class="subtitle">SUBTITLE TEXT</p>

  <div class="grid-layout" style="grid-template-columns: minmax(100px, 160px) repeat(3, 1fr);">
    <!-- Header row: empty corner + column headers -->
    <div class="grid-header" style="background: transparent; border-color: transparent;"></div>
    <div class="grid-header">Column A</div>
    <div class="grid-header">Column B</div>
    <div class="grid-header">Column C</div>

    <!-- Data rows -->
    <div class="grid-row-label">Feature 1</div>
    <div class="grid-cell positive">✓ Yes</div>
    <div class="grid-cell negative">✗ No</div>
    <div class="grid-cell neutral">Partial</div>

    <!-- repeat rows -->
  </div>

  <div class="legend">...</div>
</div>
```

### Arrow / Connection Rendering

Grid topology does not use arrows or connection lines. The grid structure itself communicates relationships.

### Spacing Rules

| Element | Spacing |
|---|---|
| Grid gap | 8px |
| Header padding | 12px 14px |
| Cell padding | 12px 14px |
| Row label padding | 12px 14px |

### Column Count Adjustments

| Columns | grid-template-columns | Cell font-size |
|---|---|---|
| 2-3 | `minmax(100px, 160px) repeat(N, 1fr)` | 0.72rem |
| 4-5 | `minmax(90px, 140px) repeat(N, 1fr)` | 0.68rem |
| 6+ | `minmax(80px, 120px) repeat(N, 1fr)` | 0.62rem |

### Responsive Behavior

```css
@media (max-width: 600px) {
  .grid-layout {
    grid-template-columns: minmax(80px, 120px) repeat(N, 1fr);
    gap: 4px;
  }
  .grid-header, .grid-cell, .grid-row-label { padding: 8px 10px; font-size: 0.65rem; }
}
```

---

## 6. Tree

Hierarchical branching, org charts. Used for org charts, file trees, decision trees, taxonomies.

### CSS Layout Approach

Flexbox with nested row/column containers. Each tree level is a flex column with children arranged in a flex row below, connected by CSS border lines.

```css
.tree-layout {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
}

.tree-level {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.tree-children {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  justify-content: center;
  gap: 16px;
  margin-top: 0;
  position: relative;
}

.tree-node {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.tree-node .node-card {
  text-align: center;
}

.tree-connector-down {
  width: 2px;
  height: 20px;
  background: var(--border);
  margin: 0 auto;
}

.tree-connector-horizontal {
  height: 2px;
  background: var(--border);
  position: absolute;
  top: 0;
}
```

### Container Structure

```html
<div class="wrapper">
  <h1>Title with <span class="highlight">keyword</span></h1>
  <p class="subtitle">SUBTITLE TEXT</p>

  <div class="tree-layout">
    <!-- Root node -->
    <div class="tree-level">
      <div class="tree-node">
        <div class="node-card">
          <span>👑</span>
          <div class="node-name">Root Node</div>
          <div class="node-detail">detail</div>
        </div>
      </div>
      <div class="tree-connector-down"></div>
    </div>

    <!-- Level 2 -->
    <div class="tree-level">
      <div class="tree-children">
        <div class="tree-node">
          <div class="node-card">
            <span>📁</span>
            <div class="node-name">Child A</div>
            <div class="node-detail">detail</div>
          </div>
          <div class="tree-connector-down"></div>

          <!-- Level 3 nested under Child A -->
          <div class="tree-children">
            <div class="tree-node">
              <div class="node-card">
                <span>📄</span>
                <div class="node-name">Leaf 1</div>
              </div>
            </div>
            <div class="tree-node">
              <div class="node-card">
                <span>📄</span>
                <div class="node-name">Leaf 2</div>
              </div>
            </div>
          </div>
        </div>

        <div class="tree-node">
          <div class="node-card">
            <span>📁</span>
            <div class="node-name">Child B</div>
            <div class="node-detail">detail</div>
          </div>
        </div>
      </div>
    </div>
  </div>

  <div class="legend">...</div>
</div>
```

### Arrow / Connection Rendering

Vertical connectors use `.tree-connector-down` (CSS `div` with 2px width). For horizontal branch lines connecting siblings, use a CSS pseudo-element stretched across the children:

```css
.tree-children::before {
  content: '';
  position: absolute;
  top: 0;
  left: 25%;
  right: 25%;
  height: 2px;
  background: var(--border);
}
```

**Do not use SVG lines.** Tree connections are purely CSS borders and divs.

### Spacing Rules

| Element | Spacing |
|---|---|
| Children gap | 16px |
| Connector-down height | 20px |
| Node card padding | 16px 20px (standard) |
| Level gap | controlled by connector height |

### Depth Scaling

| Tree depth | Node max-width | Connector height |
|---|---|---|
| 2 levels | 180px | 24px |
| 3 levels | 160px | 20px |
| 4+ levels | 130px | 16px |

### Responsive Behavior

```css
@media (max-width: 600px) {
  .tree-children { gap: 8px; }
  .tree-children::before { left: 10%; right: 10%; }
  .node-card { padding: 12px 14px; }
}
```

---

## 7. Funnel

Progressive narrowing, conversion stages. Used for sales funnels, data pipelines, filtering processes.

### CSS Layout Approach

Flexbox column centered. Each stage is a full-width container whose `max-width` decreases progressively, creating the funnel shape.

```css
.funnel-layout {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0;
  width: 100%;
}

.funnel-stage {
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 16px 24px;
  text-align: center;
  width: 100%;
  transition: border-color 0.2s;
  position: relative;
}

.funnel-stage:hover {
  border-color: var(--cyan);
}

.funnel-connector {
  width: 2px;
  height: 16px;
  background: var(--border);
  margin: 0 auto;
  position: relative;
}

.funnel-connector::after {
  content: '';
  position: absolute;
  bottom: -1px;
  left: 50%;
  transform: translateX(-50%);
  border-left: 4px solid transparent;
  border-right: 4px solid transparent;
  border-top: 5px solid var(--border);
}

.funnel-count {
  font-family: 'JetBrains Mono', monospace;
  font-size: 0.9rem;
  font-weight: 700;
  color: var(--cyan);
  margin-bottom: 4px;
}

.funnel-label {
  font-family: 'Syne', sans-serif;
  font-weight: 700;
  font-size: 0.85rem;
  color: var(--text);
}

.funnel-detail {
  font-family: 'JetBrains Mono', monospace;
  font-size: 0.65rem;
  color: var(--dim);
  margin-top: 4px;
}
```

### Stage Width Calculation

For N stages, compute each stage's `max-width` as a linear interpolation from widest to narrowest:

| Stage position | max-width formula |
|---|---|
| First (top) | 100% of wrapper (900px or available) |
| Last (bottom) | 30% of wrapper |
| In between | linear interpolation from 100% to 30% |

Formula: `max-width = 100% - ((100% - 30%) * (i - 1) / (N - 1))` where i is 1-indexed.

Example for 5 stages:

```css
.funnel-stage-1 { max-width: 100%; }
.funnel-stage-2 { max-width: 82.5%; }
.funnel-stage-3 { max-width: 65%; }
.funnel-stage-4 { max-width: 47.5%; }
.funnel-stage-5 { max-width: 30%; }
```

### Container Structure

```html
<div class="wrapper">
  <h1>Title with <span class="highlight">keyword</span></h1>
  <p class="subtitle">SUBTITLE TEXT</p>

  <div class="funnel-layout">
    <div class="funnel-stage funnel-stage-1" style="max-width: 100%; border-color: rgba(255,77,106,0.35);">
      <span>🌍</span>
      <div class="funnel-count">100,000</div>
      <div class="funnel-label">Stage 1 — Awareness</div>
      <div class="funnel-detail">description</div>
    </div>

    <div class="funnel-connector"></div>

    <div class="funnel-stage funnel-stage-2" style="max-width: 75%; border-color: rgba(255,140,66,0.35);">
      <span>🔍</span>
      <div class="funnel-count">25,000</div>
      <div class="funnel-label">Stage 2 — Interest</div>
      <div class="funnel-detail">description</div>
    </div>

    <div class="funnel-connector"></div>

    <!-- repeat stages with decreasing max-width -->
  </div>

  <div class="legend">...</div>
</div>
```

### Arrow / Connection Rendering

Use `.funnel-connector` divs with a downward-pointing CSS triangle pseudo-element. **Do not use SVG lines.**

### Spacing Rules

| Element | Spacing |
|---|---|
| Stage padding | 16px 24px |
| Connector height | 16px |
| Funnel count margin-bottom | 4px |
| Funnel detail margin-top | 4px |
| Stage border-radius | 12px |

### Responsive Behavior

```css
@media (max-width: 600px) {
  .funnel-stage { padding: 12px 16px; }
  .funnel-count { font-size: 0.78rem; }
  .funnel-label { font-size: 0.78rem; }
}
```

---

## 8. Comparison

Side-by-side 2-3 options. Used for product comparisons, technology choices, before/after.

### CSS Layout Approach

Flexbox row with equal-width columns. Each option is a full-height card with consistent internal structure for scannable comparison.

```css
.comparison-layout {
  display: flex;
  flex-direction: row;
  gap: 16px;
  width: 100%;
  flex-wrap: wrap;
}

.comparison-column {
  flex: 1 1 260px;
  min-width: 220px;
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 24px 20px;
  display: flex;
  flex-direction: column;
  transition: border-color 0.2s;
}

.comparison-column:hover {
  border-color: var(--cyan);
}

.comparison-column.recommended {
  border-color: var(--green);
  box-shadow: 0 0 16px rgba(0,229,160,0.1);
}

.comparison-header {
  text-align: center;
  margin-bottom: 16px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--border);
}

.comparison-header .option-emoji {
  font-size: 1.8rem;
  display: block;
  margin-bottom: 8px;
}

.comparison-header .option-name {
  font-family: 'Syne', sans-serif;
  font-weight: 700;
  font-size: 1rem;
  color: var(--text);
}

.comparison-header .option-subtitle {
  font-family: 'JetBrains Mono', monospace;
  font-size: 0.65rem;
  color: var(--dim);
  margin-top: 4px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
}

.comparison-body {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.comparison-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 6px 0;
  border-bottom: 1px solid rgba(30,45,74,0.3);
}

.comparison-row:last-child {
  border-bottom: none;
}

.comparison-row .row-label {
  font-family: 'JetBrains Mono', monospace;
  font-size: 0.68rem;
  color: var(--dim);
}

.comparison-row .row-value {
  font-family: 'JetBrains Mono', monospace;
  font-size: 0.72rem;
  font-weight: 600;
  color: var(--text);
}

.comparison-row .row-value.positive { color: var(--green); }
.comparison-row .row-value.negative { color: var(--red); }

.comparison-badge {
  display: inline-block;
  background: rgba(0,229,160,0.12);
  color: var(--green);
  border: 1px solid rgba(0,229,160,0.3);
  border-radius: 6px;
  padding: 4px 10px;
  font-family: 'JetBrains Mono', monospace;
  font-size: 0.6rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  text-align: center;
  margin-top: 12px;
}
```

### Container Structure

```html
<div class="wrapper">
  <h1>Title with <span class="highlight">keyword</span></h1>
  <p class="subtitle">SUBTITLE TEXT</p>

  <div class="comparison-layout">
    <div class="comparison-column">
      <div class="comparison-header">
        <span class="option-emoji">🅰️</span>
        <div class="option-name">Option A</div>
        <div class="option-subtitle">Tagline or category</div>
      </div>
      <div class="comparison-body">
        <div class="comparison-row">
          <span class="row-label">Price</span>
          <span class="row-value positive">$10/mo</span>
        </div>
        <div class="comparison-row">
          <span class="row-label">Performance</span>
          <span class="row-value">Medium</span>
        </div>
        <!-- repeat rows -->
      </div>
    </div>

    <div class="comparison-column recommended">
      <div class="comparison-header">
        <span class="option-emoji">🅱️</span>
        <div class="option-name">Option B</div>
        <div class="option-subtitle">Tagline or category</div>
      </div>
      <div class="comparison-body">
        <div class="comparison-row">
          <span class="row-label">Price</span>
          <span class="row-value">$20/mo</span>
        </div>
        <div class="comparison-row">
          <span class="row-label">Performance</span>
          <span class="row-value positive">High</span>
        </div>
        <!-- repeat rows -->
      </div>
      <div class="comparison-badge">Recommended</div>
    </div>

    <!-- Optional third column -->
  </div>

  <div class="legend">...</div>
</div>
```

### Arrow / Connection Rendering

Comparison topology does not use arrows or connection lines. The side-by-side layout communicates the relationship.

### Spacing Rules

| Element | Spacing |
|---|---|
| Column gap | 16px |
| Column padding | 24px 20px |
| Header margin-bottom | 16px |
| Header padding-bottom | 12px |
| Body row gap | 10px |
| Row padding | 6px 0 |
| Badge margin-top | 12px |

### Column Count Behavior

| Options | Column flex-basis | Behavior |
|---|---|---|
| 2 options | `flex: 1 1 300px` | Two equal columns |
| 3 options | `flex: 1 1 260px` | Three equal columns; wraps on narrow screens |

Never render more than 3 comparison columns. For 4+ options, use the grid topology instead.

### Responsive Behavior

```css
@media (max-width: 600px) {
  .comparison-layout { flex-direction: column; }
  .comparison-column { min-width: 100%; }
}
```

Columns stack vertically on narrow viewports.
