// These fixed archive windows start 11 seconds before their respective origin times.
// Distances are great-circle calculations, rounded to the nearest km, from the
// Canadian epicentre for the BC case and the USGS epicentre for the US case.
export const events = [
  {
    id: "coast", name: "Sunshine Coast, BC", start: "2025-02-21T21:26:20",
    origin: "21:26:31", magnitude: "4.7 Mw · Earthquakes Canada",
    url: "https://earthquakescanada.nrcan.gc.ca/recent/2025/20250221.2126/index-en.php",
    km: { QEPB: 61, WSLR: 71, HNYB: 86, PGC: 115, TOFB: 176 },
  },
  {
    id: "orcas", name: "Orcas Island, WA", start: "2025-03-03T13:02:26",
    origin: "13:02:37", magnitude: "M 4.5 · USGS",
    url: "https://earthquake.usgs.gov/earthquakes/eventpage/uw62078906",
    km: { QEPB: 74, WSLR: 169, HNYB: 79, PGC: 48, TOFB: 235 },
  },
];
const names = {
  QEPB: "Vancouver", WSLR: "Whistler", HNYB: "Haney", PGC: "Sidney", TOFB: "Tofino",
};
export const hz = 100, seconds = 120, lead = 11;
export const samples = hz * seconds;
export const duration = t => (t > 0 ? "+" : "") + t.toFixed(1) + " s";
export const ordered = event => Object.keys(names).sort((a, b) => event.km[a] - event.km[b]);
export const name = code => names[code];
export function urlFor(event) {
  const end = new Date(Date.parse(event.start + "Z") + seconds * 1000).toISOString().slice(0, 19);
  return "https://earthquakescanada.nrcan.gc.ca/fdsnws/dataselect/1/query?net=CN&sta="
    + Object.keys(names).join(",") + "&loc=*&cha=HHZ&starttime=" + event.start + "&endtime=" + end;
}

function require(ok) {
  if (!ok) throw Error("Unexpected or incomplete CN waveform");
}

// miniSEED 2 / big-endian Steim-2. Only the format returned for these two
// CN windows is supported. See SEED 2.4, Appendix B and blockettes 1000/1001.
const compression = [null, null, [null, [1,30], [2,15], [3,10]], [[5,6], [6,5], [7,4], null]];
function unpack(v, offset, dataEnd, count) {
  const out = new Int32Array(count);
  const first = v.getInt32(offset + 4), last = v.getInt32(offset + 8);
  let n = 0;
  for (let base = offset; base < dataEnd && n < count; base += 64) {
    const control = v.getUint32(base);
    for (let i = base === offset ? 3 : 1; i < 16 && n < count; i++) {
      const mode = (control >>> (30 - 2 * i)) & 3;
      if (!mode) continue;
      const word = v.getUint32(base + i * 4);
      const layout = mode === 1 ? [4,8] : compression[mode][word >>> 30];
      require(layout);
      const [total, bits] = layout;
      for (let j = total - 1; j >= 0 && n < count; j--) {
        const d = (word >>> (bits * j)) << (32 - bits) >> (32 - bits);
        // The first difference crosses a record boundary. X0 already includes it.
        out[n] = n ? out[n - 1] + d : first;
        n++;
      }
    }
  }
  require(n === count && out[n - 1] === last);
  return out;
}

