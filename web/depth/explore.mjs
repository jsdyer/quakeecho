import {indexEvents, search, rank, extreme, depthScale, csv} from './compare.mjs';

const el = id => document.getElementById(id);
const number = value => value.toLocaleString('en-CA', {maximumFractionDigits:3});
const size = r => 'M ' + number(r.mag) + (r.scale && r.scale !== 'M' ? ' · ' + r.scale : '');
const date = r => r.utc.slice(0, 10);
const ids = {coast:'us7000pfbs', saint:'us2000j2is'};
const source = key => key === 'nz' ? 'New Zealand' : 'Iceland';
const pageSize = 50;

async function read(file) {
  const response = await fetch('../data/' + file + '.json');
  if (!response.ok) throw Error(file);
  return await response.json();
}

function mount(local, abroad) {
  const archives = {nz:indexEvents(abroad.nz), iceland:indexEvents(abroad.iceland)};
  const all = indexEvents(local.records, true);
  let first, second, candidates, ranked;
  const network = el('network');
  el('us-date').textContent = 'Checked ' + local.checked_at.slice(0,10) + '.';
  el('download-date').textContent = 'GeoNet and Icelandic Meteorological Office data downloaded ' +
    abroad.checked_at.slice(0,10) + ' UTC. Quake Echo checks both archives monthly.';

  function picker(key, select, results, chosen, pick) {
    const pos = Math.max(0, results.indexOf(chosen));
    const start = Math.floor(pos / pageSize) * pageSize;
    const end = Math.min(results.length, start + pageSize);
    const choices = results.slice(start, end);
    select.replaceChildren(...choices.map(r => new Option(
      date(r) + ' · M ' + r.mag + ' · ' + r.place + ' · ' + number(r.depth) + ' km', r.id)));
    if (chosen) select.value = chosen.id;
    else select.add(new Option('No matches', ''));
    select.disabled = !chosen;
    select.onchange = () => pick(choices[select.selectedIndex]);
    el('count-' + key).textContent = !results.length ? '0 events' :
      number(start + 1) + '–' + number(end) + ' of ' + number(results.length);
    el('prev-' + key).disabled = !start;
    el('next-' + key).disabled = end >= results.length;
    el('prev-' + key).onclick = () => pick(results[start - pageSize]);
    el('next-' + key).onclick = () => pick(results[end]);
  }

  function draw() {
    picker('a', el('event'), candidates, first, chooseFirst);
    picker('b', el('peer'), ranked.sorted, second, chooseSecond);
    el('pair').hidden = el('matches').hidden = !second;
    const name = source(network.value);
    if (!second) {
      el('found').textContent = !first ? 'No regional events match. Try a different place or date.' :
        'No matching events in ' + name + '. Try another place or date.';
      if (location.hash) history.replaceState(null, '', location.pathname + location.search);
      return;
    }
    const ties = ranked.ties;
    const gap = Math.abs(first.mag - second.mag);
    const minGap = Math.abs(first.mag - ties[0].mag);
    const tied = ties.includes(second);
    const count = number(ties.length) + ' ' + (network.value === 'nz' ? 'GeoNet' : 'Icelandic');
    el('found').textContent = !tied ? 'Your chosen pair differs by ' + number(gap) + ' in magnitude.' :
      minGap < 0.0001 ? count + (ties.length === 1 ? ' event matches' : ' events match') +
        ' the reported magnitude of ' + number(first.mag) + '.' :
      'Closest available magnitude in this selection differs by ' + number(minGap) + '.';
    for (const key of ['recent', 'shallow', 'deep']) {
      const target = extreme(ties,key);
      el(key).disabled = ties.length === 1 && target === second;
      el(key).onclick = () => chooseSecond(target);
    }
    const delta = second.depth - first.depth;
    el('difference').textContent = !delta ? 'Both have the same reported depth.' :
      'The ' + name + ' event was ' + number(Math.abs(delta)) + ' km ' + (delta > 0 ? 'deeper.' : 'shallower.');
    for (const [letter, r] of [['a', first], ['b', second]]) {
      el(letter + '-place').textContent = r.place;
      el(letter + '-size').textContent = size(r);
      el(letter + '-depth').textContent = number(r.depth) + ' km';
      el(letter + '-time').textContent = r.utc.slice(0,19).replace('T',' ') + ' UTC';
      el(letter + '-coords').textContent = r.lat + '°, ' + r.lon + '°';
    }
    const ticks = depthScale(first, second);
    const percent = depth => 100 * depth / ticks.at(-1) + '%';
    el('ticks').replaceChildren(...ticks.map(t => {
      const line = document.createElement('div'), label = document.createElement('span');
      line.style.top = percent(t);
      label.textContent = number(t) + ' km';
      line.append(label);
      return line;
    }));
    el('left').style.height = percent(first.depth);
    el('right').style.height = percent(second.depth);
    const nz = network.value === 'nz';
    el('a-source').href = 'https://earthquake.usgs.gov/earthquakes/eventpage/' + encodeURIComponent(first.id);
    el('b-source').href = nz ? 'https://www.geonet.org.nz/earthquake/' + encodeURIComponent(second.id) :
      abroad.epos[second.place.startsWith('South Iceland') ? 'SISZ' : second.place];
    el('b-source').textContent = nz ? 'GeoNet event' : 'Iceland bulletin (JSON)';
    el('b-json').hidden = !nz;
    if (nz) el('b-json').href = 'https://api.geonet.org.nz/quake/' + encodeURIComponent(second.id);
    else el('b-json').removeAttribute('href');
    el('method').textContent = (first.id === ids.coast ?
      'The Sunshine Coast chart also shows Earthquakes Canada’s separate depth estimate. ' : '') +
      (nz ? 'GeoNet and USGS use several magnitude types.' :
        'Iceland’s reviewed bulletin covers selected areas in 2016–2019. Its largest magnitudes are still under review.') +
      ' Use the reported sizes as a rough match.';
    const hash = new URLSearchParams({event:first.id, network:network.value, match:second.id});
    history.replaceState(null, '', '#' + hash);
    el('share').href = location.href;
    const text = csv([
      {record:first, agency:'USGS', date:local.checked_at, source:el('a-source').href, credit:'USGS ComCat'},
      {record:second, agency:nz ? 'GeoNet' : 'Icelandic Meteorological Office', date:abroad.checked_at,
       source:el('b-source').href, credit:nz ?
       'GeoNet and sponsors NHC, Earth Sciences NZ, LINZ, NEMA and MBIE. https://doi.org/10.21420/0S8P-TZ38' :
       'EPOS Iceland. Depth converted to km. https://creativecommons.org/licenses/by/4.0/'}
    ]);
    el('csv').href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(text);
  }

  function chooseSecond(row) {
    second = row;
    draw();
  }

  function chooseFirst(row, matchId) {
    first = row;
    ranked = rank(search(archives[network.value], el('filter').value), first);
    const chosen = matchId && ranked.sorted.find(r => r.id === matchId);
    if (!first || !ranked.sorted.length) el('custom').open = true;
    chooseSecond(chosen || ranked.sorted[0]);
    el('state').hidden = true;
    return chosen;
  }

  function describe() {
    const nz = network.value === 'nz';
    el('filter').placeholder = nz ? 'Place or date, e.g. Kaikoura' : 'Volcanic area or date, e.g. Katla';
    el('range').textContent = 'Regional events run newest first. The second list starts with the closest magnitude. ' +
      (nz ? 'GeoNet covers 2016 onward.' : 'Iceland’s bulletin covers six areas in 2016–2019 only.');
  }

  function reset(id, region, matchId) {
    network.value = region;
    el('anchor').value = el('filter').value = '';
    candidates = all;
    describe();
    const chosen = all.find(r => r.id === id);
    const peer = chooseFirst(chosen || all[0], matchId);
    if (!chosen || (matchId && !peer)) {
      el('state').textContent = 'An event is missing from this edition. Check the alternative pair shown below.';
      el('state').hidden = false;
    }
  }

  function restore() {
    const params = new URLSearchParams(location.hash.slice(1));
    reset(params.get('event') || ids.coast, params.get('network') === 'iceland' ? 'iceland' : 'nz', params.get('match'));
  }

  el('anchor').oninput = () => {
    candidates = search(all, el('anchor').value);
    chooseFirst(candidates[0]);
  };
  el('filter').oninput = () => chooseFirst(first);
  network.onchange = () => {
    el('filter').value = '';
    describe();
    chooseFirst(first);
  };
  el('coast').onclick = () => { el('custom').open = false; reset(ids.coast, 'nz'); };
  el('saint').onclick = () => { el('custom').open = false; reset(ids.saint, 'iceland'); };
  el('surprise').onclick = () => {
    const nearby = all.filter(r => r.place.includes('Canada') &&
      (network.value === 'nz' || r.mag <= 3.5));
    if (nearby.length) reset(nearby[Math.floor(Math.random()*nearby.length)].id, network.value);
  };
  window.addEventListener('hashchange',restore);
  restore();
  el('explorer').hidden = false;
}

Promise.all([read('community'),read('depth')]).then(([local, abroad]) => mount(local, abroad)).catch(() => {
  el('state').textContent = 'Could not load this comparison. Reload the page to try again or use the source links below.';
  el('state').hidden = false;
});
