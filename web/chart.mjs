import {el,fmt,options} from './ui.mjs';

import {areaLabel,country,selectionLink,intensityDifference} from './model.mjs';

const ns='http://www.w3.org/2000/svg';
function mark(parent,tag,attrs,text){
  const node=document.createElementNS(ns,tag);
  for(const [key,value] of Object.entries(attrs)) node.setAttribute(key,value);
  if(text!=null) node.textContent=text;
  parent.append(node);
  return node;
}
const name=r=>country(r)==='us' ? r.city+' · ZIP '+r.area : r.city || r.area;
const description=r=>name(r)+' · '+r.distance+' km · CDI '+r.intensity.toFixed(1)+' · '+fmt(r.reports,0)+' responses'+(r.suspect?' · flagged':'');
export function makePlot(all,pinned){
  const svg=el('plot'), picker=el('inspect');
  const maxDistance=Math.max(...all.map(r=>r.distance));
  const maxIntensity=Math.ceil(Math.max(5,...all.map(r=>r.intensity)));
  const maxReports=Math.max(1,...all.map(r=>r.reports));
  let rows=[],selected,near=true;
  const points=new Map();
  function compare(r){
    el('pin-area').textContent=pinned?'Unpin '+name(pinned):'Pin for comparison';
    el('area-link').href=selectionLink(r,pinned);
    el('area-link').textContent=pinned?'Link to comparison':'Link to selection';
    const ring=el('pinned-ring');
    const baseline=pinned!==r && points.get(pinned);
    el('pinned-key').hidden=!baseline;
    ring.style.display=baseline?'':'none';
    if(baseline){
      ring.setAttribute('cx',baseline.getAttribute('cx'));
      ring.setAttribute('cy',baseline.getAttribute('cy'));
      ring.setAttribute('r',+baseline.getAttribute('r')+6);
    }
    el('comparison').hidden=!pinned;
    if(!pinned)return;
    const other=pinned!==r;
    el('pinned-readout').hidden=!other;
    const message=el('difference');
    if(!other){
      message.textContent=name(pinned)+' is pinned. Choose another area to compare.';
      return;
    }
    el('base-name').textContent=name(pinned)+(pinned.suspect?' · flagged by USGS':'');
    el('base-source').textContent='Pinned · '+areaLabel(pinned)+(points.has(pinned)?'':' · outside filters');
    el('base-intensity').textContent=pinned.intensity.toFixed(1);
    el('base-distance').textContent=fmt(pinned.distance,1)+' km';
    el('base-responses').textContent=fmt(pinned.reports,0);
    const delta=intensityDifference(r,pinned);
    message.textContent=delta
      ? name(r)+' reported a CDI '+Math.abs(delta).toFixed(1)+(delta>0?' higher':' lower')+' than '+name(pinned)+'.'
      : name(r)+' and '+name(pinned)+' reported the same CDI.';
  }
  el('pin-area').onclick=()=>{
    pinned=pinned?undefined:selected;
    compare(selected);
  };
  function step(offset){
    const next=rows[rows.indexOf(selected)+offset];
    if(next)select(next);
  }
  el('next-area').onclick=()=>step(1);
  el('back-area').onclick=()=>step(-1);
  function select(r){
    selected=r;
    if(!r) return;
    picker.value=r.area;
    el('back-area').disabled=rows.indexOf(r)===0;
    el('next-area').disabled=rows.indexOf(r)===rows.length-1;
    compare(r);
    for(const [item,point] of points) point.classList.toggle('active',item===r);
    const p=points.get(r);
    const x=+p.getAttribute('cx'),y=+p.getAttribute('cy'),radius=+p.getAttribute('r');
    const focus=el('halo');
    focus.setAttribute('cx',x);focus.setAttribute('cy',y);focus.setAttribute('r',radius+4);
    const label=el('pin');
    label.textContent=name(r);
    const width=svg.viewBox.baseVal.width;
    const length=label.getComputedTextLength();
    label.setAttribute('x',Math.max(5,Math.min(width-length-6,x-length/2)));
    label.setAttribute('y',y-radius-11);
    svg.querySelectorAll('.reference').forEach(node=>node.remove());
    // Label the two comparison towns while reserving space for the selected point.
    const occupied=[label.getBBox()];
    for(const [town,dot] of points){
      if(!near || town===r || !['Sechelt','Vancouver'].includes(town.city))continue;
      const cx=+dot.getAttribute('cx'),cy=+dot.getAttribute('cy'),size=+dot.getAttribute('r');
      const note=mark(svg,'text',{class:'reference'},town.city);
      const len=note.getComputedTextLength();
      note.setAttribute('x',Math.max(5,Math.min(width-len-6,cx-len/2)));
      note.setAttribute('y',cy+(town.city==='Sechelt'?-size-11:size+19));
      const box=note.getBBox();
      if(occupied.some(b=>box.x<b.x+b.width+5&&b.x<box.x+box.width+5&&box.y<b.y+b.height+4&&b.y<box.y+box.height+4))note.remove();
      else occupied.push(box);
    }
    el('area-name').textContent=name(r)+(r.suspect?' · flagged by USGS':'');
    el('intensity').textContent=r.intensity.toFixed(1);
    el('distance').textContent=fmt(r.distance,1)+' km';
    el('responses').textContent=fmt(r.reports,0);
    el('area-source').textContent=areaLabel(r);
    for(const button of document.querySelectorAll('[data-city]')) button.setAttribute('aria-pressed',String(button.dataset.city===r.city));
  }
  function draw(){
    svg.replaceChildren();points.clear();
    if(!rows.length)return;
    const width=Math.max(250,svg.clientWidth),height=315;
    const left=34,right=width-18,top=45,bottom=263;
    const limit=near?150:Math.max(150,Math.ceil(maxDistance/100)*100);
    const x=d=>left+d/limit*(right-left),y=i=>bottom-i/maxIntensity*(bottom-top);
    svg.setAttribute('viewBox','0 0 '+width+' '+height);
    mark(svg,'text',{x:left,y:16,class:'axis'},'Reported shaking (CDI)');
    for(let i=0;i<=maxIntensity;i++){
      mark(svg,'line',{x1:left,y1:y(i),x2:right,y2:y(i),class:'rule'});
      mark(svg,'text',{x:left-10,y:y(i)+4,'text-anchor':'end'},i);
    }
    const ticks=width<450?3:6;
    for(let i=0;i<=ticks;i++){
      const d=i*limit/ticks;
      mark(svg,'text',{x:x(d),y:bottom+21,'text-anchor':'middle'},Math.round(d));
    }
    mark(svg,'text',{x:(left+right)/2,y:308,'text-anchor':'middle',class:'axis'},'Distance from the epicentre (km)');
    for(const r of [...rows].sort((a,b)=>b.reports-a.reports)){
      const radius=Math.max(3.2,Math.sqrt(r.reports/maxReports)*(width<450?18:27));
      const p=mark(svg,'circle',{cx:x(r.distance),cy:y(r.intensity),r:radius,class:'dot'});
      mark(p,'title',{},description(r));
      p.addEventListener('click',()=>select(r));
      points.set(r,p);
    }
    mark(svg,'circle',{id:'pinned-ring'});
    mark(svg,'circle',{id:'halo'});
    mark(svg,'text',{id:'pin'});
    select(selected);
  }
  // Resolve ties in the current sort order, keeping all matching areas on the plot.
  for(const [id,key,direction] of [['strongest','intensity',1],['most','reports',1],['nearest','distance',-1]]){
    el(id).onclick=()=>{
      if(rows.length) select(rows.reduce((best,r)=>direction*(r[key]-best[key])>0?r:best));
    };
  }
  picker.onchange=()=>select(rows.find(r=>r.area===picker.value));
  new ResizeObserver(draw).observe(svg);
  function plot(next,zoom,city,area){
    rows=next;near=zoom;
    selected=rows.find(r=>r.area===area) || rows.find(r=>r.city===city) || (rows.includes(selected)?selected:rows[0]);
    el('chart').hidden=!rows.length;
    if(!rows.length) for(const button of document.querySelectorAll('[data-city]')) button.setAttribute('aria-pressed','false');
    options('inspect',rows.map(r=>[r.area,description(r)]));
    draw();
  }
  plot.unpin=()=>{pinned=undefined;};
  return plot;
}
