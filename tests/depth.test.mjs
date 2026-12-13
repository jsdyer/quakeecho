import {test} from 'node:test';
import assert from 'node:assert/strict';
import {indexEvents, search, rank, extreme, depthScale, csv} from '../web/depth/compare.mjs';

const raw = [
 ['a','2020-01-01T00:00:00Z',45,-64,3.4,6,'Mw','Bárðarbunga'],
 ['b','2019-10-01T00:00:00Z',45,-64,3.2,3,'Mw','Katla'],
 ['c','2018-06-01T00:00:00Z',45,-64,3.4,12,'Mw','Katla'],
 ['d','2018-06-02T00:00:00Z',45,-64,3.8,0,'Mw','Katla'],
 ['e','2018-06-03T00:00:00Z',45,-64,3.8,-1,'Mw','Katla']
];
const records = indexEvents(raw);
test('search tolerates omitted accents and multiple words and retains surface events', () => {
  assert.equal(records.length,4);
  assert.equal(search(records,'bardarbunga')[0].place,'Bárðarbunga');
  assert.equal(search(records,'katla 2018-06').length,2);
  assert.equal(search(records,'absent').length,0);
  assert.equal(indexEvents(raw,true)[0].scale,'');
});
test('magnitude ranking ties in both directions, extremes stay in the closest group', () => {
  const {sorted,ties} = rank(records,{mag:3.3});
  assert.equal(sorted.length,4);
  assert.equal(ties.length,3);
  assert.equal(extreme(ties,'recent').id,'a');
  assert.equal(extreme(ties,'deep').id,'c');
  assert.equal(extreme(ties,'shallow').id,'b');
  assert.deepEqual(rank([],records[0]).ties,[]);
  assert.deepEqual(rank(records,null).ties,[]);
});
test('depth scales include zero and both observations, even at unusual depths', () => {
  for (const depth of [0,0.02,1,3.5,14,100,687.1]) {
    const scale=depthScale({depth:0},{depth});
    assert.equal(scale[0],0);
    assert.ok(scale.at(-1)>=depth && scale.at(-1)>0);
    assert.equal(scale[1]*4,scale[4]);
  }
});
test('CSV quotes locations, escapes formula-like text and keeps negative longitude numeric', () => {
  const text=csv([{record:{...records[0],place:'=A,"test"'}, agency:'agency',date:'date',source:'url',credit:'text'}]);
  assert.ok(text.includes("'=A,\"\"test\"\""));
  assert.ok(text.includes(',-64,'));
});
