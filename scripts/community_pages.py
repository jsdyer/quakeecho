"""Render community results from the same records and distance model as the browser."""
import json
from html import escape
from collections import Counter
from felt_pages import render_felt
from math import asin, cos, radians, sin, sqrt
from pathlib import Path
from urllib.parse import quote

PLACES = {
    'langley': ('Langley, BC', 49.104, -122.661),
    'halifax': ('Halifax, NS', 44.648, -63.575),
    'whitehorse': ('Whitehorse, YT', 60.721, -135.057),
    'ottawa': ('Ottawa, ON', 45.422, -75.697),
    'quebec-city': ('Québec City, QC', 46.813, -71.208),
    'tofino': ('Tofino, BC', 49.153, -125.907),
}
BASE = 'https://coolcode.ca/quakeecho/'
RADIUS = 250


def distance(lat, lon, y, x):
    a = sin(radians(y-lat)/2)**2 + cos(radians(lat))*cos(radians(y))*sin(radians(x-lon)/2)**2
    return 12742 * asin(sqrt(min(a, 1)))


def table_row(event, km):
    ident, utc, _, _, mag, depth, felt, place = event
    link = 'https://earthquake.usgs.gov/earthquakes/eventpage/' + quote(ident, safe='')
    return (f'<tr><td><a href="{link}">{utc[:10]}</a></td><td>{mag:g}</td><td>{km:.0f}</td>'
            f'<td>{depth:g}</td><td>{felt if felt is not None else "Unreported"}</td><td>{escape(place)}</td></tr>')


def render(stage):
    data = json.loads((stage/'data/community.json').read_text())
    summary = {key: data[key] for key in ['checked_at', 'count', 'start', 'minimum_magnitude', 'bounds']}
    (stage / "data/community-status.json").write_text(json.dumps(summary, indent=2) + "\n")
    through = data['checked_at'][:10]
    render_felt(stage, BASE)
    routes = ['community/'] + ['community/'+k+'/' for k in PLACES]
    for route in routes:
        root = '../' * route.count('/')
        nav = ' · '.join(f'<a href="{root}community/{key}/">{escape(p[0])}</a>' for key,p in PLACES.items())
        key = route.split('/')[1] or 'langley'
        place, lat, lon = PLACES[key]
        selected = [(r, distance(lat, lon, r[2], r[3])) for r in data['records']]
        selected = [(r, d) for r,d in selected if d <= RADIUS]
        title = f'Earthquake history near {place}' if route != 'community/' else 'Earthquake history near Canadian communities'
        summary = f'Chart annual counts for {len(selected):,} USGS earthquakes of magnitude 3 or higher within 250 km of {place} from January 2016 through {through}.'
        counts = Counter(row[1][:4] for row, _ in selected)
        years = range(int(data['start'][:4]), int(through[:4])+1)
        annual = ', '.join(f'{year} ({counts[str(year)]})' for year in years)
        static_rows = ''.join(table_row(r,d) for r,d in selected[:20])
        page = f'''<!doctype html><html lang="en-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{escape(title)} · CoolCode</title><meta name="description" content="{escape(summary)}"><link rel="canonical" href="{BASE}{route}">
<meta name="theme-color" content="#20284c"><link rel="icon" type="image/svg+xml" href="{root}echo.svg"><link rel="stylesheet" href="{root}style.css"><script type="module" src="{root}community/search.mjs"></script></head>
<body><header><a href="{root}">Quake Echo</a><a href="https://coolcode.ca/">CoolCode.ca</a></header><main><h1><img class="mark" src="{root}echo.svg" alt="" width="72" height="72">{escape(title)}</h1>
<p><a href="{root}depth/">Compare depths with New Zealand or Iceland</a> · <a href="{root}choir/">Listen to the earthquake</a></p><p class="lead">{escape(summary)}</p><p data-coolcode-commitments><small>No CoolCode account · No ads · Searches stay on this device</small></p><nav aria-label="Saved communities">{nav}</nav>
<h2>Find events near a point</h2><form class="controls"><label>Latitude<input name="lat" type="number" step="any" min="{data['bounds']['minlatitude']}" max="{data['bounds']['maxlatitude']}" value="{lat}" required></label>
<label>Longitude<input name="lon" type="number" step="any" min="{data['bounds']['minlongitude']}" max="{data['bounds']['maxlongitude']}" value="{lon}" required></label>
<label>Radius in km<input name="radius" type="number" step="1" min="1" max="1000" value="250" required></label>
<label>Minimum magnitude<input name="mag" type="number" step="0.1" min="3" max="10" value="3" required></label><button>Search catalogue</button></form>
<p id="coverage" aria-live="polite"></p>
<section class="annual"><h2>How many earthquakes each year?</h2>
<p id="annual-summary">{escape(summary)}</p><p>Select a year to see its largest magnitude and browse its events below. Bar height shows the number of matching earthquakes in each UTC year.</p>
<div id="years" class="year-grid">{annual}</div><p class="note">* The final year runs through the catalogue check on {through}. Counts include only events in this snapshot.</p>
<button type="button" id="all-years">All years</button><p id="year-detail" aria-live="polite"></p></section>
<h2>Recent matching earthquakes</h2><p id="status" role="status">{len(selected):,} events. Showing the latest {min(20,len(selected))}.</p>
<div class="table"><table><thead><tr><th>UTC date</th><th>Magnitude</th><th>Distance (km)</th><th>Depth (km)</th><th>Felt reports</th><th>USGS location</th></tr></thead><tbody>{static_rows}</tbody></table></div>
<button type="button" hidden id="more">Show more events</button>
<h2>What the search covers</h2><p>Distances use the epicentre and the selected point. This monthly snapshot covers 41–84° N and 142–50° W, including adjoining US and offshore areas. A circle crossing those bounds has partial coverage. Smaller events and events absent from the USGS catalogue fall outside this search.</p>
<p>Felt reports are voluntary submissions for the whole event. An unreported count means the catalogue supplied no total. Compare reports for <a href="{root}">the February 2025 Sunshine Coast earthquake</a>.</p>
<p><a href="https://earthquake.usgs.gov/fdsnws/event/1/">USGS earthquake catalogue and documentation</a> · <a href="{root}data/community.json">Download the dated records</a></p></main><footer>Quake Echo · <a href="https://coolcode.ca/about/#our-commitments">How CoolCode works</a></footer></body></html>'''
        folder = stage / route
        folder.mkdir(parents=True, exist_ok=True)
        (folder/'index.html').write_text(page)
    (stage/'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+''.join(f'<url><loc>{BASE}{r}</loc></url>' for r in ['','felt/','depth/','choir/',*routes])+'</urlset>\n')
