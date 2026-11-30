"""Refresh the bounded USGS earthquake catalogue used by the community explorer."""
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timezone
import json
from math import isfinite
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen

SOURCE = 'https://earthquake.usgs.gov/fdsnws/event/1/query'
DATA = Path(__file__).resolve().parents[1] / 'web/data/community.json'
START = 2016
BOUNDS = dict(minlatitude=41, maxlatitude=84, minlongitude=-142, maxlongitude=-50)
FIELDS = ['id', 'time', 'latitude', 'longitude', 'magnitude', 'depth_km', 'felt', 'place']


def fetch_year(year, through):
    end = min(through, datetime(year + 1, 1, 1, tzinfo=timezone.utc))
    query = dict(**BOUNDS, format='geojson', eventtype='earthquake', minmagnitude=3,
                 starttime=f'{year}-01-01', endtime=end.isoformat(), limit=20000)
    request = Request(SOURCE + '?' + urlencode(query), headers={'User-Agent': 'CoolCode Quake Echo (https://coolcode.ca/quakeecho/)'})
    with urlopen(request, timeout=90) as response:
        events = json.load(response)['features']
    if len(events) >= 20000 or (not events and through.date() != date(year, 1, 1)):
        raise ValueError(f'Check USGS coverage for {year}: {len(events)} events')
    rows = []
    for event in events:
        p = event['properties']
        lon, lat, depth = event['geometry']['coordinates']
        time = datetime.fromtimestamp(p['time'] / 1000, timezone.utc)
        if time.year != year:  # Adjacent queries include both boundaries.
            continue
        if not all(isfinite(n) for n in (lon, lat, depth, p['mag'])) or p['mag'] < 3:
            raise ValueError('Invalid event coordinates or magnitude')
        rows.append([event['id'], time.isoformat(timespec='seconds'), lat, lon, p['mag'], depth, p['felt'], p['place'] or ''])
    return rows


def main():
    checked = datetime.now(timezone.utc).replace(microsecond=0)
    with ThreadPoolExecutor(max_workers=3) as pool:
        groups = pool.map(lambda y: fetch_year(y, checked), range(START, checked.year + 1))
        records = sorted((row for group in groups for row in group), key=lambda row: (row[1], row[0]), reverse=True)
    if len({r[0] for r in records}) != len(records):
        raise ValueError('Duplicate USGS event ID')
    data = dict(source=SOURCE, checked_at=checked.isoformat(), start=f'{START}-01-01', bounds=BOUNDS,
                minimum_magnitude=3, count=len(records), fields=FIELDS, records=records)
    next_file = DATA.with_suffix('.tmp')
    next_file.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n')
    next_file.replace(DATA)
    print(f'Saved {len(records):,} events through {checked.date()}')


if __name__ == '__main__':
    main()
