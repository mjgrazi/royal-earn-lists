# Royal Earn Lists: design

Created by Mike Graziano

## Intent
A shareable, no-login website for browsing Royal Caribbean's monthly public casino earn-list PDFs, kept current without manual work.

## Goals
- Current month plus next month, lists A, C and D when posted.
- Faceted filters, merged sail dates, sorting, search, 50-row pagination, CSV downloads.
- Scheduled and manual refresh.

## Non-goals and anti-goals
- No personalized offers, invented expiry dates, or invented per-sailing links.
- No Royal Caribbean branding. The footer states that the site is unofficial.
- Never guess a missing value or replace good data with a failed parse.

## Constraints found in the live PDFs (2026-12-26)
- 60 files and 59,643 rows. No D files are posted.
- A "Next Cruise Bonus" column exists that the original request omitted.
- Tiers 07-10 place that column before Stateroom Type and leave it blank. Tail amounts are therefore identified by content: `$N FreePlay` is the bonus and a bare `$N` is the OBC.

## Approaches
1. **Chosen:** static Vite/React app, one compact JSON file per list, filtering in the browser, Python updater in GitHub Actions. No server to run.
2. Next.js static export: the same result with more framework than a single page needs.
3. Server and database: supports larger data, but adds cost and upkeep for data that changes monthly.

## Decisions
- The GitHub repository starts private. Publishing the site and changing repository visibility each wait for the owner's go-ahead.
- Proposed host: GitHub Pages. Vercel is the alternative.
- Data is committed only when it changes. Each run redeploys so "Last checked" stays accurate.
- A failed download or parse keeps the last good data for that list.

## Left to the builder
Visual design, module layout, compact JSON encoding, and test structure.
