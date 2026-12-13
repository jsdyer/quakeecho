"""International examples for individual earthquake depth comparisons."""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
import json
import re
from urllib.parse import urlencode

from source import DATA, fetch

GEONET = 'https://service.geonet.org.nz/fdsnws/event/1/query?'
EPOS = 'https://api.vedur.is/epos/seismic/bulletin?'
ZONES = ('Askja', 'Bárðarbunga', 'Katla', 'Öræfajökull', 'Torfajökull', 'SISZ')
FIELDS = ['id', 'utc', 'latitude', 'longitude', 'magnitude', 'depth_km',
          'magnitude_type', 'location']


def geonet_url(start, year):
    # The FDSN endpoint allows up to 10,000 events per request.
    dates = dict(starttime=f'{start}-01-01')
    if start + 2 <= year:
        dates['endtime'] = f'{start+2}-01-01'
    return GEONET + urlencode(dict(format='text', **dates, minmagnitude=3,
                                   eventtype='earthquake', minlatitude=-49,
                                   maxlatitude=-33, minlongitude=165, maxlongitude=180))


def geonet(raw, start):
    lines = raw.decode('utf-8-sig').splitlines()
    columns = [s.strip() for s in lines[0].split('|')]
    if (columns[:5] != ['#EventID', 'Time', 'Latitude', 'Longitude', 'Depth/km']
            or columns[9:] != ['MagType', 'Magnitude', 'MagAuthor', 'EventLocationName', 'EventType']
            or len(lines) > 10000):
        raise ValueError('Check the GeoNet table schema or split the date range')
    for line in lines[1:]:
        (key, time, lat, lon, depth, _, _, _, _, scale, magnitude, _, place, kind) = line.split('|')
        when = datetime.fromisoformat(time)
        if not start <= when.year < start + 2:
            if when == datetime(start + 2, 1, 1):
                continue  # Inclusive end boundary belongs to the next query.
            raise ValueError('Unexpected GeoNet date')
        lat, lon, depth, mag = map(float, (lat, lon, depth, magnitude))
        if not (re.fullmatch(r'\d{4}p\d+', key) and kind == 'earthquake' and scale and place
                and -49 <= lat <= -33 and 165 <= lon <= 180 and 3 <= mag <= 10 and 0 <= depth <= 800):
            raise ValueError('Unexpected GeoNet event')
        yield [key, time+'Z', lat, lon, mag, depth, scale, place]


def bulletin_url(zone):
    return EPOS + urlencode(dict(volcano=zone, start_time='2016-01-01T00:00:00',
                                 end_time='2020-01-01T00:00:00', min_magnitude=3))


def bulletin(raw, zone):
    items = json.loads(raw)
    if not isinstance(items, list) or not items:
        raise ValueError(f'Check EPOS results for {zone}')
    for event in items:
        stamp = event['time']
        when = datetime.fromisoformat(stamp)
        lat, lon = event['latitude'], event['longitude']
        mag, depth = event['mag_mw'], event['depth_m']
        if not (when.tzinfo == timezone.utc and 2016 <= when.year <= 2019 and event['agency_id'] == 'imo'
                and 62 <= lat <= 68 and -26 <= lon <= -11 and 3 <= mag <= 10
                and 0 <= depth <= 800000):
            raise ValueError('Check EPOS event or units')
        yield [when.strftime('%Y%m%dT%H%M%S%f'), stamp, lat, lon, mag, depth / 1000,
               'Mw', zone]


def ordered(rows):
    if len(set(r[0] for r in rows)) != len(rows):
        raise ValueError('Duplicate earthquake identifier')
    return sorted(rows, key=lambda r: r[1], reverse=True)


def collect():
    checked = datetime.now(timezone.utc).replace(microsecond=0)
    years = list(range(2016, checked.year+1, 2))
    urls = [geonet_url(start, checked.year) for start in years]
    regions = {zone: bulletin_url(zone) for zone in ZONES}
    with ThreadPoolExecutor(2) as pool:
        nz = ordered([row for raw, start in zip(pool.map(fetch, urls), years)
                      for row in geonet(raw, start)])
        ice = ordered([row for raw, zone in zip(pool.map(fetch, regions.values()), regions)
                       for row in bulletin(raw, zone)])
    if len(nz) < 18000 or len(ice) < 110 or not all(
            any(r[1].startswith(str(y)) for r in nz) for y in range(2016, checked.year)):
        raise ValueError('Check for truncated international catalogues')
    doc = dict(checked_at=checked.isoformat(), fields=FIELDS, geonet=urls, epos=regions,
               nz=nz, iceland=ice, count=len(nz)+len(ice))
    temp = DATA / 'depth.tmp'
    temp.write_text(json.dumps(doc, ensure_ascii=False, separators=(',', ':'), allow_nan=False) + '\n')
    temp.replace(DATA / 'depth.json')
    print(f'Saved {len(nz):,} GeoNet and {len(ice):,} EPOS events')


if __name__ == '__main__':
    collect()
