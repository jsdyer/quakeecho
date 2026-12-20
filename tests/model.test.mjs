import assert from 'node:assert/strict';
import test from 'node:test';
import {communities,areaLabel,postalQuery} from '../web/model.mjs';
test('minimum sample and place filters preserve distinct source areas',()=>{
 const rows=[{area:'Sechelt',city:'Sechelt',reports:7,intensity:4,distance:22},{area:'99999',city:'Sechelt',reports:1,intensity:7,distance:8}];
 assert.equal(communities(rows,'SECHELT',2,'intensity').length,1);
 assert.equal(communities(rows,'',1,'distance')[0].area,'99999');
 assert.equal(communities(rows,'other',1,'reports').length,0);
});

import {withinCoverage} from '../web/community/coverage.mjs';
test('warns only when the chosen circle crosses the catalogue rectangle',()=>{
  const bounds={minlatitude:41,maxlatitude:84,minlongitude:-142,maxlongitude:-50};
  assert.equal(withinCoverage(49,-123,250,bounds),true);
  assert.equal(withinCoverage(49,-141,50,bounds),true);
  assert.equal(withinCoverage(49,-141,100,bounds),false);
  assert.equal(withinCoverage(83,-90,150,bounds),false);
  assert.equal(withinCoverage(41.1,-93,20,bounds),false);
  assert.equal(withinCoverage(80,-52,50,bounds),false);
});

import {annualCounts} from '../web/model.mjs';
test('all matching UTC events count before pagination and empty years remain visible',()=>{
  const matches=Array.from({length:22},()=>({row:['id','2023-12-31T23:59:59Z']}));
  matches.push({row:['other','2025-01-01T00:00:00Z']});
  assert.deepEqual(annualCounts(matches,2023,2025),[
    {year:2023,count:22},{year:2024,count:0},{year:2025,count:1}
  ]);
});

test('Canadian community names and U.S. ZIP codes retain their geographic meaning',()=>{
 const ca={area:'Walnut Grove, British Columbia, Canada',city:'Walnut Grove',reports:20};
 const us={area:'01234',city:'Example',district:'MA',reports:15};
 const rows=[ca,us];
 for(const q of ['Walnut Grove, BC','walnut grove british columbia','B.C.']){
   assert.deepEqual(communities(rows,q,1,'reports','ca'),[ca]);
 }
 assert.deepEqual(communities(rows,'01234',1,'reports','us'),[us]);
 assert.deepEqual(communities(rows,'01234',1,'reports','ca'),[]);
 assert.equal(areaLabel(ca),ca.area);
 assert.equal(areaLabel(us),'MA · U.S. ZIP 01234');
 for(const term of ['v2y','V2Y 1A1','V2Y1A1'])assert.ok(postalQuery(term));
 assert.ok(!postalQuery('98281'));
});

import {areaSelection, selectionLink, intensityDifference} from '../web/model.mjs';
test('share an exact US ZIP and a pinned town, keeping old city links usable',()=>{
  const ca={city:'Walnut Grove',area:'Walnut Grove, BC, Canada',intensity:3.3};
  const first={city:'Example',area:'01234',intensity:3.5};
  const second={city:'Example',area:'01237',intensity:3.4};
  const areas=[ca,first,second];
  const link=new URL(selectionLink(second,ca),'https://example.com/quakeecho/');
  assert.deepEqual(areaSelection(areas,link.search),{city:'Example',area:'01237',pinned:ca});
  assert.equal(link.hash,'#shaking');
  assert.equal(areaSelection(areas,'?area=Walnut+Grove').city,'Walnut Grove');
  assert.equal(areaSelection(areas,'?compare=bad').pinned,undefined);
  assert.equal(intensityDifference(second,ca),.1);
  assert.equal(intensityDifference(ca,second),-.1);
  assert.equal(intensityDifference(ca,ca),0);
});
