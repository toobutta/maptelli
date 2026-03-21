# Skills & Agents Enhancement Plan

Comparison of existing Maptelli agents, skills, and archived commands against external GitHub resources (Vercel Labs, MapLibre, Mapbox, shadcn/ui, v0.dev). Determines what to enhance in-place vs install new.

**Created**: 2026-03-18
**Status**: Enhance phase COMPLETE (2026-03-18). Install phase pending.

---

## Enhance: Already Have, Can Upgrade In-Place

These are cases where an archived command or agent covers the same ground as an external skill, but the external version is more comprehensive. **Merge improvements into existing files rather than installing.**

| Existing File | External Equivalent | Gap to Close | Action |
|---|---|---|---|
| `commands-archive/vercel-react-best-practices.md` | `vercel-labs/agent-skills` -> `react-best-practices` | Your copy has 62 rules already — matches external. But it's **archived**, not an active skill. | **Promote** to `.claude/skills/react-patterns/SKILL.md` |
| `commands-archive/vercel-composition-patterns.md` | `vercel-labs/agent-skills` -> `composition-patterns` | Same source (Vercel Labs). Archived, not active. | **Promote** to active skill or merge into `frontend-ux-executive.md` agent |
| `commands-archive/vercel-web-design-guidelines.md` | `vercel-labs/agent-skills` -> `web-design-guidelines` | Your copy fetches from GitHub URL at runtime. Archived. | **Promote** to active skill (auto-trigger on UI work) |
| `commands-archive/vercel-next-best-practices.md` | `vercel-labs/next-skills` -> `next-best-practices` | You have this. 19 topics. Archived. | **Promote** to active skill |
| `commands-archive/vercel-next-caching.md` | `vercel-labs/next-skills` -> `next-cache-components` | You have caching guidance. External adds `'use cache'` directive, `cacheLife()`, `cacheTag()` for Next.js 16. | **Update** with Next.js 16 Cache Components patterns, then promote |
| `commands-archive/shadcn-ui-expert.md` | `google-labs-code/stitch-skills` -> `shadcn-ui` | Your copy covers best practices. External adds component discovery/installation workflow. | **Enhance** existing with install commands and component catalog |
| `agents/frontend-ux-executive.md` | `gocallum/nextjs16-agent-skills` -> `nextjs16-skills` | Your agent covers Next.js 16 + React 19 + shadcn. External adds AI SDK v6 patterns and Turbopack specifics. | **Enhance** agent with AI SDK v6 section and Turbopack notes |
| `agents/mcp-specialist.md` | `mapbox/mapbox-agent-skills` -> `mapbox-mcp-devkit-patterns` | Your agent covers mapbox MCP (geocode, isochrone). External adds style builder, expression validation, GeoJSON preview tools. | **Enhance** with devkit tool patterns |
| `skills/map-layers/SKILL.md` | `maplibre/maplibre-agent-skills` | Your skill covers MapLibre layers, territory drawing, Deck.gl. External adds PMTiles patterns and tile source selection guidance. | **Enhance** with PMTiles section |
| `skills/property-ui/SKILL.md` Section 6 | `vercel-labs/agent-skills` -> AI SDK patterns | Your AI search bar uses `@anthropic-ai/sdk` directly. External covers Vercel AI SDK v6 `streamText`, `useCompletion`. | **Enhance** Section 6 streaming variant with AI SDK v6 patterns |
| `commands-archive/anthropic-frontend-design.md` | `Dammyjay93/interface-design` | Your copy covers Anthropic's design guidance. External adds spacing enforcement and "make choices once" system. | **Merge** spacing enforcement rules into your copy |
| `skills/security/SKILL.md` | `trailofbits-security-audit.md` (archived) | You already have both Trail of Bits audit commands AND the OWASP security skill. Fully covered. | **No change needed** |
| `skills/performance/SKILL.md` | No direct external equivalent | Your performance skill already covers cache TTL, Redis health, PostGIS indexes, N+1, bundle size, Celery. Comprehensive. | **No change needed** |
| `skills/test-suite/SKILL.md` | `commands-archive/anthropic-webapp-testing.md` | Archived Anthropic testing patterns can supplement the test bootstrap section. | **Merge** Playwright/E2E patterns into test-suite skill |

---

## Install: No Existing Equivalent — New Capability

