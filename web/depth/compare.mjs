const fold = text => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
  .replaceAll('ð', 'd').replaceAll('þ', 'th');

export function indexEvents(rows, regional = false) {
  return rows.filter(r => Number.isFinite(r[5]) && r[5] >= 0).map(r => {
    const [id, utc, lat, lon, mag, depth] = r;
    const place = id === 'us7000pfbs' ? 'Sunshine Coast · ' + r[7] :
      r[7] === 'SISZ' ? 'South Iceland Seismic Zone (SISZ)' : r[7] || lat + ', ' + lon;
    return {id, utc, lat, lon, mag, depth, place,
      scale: regional ? '' : r[6],
      query: fold([place, utc.slice(0, 10), id].join(' '))};
  });
}

export function search(events, term) {
  const words = fold(term).trim().split(/\s+/).filter(Boolean);
  return words.length ? events.filter(event => words.every(w => event.query.includes(w))) : events;
}

// Compare published values at hundredth precision so equal gaps tie even in binary floats.
const gap = (a, b) => Math.abs(Math.round(a.mag * 100) - Math.round(b.mag * 100));
export function rank(events, target) {
  if (!target || !events.length) return {sorted: [], ties: []};
  // Input is newest first. Stable sorting retains that order for ties.
  const sorted = [...events].sort((a, b) => gap(a, target) - gap(b, target));
  const best = gap(sorted[0], target);
  return {sorted, ties: sorted.filter(r => gap(r, target) === best)};
}

export function extreme(ties, mode) {
  return ties.reduce((best, row) => {
    if (mode === 'shallow' && row.depth < best.depth) return row;
    if (mode === 'deep' && row.depth > best.depth) return row;
    return best;
  });
}

export function depthScale(left, right) {
  const high = Math.max(left.depth, right.depth, 1);
  const step = 10 ** Math.floor(Math.log10(high / 4));
  const interval = [1, 2, 2.5, 5, 10].find(i => i * 4 * step >= high) * step;
  return Array.from({length:5}, (_, i) => +(i * interval).toFixed(3));
}

export function csv(pairs) {
  const header = ['agency','archive_checked_utc','id','event_utc','location','latitude','longitude',
    'reported_magnitude','magnitude_type','depth_km','source','credit'];
  const rows = pairs.map(({record:r, agency, date, source, credit}) =>
    [agency, date, r.id, r.utc, r.place, r.lat, r.lon, r.mag, r.scale, r.depth, source, credit]);
  function quote(value) {
    if (typeof value === 'number') return String(value);
    const safe = /^[\s]*[=+@-]/.test(value) ? "'" + value : value;
    return '"' + safe.replaceAll('"', '""') + '"';
  }
  return [header,...rows].map(row => row.map(quote).join(',')).join('\r\n') + '\r\n';
}
