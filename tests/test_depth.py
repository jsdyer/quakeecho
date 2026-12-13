import json
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from depth_catalog import geonet, ordered, bulletin, geonet_url, bulletin_url

HEADER = b'#EventID | Time | Latitude | Longitude | Depth/km | Author | Catalog | Contributor | ContributorID | MagType | Magnitude | MagAuthor | EventLocationName | EventType\n'
LINE = b'2021p180496|2021-03-08T18:48:17|-33.606|179.682|300.0|GNS|GNS|GNS|2021p180496|mB|4.8|GNS|460 km north of Te Araroa|earthquake\n'


class DepthTests(unittest.TestCase):
    def test_date_windows_and_bounds(self):
        event, = geonet(HEADER + LINE, 2020)
        self.assertEqual(event[4:7], [4.8, 300, 'mB'])
        with self.assertRaises(ValueError):
            ordered([event, event])
        self.assertIn('endtime=2022-01-01', geonet_url(2020, 2026))
        self.assertNotIn('endtime=', geonet_url(2026, 2026))
        boundary = LINE.replace(b'2021-03-08T18:48:17', b'2022-01-01T00:00:00')
        self.assertEqual(list(geonet(HEADER+boundary, 2020)), [])
        with self.assertRaises(ValueError):
            list(geonet(HEADER+LINE.replace(b'-33.606', b'33.606'), 2020))

    def test_iceland_units_and_magnitude_type(self):
        item = dict(time='2017-01-02T00:00:00Z', agency_id='imo', latitude=64, longitude=-18,
                    depth_m=1500, depth_uncertainty=700, mag_ml=2.71, mag_mw=3.12)
        row, = bulletin(json.dumps([item]), 'Katla')
        self.assertEqual(row[4:8], [3.12, 1.5, 'Mw', 'Katla'])
        self.assertIn('volcano=Katla', bulletin_url('Katla'))
        for bad in [dict(mag_mw=0),dict(depth_m=-1),dict(time='2024-01-01T00:00:00Z')]:
            with self.assertRaises(ValueError):
                list(bulletin(json.dumps([{**item, **bad}]), 'Katla'))

    def test_snapshot_and_selected_pairs(self):
        data = json.loads((ROOT / 'web/data/depth.json').read_text())
        self.assertEqual(data['count'], len(data['nz']) + len(data['iceland']))
        for region in ['nz','iceland']:
            self.assertEqual(ordered(data[region]), data[region])
            self.assertTrue(all(len(r) == len(data['fields']) for r in data[region]))
        self.assertEqual({r[7] for r in data['iceland']}, set(data['epos']))
        self.assertTrue(any(r[4] == 4.8 for r in data['nz']))
        self.assertTrue(any(r[4] == 3.4 for r in data['iceland']))