These are genuinely new capabilities not present in any form:

### P0 — Critical (Install First)

#### 1. hellolucky/v0-mcp
- **URL**: https://github.com/hellolucky/v0-mcp
- **Type**: MCP Server
- **What it adds**: `v0_generate_ui` — generate React+shadcn components from text descriptions or wireframe images directly in Claude sessions. `v0_generate_from_image` converts screenshots to code. `v0_chat_complete` enables iterative refinement.
- **Why no equivalent**: Nothing in the current stack bridges v0.dev. This is the v0.dev integration tool.
- **Requires**: Paid v0 API key from v0.dev/settings
- **Install**:
  ```bash
  # Clone, build, then:
  claude mcp add v0-mcp --env V0_API_KEY=<your-key> -- node dist/main.js
  ```

#### 2. vercel/next-devtools-mcp
- **URL**: https://github.com/vercel/next-devtools-mcp
- **Type**: MCP Server (official Vercel)
- **What it adds**: Runtime introspection of live Next.js 16 dev server, `browser_eval` (Playwright automation), inline Next.js docs search, Cache Components setup, `nextjs_index` discovers running dev servers.
- **Why no equivalent**: No existing tool introspects the live dev server or provides browser automation.
- **Install**:
  ```bash
  npx add-mcp next-devtools-mcp@latest
  ```

### P1 — High Value

#### 3. masonjames/Shadcnblocks-Skill
- **URL**: https://github.com/masonjames/Shadcnblocks-Skill
- **Type**: Claude Code Skill
- **What it adds**: 2,500+ pre-built shadcn/ui blocks across 71 categories (dashboards, data tables, hero sections, pricing, settings). 1,338 UI blocks + 1,189 components.
- **Why no equivalent**: `shadcn-ui-expert.md` teaches patterns; this provides a library of ready-made components to reference and adapt.
- **Note**: Free components usable without key; blocks require paid ShadcnBlocks API key.

#### 4. mapbox/mcp-devkit-server
- **URL**: https://github.com/mapbox/mcp-devkit-server
- **Type**: MCP Server (official Mapbox)
- **What it adds**: GeoJSON validation (`validate_geojson_tool`), expression validation (`validate_expression_tool`), coordinate conversion (WGS84 <-> Web Mercator), style validation. Your existing mapbox MCP only does geocoding/isochrones/routing.
- **Why no equivalent**: Fills the geometry validation gap for territory drawing and PostGIS work.

### P2 — Useful When Needed

#### 5. Vercel Official MCP
- **URL**: https://vercel.com/docs/mcp/vercel-mcp
- **Type**: MCP Server (official, remote)
- **What it adds**: Deployment management, env vars, logs, domain/DNS management from Claude sessions.
- **When**: Install when deploying to Vercel.
- **Install**:
  ```bash
  claude mcp add --transport http vercel https://mcp.vercel.com
  ```

#### 6. secondsky/claude-skills (tailwind-v4-shadcn)
- **URL**: https://github.com/secondsky/claude-skills
- **Type**: Claude Code Skill
- **What it adds**: Production-tested Tailwind v4 `@theme inline` pattern, CSS variable architecture. `frontend-ux-executive` mentions Tailwind 4 but doesn't cover v4-specific `@theme` migration.

### P3 — Future

#### 7. laguagu/claude-code-nextjs-skills -> postgres-semantic-search
- **URL**: https://github.com/laguagu/claude-code-nextjs-skills
- **Type**: Claude Code Skill
- **What it adds**: pgvector semantic search for PostGIS. You have PostGIS spatial queries but no vector similarity search.
- **When**: When AI search needs embedding-based property matching.

---

## Skip: Redundant or Low Value