export function readWindow(buffer, event) {
  const v = new DataView(buffer), start = Date.parse(event.start + "Z");
  require(buffer.byteLength > 0 && buffer.byteLength <= 1024 * 1024);
  const streams = new Map();
  const text = (at, size) => String.fromCharCode(...new Uint8Array(buffer, at, size)).trim();
  for (let pos = 0; pos < buffer.byteLength;) {
    const u16 = i => v.getUint16(pos + i), u8 = i => v.getUint8(pos + i);
    const station = text(pos + 8, 5);
    require(Object.hasOwn(names, station) && text(pos + 13, 2) === "" &&
      text(pos + 15, 5) === "HHZCN" && u16(32) === hz && u16(34) === 1);
    const count = u16(30), begin = u16(44);
    let b = u16(46), size = 0, us = 0;
    for (let j = 0; b && j < u8(39); j++) {
      require(b >= 48 && b + 8 <= begin);
      if (u16(b) === 1000) {
        require(u8(b + 4) === 11 && u8(b + 5) === 1 && u8(b + 6) <= 16);
        size = 2 ** u8(b + 6);
      } else if (u16(b) === 1001) us = v.getInt8(pos + b + 5);
      else require(false);
      b = u16(b + 2);
    }
    require(!b && count && begin >= 64 && begin % 64 === 0 && begin < size && pos + size <= buffer.byteLength);
    const correction = u8(36) & 2 ? 0 : v.getInt32(pos + 40) / 10;
    const ms = Date.UTC(u16(20), 0, u16(22), u8(24), u8(25), u8(26)) - start
      + u16(28) / 10 + us / 1000 + correction;
    const index = Math.round(ms * hz / 1000);
    const raw = unpack(v, pos + begin, pos + size, count);
    if (!streams.has(station)) streams.set(station, []);
    streams.get(station).push({index, raw});
    pos += size;
  }
  const result = new Map();
  for (const id of ordered(event)) {
    const trace = new Int32Array(samples);
    let used = 0;
    for (const {index, raw} of (streams.get(id) || []).sort((a,b) => a.index - b.index)) {
      const from = Math.max(0, index), end = Math.min(samples, index + raw.length);
      if (end <= from) continue;
      if (used !== from) { used = -1; break; }
      trace.set(raw.subarray(from - index, end - index), from);
      used = end;
    }
    if (used === samples) result.set(id, trace);
  }
  require(result.size >= 2);
  return result;
}

// DC blocker, then a single gain per recording. This retains the original
// sample clock, including the quiet pre-event portion.
export function processTrace(raw) {
  const wave = new Float32Array(samples);
  const alpha = Math.exp(-2 * Math.PI / hz);
  let peak = 0, noise = 0;
  for (let i = 1; i < samples; i++) {
    wave[i] = alpha * wave[i - 1] + raw[i] - raw[i - 1];
    if (Math.abs(wave[i]) > Math.abs(wave[peak])) peak = i;
    if (i >= hz && i < 10 * hz) noise += wave[i] ** 2;
  }
  const gain = Math.abs(wave[peak]);
  require(gain > 0 && noise > 0);
  const threshold = Math.sqrt(noise / (9 * hz)) * 12;
  const crossing = wave.findIndex((v,i) => i >= lead * hz && Math.abs(v) >= threshold);
  for (let i = 0; i < samples; i++) wave[i] /= gain;
  return {wave, peak: peak / hz, rise: crossing < 0 ? null : crossing / hz};
}

// A stereo pair only changes routing. No offsets are applied to the traces.
export function stationPair(raw, available) {
  const ids = [...available];
  const [left, right] = String(raw || "").split(",");
  return left !== right && ids.includes(left) && ids.includes(right)
    ? [left, right] : [ids[0], ids.at(-1)];
}
export function lag(a, b, marker) {
  return Number.isFinite(a[marker]) && Number.isFinite(b[marker])
    ? Math.round((b[marker] - a[marker]) * hz) / hz : null;
}
export function channels(traces, pair, solo) {
  if (pair) return pair.map(id => traces.get(id).wave);
  if (solo) return [traces.get(solo).wave];
  const mix = new Float32Array(samples);
  for (const {wave} of traces.values()) {
    for (let i = 0; i < samples; i++) mix[i] += wave[i] / traces.size;
  }
  return [mix];
}

export function selection(hash) {
  const p = new URLSearchParams(hash.replace(/^#/, ""));
  return {
    event: events.find(e => e.id === p.get("event")) || events[0],
    ...(p.has("pair") && !p.has("solo") ? {pair:stationPair(p.get("pair"), Object.keys(names))} : {}),
    speed: [8, 16, 32, 64].includes(+p.get("speed")) ? +p.get("speed") : 16,
    solo: Object.hasOwn(names, p.get("solo")) ? p.get("solo") : "",
    time: Math.max(0, Math.min(seconds, +p.get("t") || 0)),
  };
}
