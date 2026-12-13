"""Compare the same named areas each month using values from the reviewed event."""
from html import escape
import json
from urllib.parse import quote


def render_felt(stage, base):
    data = json.loads((stage / 'data/edition.json').read_text())
    towns = {'Sechelt', 'Gibsons', 'Vancouver', 'Victoria', 'Nanaimo', 'Powell River', 'Squamish', 'Walnut Grove'}
    rows = sorted((r for r in data['areas'] if r['city'] in towns and 'British Columbia' in r['area']),
                  key=lambda r: r['distance'])
    if not rows:
        raise ValueError('No named BC comparison areas in the event edition')
    peak = max(r['reports'] for r in rows)
    top = max(5, max(r['intensity'] for r in rows))
    bars = []
    for r in rows:
        city = escape(r['city'])
        flag = ' · flagged by USGS' if r['suspect'] else ''
        bars.append(f'''<div class="pair">
<div><a href="../?area={quote(r['city'])}#shaking">{city}</a><small>{r['distance']} km away{flag}</small></div>
<div>CDI {r['intensity']:.1f}<span class="meter cdi"><i style="width:{100*r['intensity']/top:.3f}%"></i></span></div>
<div>{r['reports']:,} responses<span class="meter"><i style="width:{100*r['reports']/peak:.3f}%"></i></span></div></div>''')
    strong = max(rows, key=lambda r:r['intensity'])
    many = max(rows, key=lambda r:r['reports'])
    title = 'How strongly did BC communities feel the Sunshine Coast earthquake?'
    summary = (f"On February 21, 2025, {strong['city']} had the highest reported intensity among these places "
               f"(CDI {strong['intensity']:.1f}). {many['city']} supplied the most responses ({many['reports']:,}).")
    folder = stage / 'felt'
    folder.mkdir()
    (folder / 'index.html').write_text(f'''<!doctype html>
<html lang="en-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title} · Quake Echo</title><meta name="description" content="{escape(summary)}">
<link rel="canonical" href="{base}felt/"><meta name="theme-color" content="#20284c"><link rel="icon" type="image/svg+xml" href="../echo.svg"><link rel="stylesheet" href="../style.css"></head>
<body><header><a href="../">Quake Echo</a><a href="../choir/">Listen</a><a href="../community/">Community histories</a></header>
<main><p class="eyebrow">Sunshine Coast · February 21, 2025</p><h1><img class="mark" src="../echo.svg" alt="" width="72" height="72">{title}</h1>
<p class="lead">{escape(summary)}</p>
<p>The places run from nearest to farthest from the epicentre. Choose a name to locate it on the interactive chart.</p>
<div class="compare">{''.join(bars)}</div>
<p>The orange bars show community decimal intensity (CDI) on a shared axis from 0 to {top:g}. Higher values indicate stronger reported shaking. The green bars count submissions, from 0 to {peak:,}. Each column uses its own units.</p>
<p>These are selected BC localities. Voluntary responses depend on population and participation. An area average can hide variation in what individuals felt.</p>
<p><a href="../#shaking">Explore all {data['count']} published areas by distance</a> · <a href="{escape(data['areaSource'])}">USGS community data</a> · Retrieved {escape(data['retrieved'])}</p></main></body></html>''')