| External Resource | Why Skip |
|---|---|
| `vercel-labs/agent-skills` (full install) | Already have 3 of 5 skills archived. Promote those instead. `react-native-guidelines` irrelevant. `vercel-deploy-claimable` only useful if deploying to Vercel. |
| `vercel-labs/next-skills` (full install) | Already have 2 of 3 archived. Just update the caching one. `next-upgrade` not needed (already on Next.js 16). |
| `HermeticOrmus/LibreUIUX-Claude-Code` | 152 agents is bloat. Cherry-pick `/ui-critique` concept into `vercel-web-design-guidelines` skill instead. |
| `nextlevelbuilder/ui-ux-pro-max-skill` | 67 UI styles, 161 industry rules — too broad and generic. Maptelli-specific skills are more targeted. |
| `mapbox/mapbox-agent-skills` (full 17 skills) | Already have mapbox MCP + map-layers skill. Most of the 17 cover iOS/Android/store-locators. Cherry-pick `data-visualization-patterns` into `map-layers` skill. |
| `kalivaraprasad-gonapa/react-mcp` | Scaffolding tool — mature project, not greenfield. |
| `IvanAmador/vercel-ai-docs-mcp` | FAISS+Gemini over AI SDK docs — overkill. `next-devtools-mcp` has `nextjs_docs` tool. |
| `ben-vargas/ai-sdk-provider-claude-code` | Only needed if building in-app AI agent with Vercel AI SDK. Premature. |
| `Quegenx/vercel-mcp-server` / `nganiet/mcp-vercel` | Community Vercel MCPs — use official one instead. |
| `figma/mcp-server` / `arinspunk/claude-talk-to-figma-mcp` | Only useful with Figma designs. No Figma files in project. |
| `jezweb/claude-skills` | Overlaps with Vercel Labs skills already archived. Cloudflare/Hono/D1 not in stack. |

---

## Execution Order

### Phase 1: Promote Archived Commands to Active Skills
1. `vercel-react-best-practices.md` -> `skills/react-patterns/SKILL.md`
2. `vercel-composition-patterns.md` -> merge into `skills/react-patterns/SKILL.md`
3. `vercel-web-design-guidelines.md` -> `skills/ui-audit/SKILL.md`
4. `vercel-next-best-practices.md` -> `skills/next-patterns/SKILL.md`
5. `vercel-next-caching.md` -> merge into `skills/next-patterns/SKILL.md` (update with Cache Components)

### Phase 2: Install P0 MCP Servers
1. `v0-mcp` — v0.dev component generation bridge
2. `next-devtools-mcp` — live dev server introspection + Playwright

### Phase 3: Enhance Existing Files
1. `frontend-ux-executive.md` — add AI SDK v6 + Turbopack sections
2. `mcp-specialist.md` — add devkit tool patterns
3. `map-layers/SKILL.md` — add PMTiles section
4. `property-ui/SKILL.md` Section 6 — add AI SDK v6 streaming patterns
5. `shadcn-ui-expert.md` — add component catalog + install workflow
6. `test-suite/SKILL.md` — merge Playwright/E2E patterns

### Phase 4: Install P1 Resources
1. `Shadcnblocks-Skill` — 2,500+ shadcn blocks
2. `mapbox/mcp-devkit-server` — GeoJSON/expression validation

---

## External Resource URLs (Quick Reference)

| Resource | URL |
|---|---|
| vercel-labs/agent-skills | https://github.com/vercel-labs/agent-skills |
| vercel-labs/next-skills | https://github.com/vercel-labs/next-skills |
| vercel/next-devtools-mcp | https://github.com/vercel/next-devtools-mcp |
| hellolucky/v0-mcp | https://github.com/hellolucky/v0-mcp |
| maplibre/maplibre-agent-skills | https://github.com/maplibre/maplibre-agent-skills |
| mapbox/mapbox-agent-skills | https://github.com/mapbox/mapbox-agent-skills |
| mapbox/mcp-devkit-server | https://github.com/mapbox/mcp-devkit-server |
| masonjames/Shadcnblocks-Skill | https://github.com/masonjames/Shadcnblocks-Skill |
| secondsky/claude-skills | https://github.com/secondsky/claude-skills |
| gocallum/nextjs16-agent-skills | https://github.com/gocallum/nextjs16-agent-skills |
| google-labs-code/stitch-skills | https://github.com/google-labs-code/stitch-skills |
| Dammyjay93/interface-design | https://github.com/Dammyjay93/interface-design |
| Vercel Official MCP | https://vercel.com/docs/mcp/vercel-mcp |
| laguagu/claude-code-nextjs-skills | https://github.com/laguagu/claude-code-nextjs-skills |
| VoltAgent/awesome-agent-skills | https://github.com/VoltAgent/awesome-agent-skills |
| travisvn/awesome-claude-skills | https://github.com/travisvn/awesome-claude-skills |
