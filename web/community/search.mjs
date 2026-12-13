import {withinCoverage} from './coverage.mjs';
import {annualCounts} from '../model.mjs';
const form = document.querySelector('form');
const status = document.querySelector('#status');
const body = document.querySelector('tbody');
const more = document.querySelector('#more');
const radians = value => value * Math.PI / 180;
let catalogue;
let result = [], matches = [];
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
    tr.insertCell().textContent = row[4];
    tr.insertCell().textContent = Math.round(distance);
    const depth = tr.insertCell();
    depth.textContent = row[5];
    if (row[5] >= 0) {
      // Resolve from the module, including on nested community pages.
      const compare = document.createElement('a');
      compare.href = new URL('../depth/#event=' + encodeURIComponent(row[0]), import.meta.url);
      compare.textContent = 'Compare';
      compare.setAttribute('aria-label', 'Compare depth for ' + row[7] + ' on ' + row[1].slice(0, 10));
      depth.append(' · ', compare);
    }
    tr.insertCell().textContent = row[6] ?? 'Unreported';
    tr.insertCell().textContent = row[7];
  }
  showing = Math.min(showing + 20, result.length);
  status.textContent = result.length.toLocaleString() + ' matching events. Showing ' + showing.toLocaleString() + '.';
  more.hidden = showing === result.length;
}

function search() {
  const inputs = new FormData(form);
  const [lat, lon, radius, magnitude] = ['lat', 'lon', 'radius', 'mag'].map(key => Number(inputs.get(key)));
  const complete = withinCoverage(lat, lon, radius, catalogue.bounds);
  document.querySelector('#coverage').textContent = complete
    ? 'This search circle lies inside the downloaded catalogue rectangle.'
    : 'Partial geographic coverage: this circle extends outside the downloaded rectangle. Counts include events inside the rectangle only.';
  matches = catalogue.records.filter(row => row[4] >= magnitude)
    .map(row => ({row, distance: kilometres(lat, lon, row[2], row[3])}))
    .filter(match => match.distance <= radius);
  const start=Number(catalogue.start.slice(0,4)),end=Number(catalogue.checked_at.slice(0,4));
  const years=annualCounts(matches,start,end);
  const max=Math.max(1,...years.map(item=>item.count));
  const grid=document.querySelector('#years');
  grid.replaceChildren();
  for(const {year,count} of years){
    const button=document.createElement('button');
    button.dataset.year=year;
    button.setAttribute('aria-label',year+' · '+count+' events'+(year===end?' through '+catalogue.checked_at.slice(0,10):''));
    const track=document.createElement('span'),bar=document.createElement('i');
    track.className='track';
    bar.style.height=(count/max*100)+'%';
    track.append(bar);
    button.append(count.toLocaleString(),track,String(year)+(year===end?'*':''));
    button.onclick=()=>selectYear(String(year));
    grid.append(button);
  }
  document.querySelector('#annual-summary').textContent=matches.length.toLocaleString()+' events of magnitude '+magnitude+' or higher within '+radius+' km of '+lat+', '+lon+'.';
  document.querySelector('#all-years').onclick=()=>selectYear('');
  selectYear('');
}

function selectYear(year){
  result=year?matches.filter(({row})=>row[1].startsWith(year+'-')):matches;
  for(const button of document.querySelectorAll('#years button,#all-years')){
    button.setAttribute('aria-pressed',String((button.dataset.year||'')===year));
  }
  const biggest=result.reduce((best,item)=>!best||item.row[4]>best.row[4]?item:best,null);
  const detail=document.querySelector('#year-detail');
  detail.textContent=(year||'All years')+' · '+result.length.toLocaleString()+' events. ';
  if(biggest){
    const link=document.createElement('a');
    link.href='https://earthquake.usgs.gov/earthquakes/eventpage/'+encodeURIComponent(biggest.row[0]);
    link.textContent='M '+biggest.row[4]+' on '+biggest.row[1].slice(0,10);
    detail.append('Highest recorded magnitude in this selection was ',link,' ('+Math.round(biggest.distance)+' km away).');
  }
  showing = 0;
  body.replaceChildren();
  nextPage();
}

async function loadAndSearch() {
  try {
    if (!catalogue) {
      const response = await fetch(new URL('../data/community.json', import.meta.url));
      if (!response.ok) throw new Error('Snapshot unavailable');
      catalogue = await response.json();
    }
    search();
  } catch {
    status.textContent = 'Could not load the full catalogue. The saved results remain available. Submit the search to retry.';
  }
}
form.addEventListener('submit', event => { event.preventDefault(); loadAndSearch(); });
more.addEventListener('click', nextPage);
loadAndSearch();
