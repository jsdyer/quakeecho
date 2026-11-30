const form = document.querySelector('form');
const status = document.querySelector('#status');
const body = document.querySelector('tbody');
const more = document.querySelector('#more');
const radians = value => value * Math.PI / 180;
let records;
let result = [];
let showing = 0;

function kilometres(lat, lon, y, x) {
  const a = Math.sin(radians(y - lat) / 2) ** 2
    + Math.cos(radians(lat)) * Math.cos(radians(y)) * Math.sin(radians(x - lon) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1, a)));
}

function nextPage() {
  for (const {row, distance} of result.slice(showing, showing + 20)) {
    const tr = body.insertRow();
    const link = document.createElement('a');
    link.href = 'https://earthquake.usgs.gov/earthquakes/eventpage/' + encodeURIComponent(row[0]);
    link.textContent = row[1].slice(0, 10);
    tr.insertCell().append(link);
    for (const value of [row[4], Math.round(distance), row[5], row[6] ?? 'Unreported', row[7]]) {
      tr.insertCell().textContent = value;
    }
  }
  showing = Math.min(showing + 20, result.length);
  status.textContent = result.length.toLocaleString() + ' matching events. Showing ' + showing.toLocaleString() + '.';
  more.hidden = showing === result.length;
}

function search() {
  const inputs = new FormData(form);
  const [lat, lon, radius, magnitude] = ['lat', 'lon', 'radius', 'mag'].map(key => Number(inputs.get(key)));
  result = records.filter(row => row[4] >= magnitude)
    .map(row => ({row, distance: kilometres(lat, lon, row[2], row[3])}))
    .filter(match => match.distance <= radius);
  showing = 0;
  body.replaceChildren();
  nextPage();
}

async function loadAndSearch() {
  try {
    if (!records) {
      const response = await fetch(new URL('../data/community.json', import.meta.url));
      if (!response.ok) throw new Error('Snapshot unavailable');
      records = (await response.json()).records;
    }
    search();
  } catch {
    status.textContent = 'Could not load the full catalogue. The saved results remain available. Submit the search to retry.';
  }
}
form.addEventListener('submit', event => { event.preventDefault(); loadAndSearch(); });
more.addEventListener('click', nextPage);
loadAndSearch();
