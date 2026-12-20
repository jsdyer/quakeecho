export function country(r){
  if(/, Canada$/i.test(r.area))return 'ca';
  return /^\d{5}$/.test(r.area)?'us':'';
}

export function areaLabel(r){
  return country(r)==='us' ? [r.district,'U.S. ZIP '+r.area].filter(Boolean).join(' · ') : r.area;
}

export const postalQuery=term=>/^[a-z]\d[a-z](?:[ -]?\d[a-z]\d)?$/i.test(term.trim());
const normalize=s=>s.toLowerCase().replace(/british columbia/g,'bc').replace(/[.,]/g,'').replace(/\s+/g,' ').trim();

export function communities(areas,term,min,sort,region=''){
  const query=normalize(term);
  const key=sort==='intensity'?'intensity':sort==='distance'?'distance':'reports';
  const order=sort==='distance'?1:-1;
  return areas.filter(r=>r.reports>=min && (!region||country(r)===region) &&
      [r.area,[r.city,r.district,r.area].join(' ')].some(value=>normalize(value).includes(query)))
    .sort((a,b)=>(a[key]-b[key])*order || a.area.localeCompare(b.area));
}

export function annualCounts(matches,start,end){
  const years=Array.from({length:end-start+1},(_,i)=>({year:start+i,count:0}));
  for(const {row} of matches){
    const item=years[Number(row[1].slice(0,4))-start];
    if(item)item.count++;
  }
  return years;
}

// Prefer the published area identifier, since cities can span several ZIP codes.
// Old city-only URLs keep their original first-match behaviour.
export function areaSelection(areas, search) {
  const params = new URLSearchParams(search);
  const row = areas.find(r => r.area === params.get('report'));
  const pinned = areas.find(r => r.area === params.get('compare'));
  return {city: row?.city || params.get('area') || 'Sechelt', area: row?.area, pinned};
}

export function selectionLink(row, pinned) {
  const query = new URLSearchParams({area: row.city, report: row.area});
  if (pinned) query.set('compare', pinned.area);
  return '?' + query + '#shaking';
}

export function intensityDifference(row, pinned) {
  return Math.round((row.intensity - pinned.intensity) * 10) / 10;
}
