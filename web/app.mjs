import {el,fmt,options,source,table,start} from './ui.mjs';
import {communities,areaLabel,postalQuery,areaSelection} from './model.mjs';
import {makePlot} from './chart.mjs';
start(data=>{
  options('sort',[['reports','Most responses'],['intensity','Highest reported intensity'],['distance','Nearest first']]);
  options('minimum',[[1,'1 or more'],[5,'5 or more'],[20,'20 or more'],[100,'100 or more']]);
  source('ca',data.canadaSource);source('us',data.usSource);source('dyfi',data.areaSource);
  el('result').textContent='Earthquakes Canada '+data.canada.mag+' '+data.canada.kind+' · USGS '+data.us.mag+' '+data.us.kind;
  table('agency',['Catalogue','Magnitude','Depth','Origin (UTC)'],[['Earthquakes Canada',data.canada.mag+' '+data.canada.kind,data.canada.depth+' km',data.canada.time],['USGS preferred',data.us.mag+' '+data.us.kind,data.us.depth+' km',data.us.time]]);
  const entries=data.origins.map(s=>['Origin product · '+s.agency.toUpperCase(),s.mag+' '+s.kind+' · '+s.status,s.updated]);
  entries.push(['USGS felt report',fmt(data.reports,0)+' responses',data.dyfiDate],['USGS event record','Latest product update',data.us.updated]);
  table('updates',['Published product','Measure or status','Update (UTC)'],entries.sort((a,b)=>a[2].localeCompare(b[2])));
  const depthMax=Math.max(1,data.canada.depth,data.us.depth);
  for(const [agency,row] of [['Earthquakes Canada',data.canada],['USGS',data.us]]){
    const panel=document.createElement('div'),marker=document.createElement('b');
    panel.textContent=agency;
    marker.textContent=row.depth+' km';
    marker.style.top=(row.depth/depthMax*100)+'%';
    const track=document.createElement('div');track.append(marker);panel.append(track);
    el('depths').append(panel);
  }
  const compact=matchMedia('(max-width:760px)');
  const toggle=el('toggle-filters'), panel=el('area-filters');
  function showFilters(open){
    toggle.hidden=!compact.matches;
    panel.hidden=!open;
    toggle.setAttribute('aria-expanded',String(open));
  }
  toggle.onclick=()=>showFilters(panel.hidden);
  compact.addEventListener('change',()=>showFilters(!compact.matches));
  showFilters(!compact.matches);
  const initial = areaSelection(data.areas, location.search);
  const plot = makePlot(data.areas, initial.pinned);
  const sechelt=data.areas.find(r=>r.city==='Sechelt'),van=data.areas.find(r=>r.city==='Vancouver');
  if(sechelt&&van&&sechelt.intensity>van.intensity&&van.reports>sechelt.reports) el('contrast').textContent='Sechelt reported stronger shaking (CDI '+sechelt.intensity+') than Vancouver (CDI '+van.intensity+'), even though Vancouver supplied '+fmt(van.reports,0)+' responses and Sechelt supplied '+fmt(sechelt.reports,0)+'.';
  function filter(city,area){
    const near=el('range').value==='near';
    const rows=communities(data.areas,el('place').value,Number(el('minimum').value),el('sort').value,el('country').value)
      .filter(r=>!near||r.distance<=150);
    el('sample').textContent=rows.length+' of '+data.areas.length+' areas shown';
    plot(rows,near,city,area);
    const count=rows.reduce((n,r)=>n+r.reports,0);
    el('places').textContent=fmt(rows.length,0)+' matching areas out of '+data.areas.length+' · '+fmt(count,0)+' responses shown · '+fmt(data.reports,0)+' in the full USGS event'+(rows.length?'':'. Try all distances or fewer filters.');
    if(rows.length===1){
      const r=rows[0];
      el('places').textContent=r.city+' · '+fmt(r.reports,0)+' responses · CDI '+r.intensity.toFixed(1)+' · '+r.distance+' km from the epicentre'+(r.suspect?' · flagged by USGS':'');
    }
    if(!rows.length && postalQuery(el('place').value)) el('places').textContent='This looks like a Canadian postal code. Try your town or neighbourhood instead, or choose a community above.';
    table('rows',['Community','Reporting area','Responses','Intensity (CDI)','Distance (km)'],rows.map(r=>[r.city,areaLabel(r),fmt(r.reports,0),r.intensity.toFixed(1)+(r.suspect?' · flagged':''),r.distance]));
  }
  function example(city,area){
    el('place').value='';el('country').value='';el('minimum').value='1';el('sort').value='reports';
    el('range').value=data.areas.some(r=>r.city===city&&r.distance>150)?'all':'near';
    filter(city,area);
  }
  for(const button of document.querySelectorAll('[data-city]')) button.onclick=()=>example(button.dataset.city);
  el('reset').onclick=()=>{plot.unpin();example('Sechelt');};
  el('place').oninput=()=>{if(el('place').value)el('range').value='all';filter();};
  for(const id of ['sort','minimum','range','country'])el(id).onchange=()=>filter();
  example(initial.city, initial.area);
});
