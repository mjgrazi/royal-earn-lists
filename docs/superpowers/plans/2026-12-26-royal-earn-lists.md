# Royal Earn Lists Implementation Plan

Created by Mike Graziano

**Goal:** A static, self-refreshing site for browsing public casino earn lists.
**Spec:** `docs/superpowers/specs/2026-12-26-royal-earn-lists-design.md`
**Stack:** Python 3 standard library and `pdftotext`; Vite, React, TypeScript, Vitest; GitHub Actions.

## Tasks
- [x] **1. Parser** (`updater/parser.py`, `updater/tests/test_updater.py`): `parse_index(text) -> dict[code, points]`, `parse_tier(code, text) -> TierResult`. Tests cover both column orders, blank bonus, `®`, truncated nights, malformed rows.
- [x] **2. Refresh** (`updater/refresh.py`, `updater/tests/test_updater.py`): month window, probing with retry, change detection, compact JSON, month retention. Tests cover rollover, no-change runs, and keeping good data after a failure.
- [x] **3. Data logic** (`src/lib/`): decoding, merging, classification, filters, facets, sorting, CSV. Tests cover the `All` rule, country exclusion, equal night bounds, and category names.
- [x] **4. Interface** (`src/components/`): list picker, filters, nights slider, table, dates drawer.
- [x] **5. Automation and docs** (`.github/workflows/refresh.yml`, `README.md`): daily and manual refresh; deployment gated by the `PAGES_ENABLED` repository variable.
- [x] **6. Browser verification** at desktop and mobile widths.

## Review focus
- A CDN outage must not erase a list.
- A posted PDF that parses to zero rows must fail and never publish an empty list.
- Itineraries whose region is not stated stay unclassified.
- Both night handles set to the same number must still move apart.
- Filters that hide everything must offer a way back.
