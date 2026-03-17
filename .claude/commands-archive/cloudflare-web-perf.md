---
name: cloudflare-web-perf
description: Audit Core Web Vitals and blocking resources using Chrome DevTools MCP. Measures FCP, LCP, CLS, INP — use when optimizing frontend performance, diagnosing slow pages, or before production deployments.
metadata:
  author: cloudflare
  version: "1.0.0"
  source: https://github.com/cloudflare/skills
---

# Web Performance Audit

Cloudflare's web performance audit skill — measures Core Web Vitals and identifies bottlenecks.

## Requires

chrome-devtools MCP server. Add to `.mcp.json` if not present:
```json
"chrome-devtools": {
  "command": "npx",
  "args": ["-y", "chrome-devtools-mcp@latest"]
}
```

## Metrics Measured

| Metric | Good | Needs Work | Poor |
|--------|------|------------|------|
| FCP (First Contentful Paint) | < 1.8s | 1.8–3s | > 3s |
| LCP (Largest Contentful Paint) | < 2.5s | 2.5–4s | > 4s |
| CLS (Cumulative Layout Shift) | < 0.1 | 0.1–0.25 | > 0.25 |
| INP (Interaction to Next Paint) | < 200ms | 200–500ms | > 500ms |
| TBT (Total Blocking Time) | < 200ms | 200–600ms | > 600ms |

## Process

1. Provide a URL (local `localhost:3000` or production)
2. Chrome DevTools MCP runs Lighthouse trace
3. Identifies render-blocking resources, layout shifts, network chains
4. Reports findings with **quantified impact** (ms saved, KB removed)
5. Provides code-level fixes

## Maptelli Performance Focus Areas

| Issue | Likely Cause | Fix |
|-------|-------------|-----|
| High LCP on /map | MapLibre GL JS initial bundle | `next/dynamic` lazy load |
| CLS on property panel | Image dimensions not set | Add width/height to imagery |
| High INP on map interactions | Deck.gl rerender on pan | `rerender-use-ref-transient-values` |
| TBT on dashboard | recharts imported eagerly | Dynamic import with ssr:false |
| FCP on /analytics | Large JS bundle | Bundle analysis + code splitting |

## How to Use

```
/cloudflare-web-perf http://localhost:3000/map
/cloudflare-web-perf http://localhost:3000/dashboard
```

Outputs prioritized recommendations with actual millisecond savings.
