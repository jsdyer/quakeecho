import { duration, events, hz, lead, name, ordered, processTrace, readWindow, samples, seconds, selection, urlFor } from "./records.mjs";

const $ = id => document.getElementById(id);
const cache = new Map();
const buttons = [...document.querySelectorAll("[data-case]")];
const waitKey = "coolcode:quakeecho:archive-request";
let {event, time, solo, speed} = selection(location.hash);
let data, context, volume, source, started, offset, frame, pending = false, lastRequest = 0;
function element(parent, tag, text, cls) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (cls) node.className = cls;
  parent.append(node);
  return node;
}

function delay() {
  try { lastRequest = Math.max(lastRequest, Number(localStorage.getItem(waitKey)) || 0); } catch {}
  const remaining = 5500 - (Date.now() - lastRequest);
  return remaining > 0 && remaining <= 5500 ? remaining : 0;
}
function refreshButton() {
  const remaining = delay();
  $("fetch").disabled = pending || remaining > 0;
  $("fetch").textContent = pending ? "Loading recordings…" :
    remaining ? "Ready in " + Math.ceil(remaining / 1000) + " s" : "Load station recordings";
  if (remaining && !data) setTimeout(refreshButton, 500);
}

async function load() {
  if (pending || data || delay()) return refreshButton();
  pending = true;
  lastRequest = Date.now();
  try { localStorage.setItem(waitKey, String(lastRequest)); } catch {}
  refreshButton();
  buttons.forEach(b => b.disabled = true);
  $("message").textContent = "Requesting two minutes of vertical motion at five BC stations…";
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);
  try {
    const response = await fetch(urlFor(event), {
      credentials:"omit", cache:"no-store", referrerPolicy:"no-referrer", signal:controller.signal,
    });
    if (response.status !== 200) throw Error("Archive unavailable");
    const traces = readWindow(await response.arrayBuffer(), event);
    const processed = new Map();
    for (const [code, raw] of traces) processed.set(code, processTrace(raw));
    cache.set(event.id, processed);
    render();
  } catch {
    $("message").textContent = "The archive didn’t return enough complete recordings. Try again shortly or switch events. The bars below show distance only.";
  } finally {
    pending = false;
    clearTimeout(timeout);
    buttons.forEach(b => b.disabled = false);
    if (!data) refreshButton();
  }
}

function share() {
  const params = new URLSearchParams({event:event.id, speed, t:time.toFixed(2)});
  if (solo) params.set("solo", solo);
  $("share").href = "#" + params;
}
function clock() {
  $("plate-clock").style.setProperty("--cursor", (time * 100 / seconds) + "%");
  $("seek").value = time;
  $("clock").value = duration(time - lead);
  $("seek").setAttribute("aria-valuetext", duration(time - lead) + " from origin");
}
function currentTime() {
  return Math.min(seconds, offset + Math.max(0, context.currentTime - started) * speed);
}
function pause() {
  if (source) {
    time = currentTime();
    source.onended = null;
    source.stop();
    source.disconnect();
    source = null;
    cancelAnimationFrame(frame);
  }
  $("play").textContent = time >= seconds ? "Replay" : "Play";
  clock();
  share();
}
function play() {
  if (!data) return;
  if (time >= seconds) time = 0;
  try {
    if (!context) {
      context = new AudioContext();
      volume = context.createGain();
      volume.connect(context.destination);
    }
    if (context.state !== "running") context.resume().catch(unavailable);
    volume.gain.value = +$("volume").value / 100;
    // Web Audio only accepts relatively high sample rates. Declaring the
    // samples at 10 kHz then setting playbackRate rescales to 100 Hz × speed.
    const buffer = context.createBuffer(1, samples, 10000);
    const mix = buffer.getChannelData(0);
    const selected = solo ? [data.get(solo)] : [...data.values()];
    for (const {wave} of selected) {
      for (let i = 0; i < samples; i++) mix[i] += wave[i] / selected.length;
    }
    const node = context.createBufferSource();
    node.buffer = buffer;
    node.playbackRate.value = hz * speed / buffer.sampleRate;
    node.connect(volume);
    started = context.currentTime;
    offset = time;
    node.onended = () => {
      if (node !== source) return;
      source = null;
      node.disconnect();
      cancelAnimationFrame(frame);
      time = seconds;
      pause();
    };
    node.start(started, time * hz / buffer.sampleRate);
    source = node;
    $("play").textContent = "Pause";
    const update = () => {
      time = currentTime();
      clock();
      frame = requestAnimationFrame(update);
    };
    update();
  } catch { unavailable(); }
}
function unavailable() {
  pause();
  $("message").textContent = "Audio could not start. Check the browser’s sound settings. The traces and time controls still work.";
}
function change(fn) {
  const playing = !!source;
  pause();
  fn();
  pause();
  if (playing && time < seconds) play();
}
function jump(t) {
  change(() => { time = Math.min(seconds, Math.max(0, t)); });
}
function choose(code, selectedSpeed = speed) {
  change(() => { solo = code; speed = selectedSpeed; });
  document.querySelectorAll("[data-solo]").forEach(button => {
    const selected = button.dataset.solo === solo;
    button.setAttribute("aria-pressed", String(selected));
    button.closest(".station").classList.toggle("dim", !!solo && !selected);
  });
  $("mix").setAttribute("aria-pressed", String(!solo));
  $("summary").textContent = (solo ? name(solo) : "All " + data.size + " stations") + " · " +
    (seconds / speed).toFixed(2).replace(/0+$/, "").replace(/\.$/, "") + " s playback · Clock shows seconds from the earthquake origin.";
}

