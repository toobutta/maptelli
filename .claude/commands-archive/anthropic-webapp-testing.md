---
name: anthropic-webapp-testing
description: Anthropic's official Playwright web app testing skill — test local web applications including map interactions and property workflows
---

# Anthropic Web App Testing

Automated testing of Maptelli's frontend using Python Playwright. Covers UI debugging, screenshot capture, browser log inspection, and end-to-end user flow validation.

## Overview

This toolkit enables automated testing of frontend functionality using native Python Playwright scripts. A `with_server.py` helper manages server lifecycle and supports multiple concurrent servers, eliminating manual startup before test runs.

## Core Workflow (Decision Tree)

1. **Is content static HTML?** → Read directly to identify CSS selectors
2. **Is it a dynamic application?** → Server must be running first
   - Server not started → Use `with_server.py` helper
   - Server already running → Connect directly to `localhost:3000`
3. **Reconnaissance** → Take screenshot + inspect DOM before acting
4. **Execute** → Perform actions using discovered selectors

## Critical Practice

**CRITICAL: Wait for JS to execute.**

Always call `page.wait_for_load_state('networkidle')` before inspecting the rendered DOM on dynamic applications. Skipping this step causes selector failures on React/Next.js pages.

```python
page.goto("http://localhost:3000/dashboard")
page.wait_for_load_state('networkidle')  # Wait for React hydration + data fetches
# Now safe to inspect selectors
```

## Maptelli Test Patterns

### Map Page Testing

```python
from playwright.sync_api import sync_playwright

def test_map_loads():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page()

        page.goto("http://localhost:3000/map")
        page.wait_for_load_state('networkidle')

        # Screenshot for visual inspection
        page.screenshot(path="tests/screenshots/map-loaded.png")

        # Verify map canvas rendered
        map_canvas = page.locator("canvas.maplibregl-canvas")
        assert map_canvas.is_visible(), "Map canvas should be visible"

        # Verify layer controls panel
        layer_controls = page.locator("[data-testid='layer-controls']")
        assert layer_controls.is_visible()

        browser.close()
```

### Property Panel Interaction

```python
def test_property_panel_opens():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page()

        page.goto("http://localhost:3000/map")
        page.wait_for_load_state('networkidle')

        # Discover available markers via DOM inspection
        markers = page.locator(".property-marker").all()
        print(f"Found {len(markers)} property markers")

        if markers:
            markers[0].click()
            page.wait_for_load_state('networkidle')

            # Verify property panel appeared
            panel = page.locator("[data-testid='property-panel']")
            assert panel.is_visible()

            # Capture panel content
            page.screenshot(path="tests/screenshots/property-panel.png")

        browser.close()
```

### Saved Search Alert Flow

```python
def test_create_saved_search():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page()

        page.goto("http://localhost:3000/searches")
        page.wait_for_load_state('networkidle')

        # Screenshot current state first (reconnaissance)
        page.screenshot(path="tests/screenshots/searches-before.png")

        # Find and click "New Search" button using discovered selector
        new_btn = page.locator("button:has-text('New Search'), button:has-text('Save Search')")
        new_btn.first.click()
        page.wait_for_load_state('networkidle')

        # Verify dialog opened
        dialog = page.locator("[role='dialog']")
        assert dialog.is_visible()

        page.screenshot(path="tests/screenshots/save-search-dialog.png")
        browser.close()
```

### Console Log Capture

```python
def test_no_console_errors():
    """Capture browser console errors during navigation."""
    errors = []

    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page()

        # Attach console listener before navigation
        page.on("console", lambda msg: errors.append(msg) if msg.type == "error" else None)
        page.on("pageerror", lambda err: errors.append(f"PAGE ERROR: {err}"))

        page.goto("http://localhost:3000/dashboard")
        page.wait_for_load_state('networkidle')

        page.goto("http://localhost:3000/map")
        page.wait_for_load_state('networkidle')

        browser.close()

    if errors:
        for err in errors:
            print(f"Console error: {err}")
    assert len(errors) == 0, f"Found {len(errors)} console errors"
```

### Multi-Server Testing (Frontend + Backend)

```python
# Using with_server.py helper (run --help first to see options)
import subprocess
import time
from playwright.sync_api import sync_playwright

def test_full_stack():
    # Start both servers
    backend = subprocess.Popen(["python", "scripts/with_server.py", "--port", "8000", "--dir", "backend"])
    frontend = subprocess.Popen(["python", "scripts/with_server.py", "--port", "3000", "--dir", "frontend"])
    time.sleep(3)  # Brief wait for ports to bind

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            page = browser.new_page()
            page.goto("http://localhost:3000/dashboard")
            page.wait_for_load_state('networkidle')
            # ... test assertions
            browser.close()
    finally:
        backend.terminate()
        frontend.terminate()
```

## Selector Strategy

1. Prefer `data-testid` attributes (most stable)
2. Fall back to ARIA roles: `[role='dialog']`, `[role='button']`
3. Use text content for unique labels: `button:has-text('Save')`
4. Avoid CSS class names — they change with Tailwind purge

## Installation

```bash
pip install playwright pytest-playwright
playwright install chromium
```

## Run Tests

```bash
cd frontend
pytest tests/e2e/ -v
pytest tests/e2e/test_map.py::test_map_loads -v --headed  # headed mode for debugging
```
