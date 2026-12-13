import test from "node:test";
import assert from "node:assert/strict";
import {events, hz, lead, ordered, processTrace, readWindow, samples, selection, urlFor} from "../web/choir/records.mjs";

// Synthetic miniSEED records exercise the decoder without distributing CNSN data.
// Each frame packs groups of four byte differences, alternating +1 and -1.
function windowBytes() {
  const size = 4096;
  const bytes = new ArrayBuffer(size * 8);
  const v = new DataView(bytes);
  for (let r = 0; r < 8; r++) {
    const p = r * size;
    new Uint8Array(bytes, p+8, 12).set(new TextEncoder().encode((r < 4 ? "PGC  " : "TOFB ") + "  HHZCN"));
    const seconds = 20 + (r % 4) * 30;
    v.setUint16(p+20, 2025);
    v.setUint16(p+22,52);
    v.setUint8(p+24,21);
    v.setUint8(p+25,26+Math.floor(seconds/60));
    v.setUint8(p+26,seconds%60);
    v.setUint16(p+30,3000);
    v.setUint16(p+32,100);
    v.setUint16(p+34,1);
    v.setUint8(p+39,1);
    v.setUint16(p+44,64);
    v.setUint16(p+46,48);
    v.setUint16(p+48,1000);
    v.setUint8(p+52,11);
    v.setUint8(p+53,1);
    v.setUint8(p+54,12);
    for (let i=1;i<64;i++) {
      const frame = p+i*64;
      v.setUint32(frame,i===1 ? 0x01555555 : 0x15555555);
      for (let j=1;j<16;j++) v.setUint32(frame+4*j,0x01ff01ff);
    }
    v.setInt32(p+68, r+1);
    v.setInt32(p+72, r);
  }
  return bytes;
}

test("read and align 100 Hz samples across multiple stations and packets", () => {
  const data = readWindow(windowBytes(),events[0]);
  assert.equal(data.get("PGC").length, samples);
  assert.deepEqual([...data.get("PGC").slice(2998,3002)], [1,0,2,1]);
  assert.equal(data.get("TOFB").at(-1),7);
});
test("reject a corrupt packet, the wrong event, a gap or a missing full trace", () => {
  const bytes = windowBytes();
  assert.throws(() => readWindow(bytes,events[1]));
  assert.throws(() => readWindow(bytes.slice(0,7*4096),events[0]));
  const v = new DataView(bytes);
  v.setUint8(4096+26,51);
  assert.throws(() => readWindow(bytes,events[0]));
  v.setUint8(4096+26,50);
  v.setInt32(72,-100);
  assert.throws(() => readWindow(bytes,events[0]));
});
test("processing marks the first strong signal independently of amplitude", () => {
  const input = Int32Array.from({length:samples},(_,i) => i%2);
  const arrival = (lead+4)*hz;
  input[arrival] = 100;
  input[arrival+hz] = 200;
  for (const factor of [1,20]) {
    const t = processTrace(input.map(v => v*factor));
    assert.equal(t.rise, lead+4);
    assert.equal(t.peak, lead+5);
    assert.equal(t.wave[arrival+hz],1);
  }
  assert.throws(() => processTrace(new Int32Array(samples)));
});
test("limit archive requests to reviewed windows and validate link inputs", () => {
  for (const event of events) {
    const url = new URL(urlFor(event));
    assert.equal(url.hostname,"earthquakescanada.nrcan.gc.ca");
    assert.equal(Date.parse(url.searchParams.get("endtime")+"Z")-Date.parse(url.searchParams.get("starttime")+"Z"),120000);
    assert.equal(url.searchParams.get("cha"),"HHZ");
  }
  assert.equal(ordered(events[1])[0],"PGC");
  assert.deepEqual(selection("#event=bad&solo=constructor&speed=-5&t=oops"), {event:events[0],time:0,solo:"",speed:16});
  assert.deepEqual(selection("#event=orcas&solo=HNYB&speed=8&t=9"), {event:events[1],time:9,solo:"HNYB",speed:8});
});

import { stationPair, lag, channels } from '../web/choir/records.mjs';
test("stereo keeps both recordings aligned and honours the selected ear", () => {
  const stations = new Map([
    ["PGC",{wave:Float32Array.of(0,1,0),rise:15.42,peak:35.5}],
    ["TOFB",{wave:Float32Array.of(0,0,1),rise:21.75,peak:33.55}],
  ]);
  const [a,b] = stations.values();
  assert.deepEqual(stationPair("PGC,PGC",stations.keys()), ["PGC","TOFB"]);
  assert.deepEqual(stationPair("HNYB,QEPB",stations.keys()), ["PGC","TOFB"]);
  const pair = selection("#event=coast&speed=8&pair=TOFB%2CPGC").pair;
  assert.deepEqual(pair,["TOFB","PGC"]);
  assert.deepEqual(channels(stations,pair,""),[b.wave,a.wave]);
  assert.deepEqual(channels(stations,null,"PGC"),[a.wave]);
  assert.deepEqual(Array.from(channels(stations,null,"")[0].slice(0,3)),[0,.5,.5]);
  assert.equal(lag(a,b,"rise"),6.33);
  assert.equal(lag(a,b,"peak"),-1.95);
  assert.equal(lag(a,{rise:null},"rise"),null);
  assert.equal(selection("#pair=TOFB,PGC&solo=WSLR").pair,undefined);
});
