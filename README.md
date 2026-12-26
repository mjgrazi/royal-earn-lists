# Royal Earn Lists

Created by Mike Graziano

A static site for browsing Royal Caribbean's public monthly casino earn lists. Unofficial and not affiliated with Royal Caribbean.

## How the refresh works

`.github/workflows/refresh.yml` runs daily at 11:17 UTC, on every push to `main`, and on demand.

1. `updater/refresh.py` checks the current and next month (US Eastern time) for lists A, C and D.
2. If a PDF's size or ETag changed, it downloads and parses every PDF for that list.
3. It removes older months, runs the tests, and commits only when the data changed.
4. It builds and publishes the site, including the new "Last checked" time.

If a PDF times out, disappears, or no longer matches the expected layout, that list keeps its previous data and the run is marked failed.

## Refresh manually

On GitHub, open **Actions → Refresh and publish → Run workflow**. Select **force** to download everything again. From a terminal:

```sh
gh workflow run refresh.yml
gh workflow run refresh.yml -f force=true
```

## Turn publishing on

Publishing is off by default. The published site is visible to anyone, whatever the repository's visibility. GitHub Pages needs a public repository or a paid GitHub plan.

1. Under **Settings → Pages**, set the source to **GitHub Actions**.
2. Under **Settings → Secrets and variables → Actions → Variables**, add `PAGES_ENABLED` with the value `true`.
3. Run the workflow.

## Work locally

Requires Node 24 or later, Python 3.12 or later, and `pdftotext` (`brew install poppler`).

```sh
npm install
npm run refresh
npm run dev
npm test && npm run test:updater
```

## Data notes

- The PDFs include a Next Cruise Bonus column whose position varies by tier. The parser recognizes the bonus and onboard credit by their contents.
- Offer capitalization is normalized so identical offers merge. Itinerary names are kept as printed, including cut-off and misspelled ones.
- Destinations come only from the itinerary name. Names that don't state a region, such as "Caribbean Getaway Cruise", are "Other / unclassified".
- New ships need an entry in `src/lib/classify.ts`. Until then they appear under the "Other" class.
