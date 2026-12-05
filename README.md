# Quake Echo

Compare agency estimates of the same Sunshine Coast earthquake and explore where people reported feeling it. [Open Quake Echo](https://coolcode.ca/quakeecho/).

<!-- coolcode:guide -->
Select Sechelt and Vancouver on the shaking chart. Height shows reported intensity, distance runs left to right and circle size shows responses. Choose Highest CDI, Most responses or Nearest to highlight a matching circle. Ties follow the selected sort order. Search Canadian reports by community, such as Walnut Grove. USGS supplies Canadian locality names without postal codes. For U.S. reports, try Point Roberts or its ZIP code 98281. Compare the same towns in the side-by-side chart, then select a year in a community history to see that year’s largest magnitude and individual events.
For a regional history, choose a community or enter coordinates, a radius and a minimum magnitude. The USGS snapshot covers magnitude 3 and above from January 2016. Community distance measures epicentral distance. A partial-coverage message appears when any part of the search circle crosses the downloaded rectangle. An absent felt-report total means USGS supplied no count.
<!-- /coolcode:guide -->

## Data and interpretation

This reviewed cross-border case pairs the [Canadian archival bulletin](https://earthquakescanada.nrcan.gc.ca/recent/2025/20250221.2126/index-en.php) for the Sunshine Coast event of February 21, 2025 with [USGS event us7000pfbs](https://earthquake.usgs.gov/earthquakes/eventpage/us7000pfbs). The importer validates their origin times, reads the Canadian magnitude, type and depth, and displays the preferred USGS solution. Each currently published USGS origin and the DYFI public-response product carries its own update timestamp. The generic footer date in the Canadian bulletin does not date its solution. The USGS community table groups voluntary responses by Canadian locality or U.S. ZIP code. CDI describes reported effects, while magnitude estimates source size. Coverage and self-selection affect the distribution. Rechecking this reviewed event can pick up revisions. An additional event requires an individually verified match.

## Reading the charts

The [interactive chart](https://coolcode.ca/quakeecho/) starts within 150 km. Choose all distances or search a locality to include farther areas. The country filter applies alongside the distance and response filters. Searching a name opens all distances. Reset restores both countries and highlights Sechelt. Select a circle, use the area menu for overlapping points, or expand the exact values. Circle area scales with response count above a small visibility floor. Changing the minimum count keeps the scale fixed. The selected area and the whole-event response total have different denominators.

The [BC comparison](https://coolcode.ca/quakeecho/felt/) orders eight selected communities by distance. Its two columns use separate scales. The depth graphic uses a shared surface and depth scale for the two agency solutions. The [community charts](https://coolcode.ca/quakeecho/community/) count all matching catalogue events by UTC year before table pagination. A zero means no matches in the snapshot. The asterisk marks the last year, which can be incomplete.

## Reproducing the edition

Install lxml to parse the bulletin table. Run `python3 scripts/refresh.py` from the repository. The monthly GitHub Action checks the sources, validates the offline build and publishes changes. A failed retrieval leaves the previous release available. The retrieval date is separate from the observation period. Results are calculated locally in the browser from the bundled edition. Visitor selections are not uploaded.

Run `node --test tests/*.test.mjs`, `python3 -m unittest discover -s tests` and `python3 scripts/build.py`. Serve `dist/` to preview the standalone site. The Pages workflow also exercises the main interaction and responsive layout in Chromium.

<!-- schedule-reliability -->
## Schedule reliability

Public GitHub repositories can have scheduled workflows disabled after 60 days of inactivity. A separate weekly [schedule guard](.github/workflows/schedule-guard.yml) calls GitHub's enable-workflow API for an explicit list of refresh workflows and itself. It can restore workflows disabled for inactivity, preserves manually disabled workflows, and runs independently of collection failures.

This is an interim mitigation, not a scheduling guarantee: GitHub does not document active-workflow renewal as a permanent exemption, and scheduled runs can be delayed or dropped. A scheduler on our own Linux server is the planned independent trigger. The guard does not collect data, create dummy commits, or change source/check timestamps; successful collection and published data freshness still need monitoring.
<!-- /schedule-reliability -->

Run `python scripts/community_catalog.py` for the monthly USGS snapshot and `python scripts/build.py` to regenerate all community results and their sitemap.

Each page shares its own canonical URL, title and description. The two preview images are dated examples captured from the real charts. Community pages use a labelled Langley example. To update the images, serve the built site at `http://127.0.0.1:8000/`, run `python scripts/previews.py` with the browser test dependencies installed, inspect the PNGs, then rebuild.
