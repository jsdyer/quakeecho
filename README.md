# Quake Echo

Compare agency estimates of the same Sunshine Coast earthquake and explore where people reported feeling it. [Open Quake Echo](https://coolcode.ca/quakeecho/).

<!-- coolcode:guide -->
Select Sechelt and Vancouver on the shaking chart. Height shows reported intensity, distance runs left to right and circle size shows responses. Choose Highest CDI, Most responses or Nearest to highlight a matching circle. Ties follow the selected sort order. Search Canadian reports by community, such as Walnut Grove. USGS supplies Canadian locality names without postal codes. For U.S. reports, try Point Roberts or its ZIP code 98281. Compare the same towns in the side-by-side chart, then select a year in a community history to see that year’s largest magnitude and individual events.
For a regional history, choose a community or enter coordinates, a radius and a minimum magnitude. The USGS snapshot covers magnitude 3 and above from January 2016. Community distance measures epicentral distance. A partial-coverage message appears when any part of the search circle crosses the downloaded rectangle. An absent felt-report total means USGS supplied no count.
Choose Compare depths to match the Sunshine Coast earthquake with a New Zealand quake of similar magnitude. Try the deepest match, then switch to Saint John and Iceland. You can start from any community event with a non-negative depth or filter either list by place or date. Each pair has a share link and source records. The archives cover different regions and periods, so use them for individual comparisons.
Choose Listen to hear the Sunshine Coast earthquake at five BC stations. Select Load station recordings, then play all stations or solo one. Use Rise and Peak to move the shared clock, then switch to the Orcas Island earthquake to see how the order changes.
<!-- /coolcode:guide -->

## Compare two reporting areas

Use the arrows to move through reports in the current sort order. Pin one area, then choose a second circle or search for another community. A pinned reading remains available when filters exclude it. **Link to comparison** opens those two published areas with the standard filters. The link includes the public area labels and any selected U.S. ZIP, and omits the typed search. Reset chart clears the pin. The coastal illustration is decorative. For recorded waveforms use Listen.

## Compare station recordings

[Try Vancouver and Tofino in stereo](https://coolcode.ca/quakeecho/choir/#event=coast&pair=QEPB,TOFB&speed=8). Load the recordings, then play from the first rise. Choose any two complete recordings and swap ears while the audio plays. The pink and blue channel labels identify the traces even when listening through a single speaker. The clock remains aligned to the event, while the player reports the measured gap and the shorter gap you hear. Rise means a local threshold crossing. A station can peak before another station despite crossing its own threshold later. Interpret the displayed hundredths as the sampling interval, without inferring a precise wave arrival or speed. This uses the same single archive request. The shared URL fragment includes the two station codes.

## Data and interpretation

This reviewed cross-border case pairs the [Canadian archival bulletin](https://earthquakescanada.nrcan.gc.ca/recent/2025/20250221.2126/index-en.php) for the Sunshine Coast event of February 21, 2025 with [USGS event us7000pfbs](https://earthquake.usgs.gov/earthquakes/eventpage/us7000pfbs). The importer validates their origin times, reads the Canadian magnitude, type and depth, and displays the preferred USGS solution. Each currently published USGS origin and the DYFI public-response product carries its own update timestamp. The generic footer date in the Canadian bulletin does not date its solution. The USGS community table groups voluntary responses by Canadian locality or U.S. ZIP code. CDI describes reported effects, while magnitude estimates source size. Coverage and self-selection affect the distribution. Rechecking this reviewed event can pick up revisions. An additional event requires an individually verified match.

## Listening to station recordings

[Listen to the earthquake](https://coolcode.ca/quakeecho/choir/) uses the February 21, 2025 Sunshine Coast bulletin above and [USGS event uw62078906](https://earthquake.usgs.gov/earthquakes/eventpage/uw62078906) near Orcas Island, March 3, 2025. Event origins are rounded to seconds. For each, the browser requests only the 120 seconds starting 11 seconds before the origin. Fixed distances are great-circle calculations from each published epicentre to the station, rounded to kilometres. The [station service](https://earthquakescanada.nrcan.gc.ca/fdsnws/station/1/) provided station locations. Event windows and coverage checked December 13, 2026.

Natural Resources Canada (1975). [Canadian National Seismograph Network](https://doi.org/10.7914/SN/CN) [Dataset]. International Federation of Digital Seismograph Networks. [Archive service](https://earthquakescanada.nrcan.gc.ca/fdsnws/dataselect/1/) · [Request guidelines](https://earthquakescanada.nrcan.gc.ca/stndon/NWFA-ANFO/usage-en.php) · [Distribution policy](https://earthquakescanada.nrcan.gc.ca/stndon/NWFA-ANFO/dist_policy-en.php).

The Listen tab makes one visitor-initiated request to the NRCan FDSN dataselect API per event per page session. The browser sends an event time window, channel HHZ and five station codes. It holds recordings in memory and uses a local request timestamp to space requests at least 5.5 seconds apart. No waveform, recording or derived audio is stored on the site, in the tests or in a shared link. This view requires a working connection to NRCan. Links can contain a case, solo station, speed and playback position.

The browser decodes big-endian miniSEED 2 Steim-2 blocks and checks the reverse integration constant. Each complete stream is aligned by UTC timestamp at 100 samples per second. Gaps and overlaps disqualify a trace. At least two stations are required. A first-order DC blocker (pole exp(−2π/100), approximately 1 Hz cutoff) attenuates drift. The first absolute sample to exceed 12 times pre-event RMS after the origin is marked as a rise. Background spans −10 s inclusive to −1 s exclusive. Use this threshold for exploration only. An official seismic phase pick requires separate analysis. A second marker shows the largest absolute filtered sample. Peak scaling is independent for each station. The sound is the accelerated sensor signal, with equal weights for a mix. It cannot be used to compare shaking intensities. Unit tests use generated packet patterns. A separate release check compared every raw sample in the ten 120-second windows to ObsPy 1.5.2.

## Reading the charts

The [interactive chart](https://coolcode.ca/quakeecho/) starts within 150 km. Choose all distances or search a locality to include farther areas. The country filter applies alongside the distance and response filters. Searching a name opens all distances. Reset restores both countries and highlights Sechelt. Select a circle, use the area menu for overlapping points, or expand the exact values. Circle area scales with response count above a small visibility floor. Changing the minimum count keeps the scale fixed. The selected area and the whole-event response total have different denominators.

The [BC comparison](https://coolcode.ca/quakeecho/felt/) orders eight selected communities by distance. Its two columns use separate scales. The depth graphic uses a shared surface and depth scale for the two agency solutions. The [community charts](https://coolcode.ca/quakeecho/community/) count all matching catalogue events by UTC year before table pagination. A zero means no matches in the snapshot. The asterisk marks the last year, which can be incomplete.

## Comparing depths across catalogues

[Compare depths](https://coolcode.ca/quakeecho/depth/) starts with the USGS solution for the Sunshine Coast event. USGS can assign a standard depth to a poorly constrained earthquake. The main tab shows the separate Canadian estimate. The regional catalogue includes nearby US and offshore events. The comparison uses reported depths at or below the reference surface. Negative-depth rows remain in the community search.

- [GeoNet Aotearoa New Zealand Earthquake Catalogue](https://doi.org/10.21420/0S8P-TZ38) via the [FDSN event API](https://www.geonet.org.nz/data/access/FDSN). We acknowledge GeoNet and its sponsors NHC, Earth Sciences NZ, LINZ, NEMA and MBIE. See the [GeoNet policy](https://www.geonet.org.nz/policy). We select earthquakes of magnitude 3+ since 2016 in 33–49° S, 165–180° E, including offshore locations. Two-year requests stay within the 10,000-record limit. The general GeoNet recent list is capped at 100.
- [Icelandic Meteorological Office via EPOS Iceland](https://api.vedur.is/epos/) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · [conditions](https://en.vedur.is/about-imo/the-web/conditions). We select Mw 3+ in the 2016–2019 reviewed bulletin for Askja, Bárðarbunga, Katla, Öræfajökull, Torfajökull and the South Iceland Seismic Zone. Depths are converted from metres to kilometres. Magnitudes of larger events are under review. The download date and source queries are in the comparison and its saved data.

The closest match minimizes the absolute magnitude difference within the filtered archive. Default ties favour the newest event. Shallowest and deepest stay within the same tied group. A visitor may select any pair. Magnitude scales and depth reference surfaces differ across networks. The comparison cannot establish relative hazard or shaking at the surface.

`python scripts/depth_catalog.py` fetches both public sources and checks the records before replacing `web/data/depth.json`. Monthly refresh runs the same collector. The regular build is offline. Shared links use event identifiers in a URL fragment and omit typed searches.

## Reproducing the edition

Install lxml to parse the bulletin table. Run `python3 scripts/refresh.py` from the repository. The monthly GitHub Action checks the sources, validates the offline build and publishes changes. A failed retrieval leaves the previous release available. The retrieval date is separate from the observation period. The catalogue uses the bundled edition. Listen loads the selected event directly from NRCan on request. Visitor selections are not uploaded.

Run `node --test tests/*.test.mjs`, `python3 -m unittest discover -s tests` and `python3 scripts/build.py`. Serve `dist/` to preview the standalone site. The Pages workflow also exercises the main interaction and responsive layout in Chromium.

<!-- schedule-reliability -->
## Schedule reliability

GitHub Actions schedules refreshes through [refresh.yml](.github/workflows/refresh.yml). GitHub can disable public schedules after 60 days of inactivity. The weekly [schedule guard](.github/workflows/schedule-guard.yml) asks GitHub to keep the listed workflows and the guard itself enabled. It can restore workflows disabled for inactivity, respects manual disables and never collects data.

The [CoolCode VPS watchdog](https://github.com/jsdyer/jsdyer.github.io/tree/main/services/refresh-watchdog) checks the central registry every five minutes. With GitHub App access, it can request an overdue run through GitHub Actions after a grace period. A dispatch alone does not confirm publication. Compare the [run history](https://github.com/jsdyer/quakeecho/actions) with the published timestamps in the [target list](https://github.com/jsdyer/jsdyer.github.io/blob/main/services/refresh-watchdog/targets.json).
<!-- /schedule-reliability -->

Run `python scripts/community_catalog.py` for the monthly USGS snapshot and `python scripts/build.py` to regenerate all community results and their sitemap.

Each page shares its own canonical URL, title and description. The two preview images are dated examples captured from the real charts. Community pages use a labelled Langley example. To update the images, serve the built site at `http://127.0.0.1:8000/`, run `python scripts/previews.py` with the browser test dependencies installed, inspect the PNGs, then rebuild.