function draw(canvas, {wave, rise, peak}) {
  const width = canvas.clientWidth, height = canvas.clientHeight;
  if (!width || !height) return;
  const factor = Math.min(3, devicePixelRatio || 1);
  canvas.width = width * factor;
  canvas.height = height * factor;
  const c = canvas.getContext("2d");
  c.scale(factor, factor);
  c.fillStyle = "#d8e1dc";
  for (let t = 20; t <= 100; t += 20) c.fillRect(width * (t + lead) / seconds, 0, 1, height);
  c.fillRect(0,height/2,width,1);
  const y = v => height * (.5 - v * .43);
  // Keep both extrema in each horizontal pixel, even on narrow screens.
  c.strokeStyle = "#116568";
  c.lineWidth = 1.2;
  c.beginPath();
  for (let x = 0; x < width; x++) {
    let low = 1, high = -1;
    for (let j = Math.floor(x * samples / width); j < (x + 1) * samples / width; j++) {
      low = Math.min(wave[j], low);
      high = Math.max(wave[j], high);
    }
    c.lineTo(x,y(low));
    c.lineTo(x,y(high));
  }
  c.stroke();
  c.fillStyle = "#c46020";
  if (rise !== null) c.fillRect(width * rise / seconds - 1,0,2,height);
  c.fillStyle = "#153334";
  c.beginPath();
  c.arc(width * peak / seconds,y(wave[Math.round(peak * hz)]),3,0,2 * Math.PI);
  c.fill();
}
const resizer = new ResizeObserver(entries => {
  for (const {target} of entries) {
    const trace = data?.get(target.dataset.id);
    if (trace && target.isConnected) draw(target, trace);
  }
});

function addRow(id) {
  const row = element($("stations"),"div","","station");
  const site = element(row,"div","","site");
  element(site,"strong",name(id));
  element(site,"small",id + " · " + event.km[id] + " km");
  if (!data) {
    const band = element(row,"div","","distance");
    element(band,"div").style.width = event.km[id] / 2.5 + "%";
    return;
  }
  const trace = data.get(id);
  const scope = element(row,"div","","scope");
  const canvas = element(scope,"canvas","","signal");
  canvas.dataset.id = id;
  canvas.setAttribute("aria-hidden","true");
  scope.title = "Seek to this time on every trace";
  scope.onclick = e => jump((e.clientX - scope.getBoundingClientRect().left) * seconds / scope.clientWidth);
  resizer.observe(canvas);
  const actions = element(row,"div","","timing");
  for (const [label,t] of [["Rise", trace.rise],["Peak", trace.peak]]) {
    const marker = element(actions,"button");
    element(marker,"small",label);
    element(marker,"span",t === null ? "—" : duration(t - lead));
    marker.disabled = t === null;
    marker.setAttribute("aria-label", name(id) + " " + marker.textContent);
    marker.onclick = () => jump(t);
  }
  const btn = element(actions,"button","Solo");
  btn.dataset.solo = id;
  btn.onclick = () => choose(solo === id ? "" : id);
  btn.setAttribute("aria-label", "Solo " + name(id));
}
function render() {
  data = cache.get(event.id);
  buttons.forEach(b => b.setAttribute("aria-pressed", String(b.dataset.case === event.id)));
  $("origin").href = event.url;
  $("origin").textContent = event.magnitude + " · " + event.origin + " UTC";
  $("speed").value = speed;
  $("player").hidden = !data;
  $("load").hidden = !!data;
  $("legend").replaceChildren();
  $("stations").replaceChildren();
  resizer.disconnect();
  if (data) {
    for (let t = 0; t <= 100; t += 20) {
      element($("legend"),"span", t + " s").style.left = (t + lead) * 100 / seconds + "%";
    }
    for (const id of data.keys()) addRow(id);
    choose(data.has(solo) ? solo : "");
    const rising = [...data].filter(([,t]) => t.rise !== null).sort((a,b) => a[1].rise - b[1].rise);
    let report = data.size < 5 ? data.size + " complete traces available. " : "";
    if (rising.length >= 2) {
      const [first, a] = rising[0], [last,b] = rising.at(-1);
      report += name(first) + " crosses the signal threshold " + (b.rise - a.rise).toFixed(1) +
        " s before " + name(last) + ".";
    } else report += "Compare the peaks along the shared time axis.";
    $("message").textContent = report;
    $("help").textContent = "Choose Rise (orange) or Peak (dot) to move the clock. Tap a trace to seek. Solo isolates one station. Each trace has its own volume scale.";
  } else {
    ordered(event).forEach(addRow);
    $("message").textContent = "Distance from the epicentre";
    $("help").textContent = "Change earthquakes to see the order of stations shift. Load recordings to test whether the closest station crosses the signal threshold first.";
    refreshButton();
  }
  share();
}
$("fetch").onclick = load;
$("share").onclick = pause;
$("play").onclick = () => source ? pause() : play();
$("start").onclick = () => jump(0);
$("seek").oninput = e => jump(+e.target.value);
$("speed").onchange = e => {
  const selectedSpeed = +e.target.value;
  choose(solo, selectedSpeed);
};
$("mix").onclick = () => choose("");
$("volume").oninput = e => {
  if (volume) volume.gain.setTargetAtTime(+e.target.value / 100, context.currentTime, .02);
};
for (const b of buttons) b.onclick = () => {
  if (pending || event.id === b.dataset.case) return;
  pause();
  event = events.find(e => e.id === b.dataset.case);
  time = 0;
  render();
};
window.addEventListener("pagehide", pause);
window.addEventListener("hashchange", () => {
  if (pending) return;
  pause();
  ({event,speed,solo,time} = selection(location.hash));
  render();
});
render();
