/* basket garden, 2d.
   five sounds arrive in a basket every morning at 8, from around the same date in earlier years.
   a bee listens through them; the more a sound is heard the taller its flower; flowers left alone dry out and die.
   all baskets fit together as patches, like a hand-drawn map. everything stays on this computer. */
{
const ARRIVAL_HOUR = 8, WINDOW_DAYS = 10, BASKET_SIZE = 5, DIE_DAYS = 30;
const AUDIO_EXT = /\.(m4a|mp3|wav|aac|ogg|oga|flac|opus|3gp|webm|mp4|amr)$/i;
const DAY = 864e5, now = () => Date.now(), $ = s => document.querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const { hash, rng, mix, mk } = CR;
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- storage: the same keys as the first basket page, so an archive already brought in is still here ---------- */
const params = new URLSearchParams(location.search), testDate = params.get('date');
const PFX = testDate ? 'cbt_' : 'cb_';
const store = { get(k, d){ try { const v = localStorage.getItem(PFX + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
                set(k, v){ try { localStorage.setItem(PFX + k, JSON.stringify(v)); } catch (e) {} } };
const shared = { get(k, d){ try { const v = localStorage.getItem('cb_' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
                 set(k, v){ try { localStorage.setItem('cb_' + k, JSON.stringify(v)); } catch (e) {} } };
let idb = null;
function openDB(){ return new Promise(res => { try { const r = indexedDB.open('carrierbag', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('blobs'); r.onsuccess = () => { idb = r.result; res(); }; r.onerror = () => res(); } catch (e) { res(); } }); }
const idbOp = (mode, fn) => new Promise(res => { if (!idb) return res(null); try { const t = idb.transaction('blobs', mode); const r = fn(t.objectStore('blobs'));
  t.oncomplete = () => res(mode === 'readwrite' ? true : (r && r.result)); t.onerror = () => res(null); t.onabort = () => res(null); } catch (e) { res(null); } });
const mem = new Map();
const idbPut = async (k, v) => { mem.set(k, v); await idbOp('readwrite', o => o.put(v, k)); return true; }, idbGet = async k => mem.get(k) ?? await idbOp('readonly', o => o.get(k)), idbDel = k => { mem.delete(k); return idbOp('readwrite', o => o.delete(k)); }, idbKeys = () => idbOp('readonly', o => o.getAllKeys());
function logEvent(type, id, extra){ const log = store.get('log', []); log.push({ t: new Date().toISOString(), type, id: id || '', ...(extra || {}) }); store.set('log', log); }

/* ---------- dates ---------- */
function today(){ if (testDate) { const [y, m, d] = testDate.split('-').map(Number), n = new Date(); return new Date(y, m - 1, d, Math.max(ARRIVAL_HOUR, n.getHours()), n.getMinutes()); } return new Date(); }
const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const fromIso = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_FULL = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const pretty = d => d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear();
const short = d => d.getDate() + ' ' + MONTHS[d.getMonth()];
// the date a recording was made, read from inside the file: phone and recorder apps write it there (23 Dec)
async function dateFromMeta(f){ try {
  const head = new Uint8Array(await f.slice(0, 262144).arrayBuffer()), tail = f.size > 262144 ? new Uint8Array(await f.slice(Math.max(262144, f.size - 1048576)).arrayBuffer()) : new Uint8Array(0);
  const ok = d => d && !isNaN(d) && d.getFullYear() > 1985 && d < new Date(Date.now() + 864e5) ? d : null;
  const find = (b, tag, from = 0) => { outer: for (let i = from; i < b.length - tag.length; i++) { for (let k = 0; k < tag.length; k++) if (b[i + k] !== tag.charCodeAt(k)) continue outer; return i; } return -1; };
  const u32 = (b, i) => ((b[i] << 24) >>> 0) + (b[i + 1] << 16) + (b[i + 2] << 8) + b[i + 3];
  const txt = (b, i, n) => String.fromCharCode(...b.slice(i, i + n));
  for (const b of [head, tail]) {   // m4a, mp4, 3gp, mov: the movie header's creation time, seconds since 1904
    const i = find(b, 'mvhd'); if (i >= 0) { const v = b[i + 4], secs = v === 1 ? u32(b, i + 8) * 4294967296 + u32(b, i + 12) : u32(b, i + 8); const d = ok(new Date((secs - 2082844800) * 1000)); if (d) return d; } }
  let i = find(head, 'bext'); if (i >= 0) { const t = txt(head, i + 8 + 320, 19).replace(/[^\d:-]/g, ' '); const m = t.match(/(\d{4})[-:](\d\d)[-:](\d\d)\s*(\d\d)?[-:]?(\d\d)?/); if (m) { const d = ok(new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 12), +(m[5] || 0))); if (d) return d; } }   // wav from recorders
  i = find(head, 'ICRD'); if (i >= 0) { const m = txt(head, i + 8, 24).match(/(\d{4})[-:/](\d\d)[-:/](\d\d)/); if (m) { const d = ok(new Date(+m[1], +m[2] - 1, +m[3], 12)); if (d) return d; } }   // wav info
  for (const tag of ['TDRC', 'TDOR', 'TYER']) { i = find(head, tag); if (i >= 0) { const m = txt(head, i + 11, 24).match(/(\d{4})(?:-(\d\d)(?:-(\d\d))?)?/); if (m) { const d = ok(new Date(+m[1], m[2] ? +m[2] - 1 : 0, m[3] ? +m[3] : 1, 12)); if (d) return d; } } }   // mp3
} catch (e) {} return null; }
function dateFromName(name){
  let m = name.match(/(20\d{2})[-_. ]?(0[1-9]|1[0-2])[-_. ]?(0[1-9]|[12]\d|3[01])/); if (m) return new Date(+m[1], +m[2] - 1, +m[3], 12);
  m = name.match(/(0[1-9]|[12]\d|3[01])[-_.](0[1-9]|1[0-2])[-_.](20\d{2})/); if (m) return new Date(+m[3], +m[2] - 1, +m[1], 12);
  return null;
}

/* ---------- archive, baskets ---------- */
let index = shared.get('index', []);
let privates = store.get('private', {}), plays = store.get('plays', {}), last = store.get('last', {}), favs = store.get('favs', {});
let heard = store.get('heard', null), revive = store.get('revive', {});   // heard: full listens (a bud opens after one); revive: a dried flower being played back to life
if (!heard) { heard = {}; Object.keys(plays).forEach(id => { if (plays[id] > 0) heard[id] = 1; }); store.set('heard', heard); }   // sounds already played before this change count as heard
let entries = store.get('entries', []);   // what you wrote on a basket's tag and did on its slip
const saveEntries = () => store.set('entries', entries);
const gatheredOf = b => b.gathered || (b.gathered = []);
let baskets = store.get('baskets3', []);   // one basket per day per source: phones and laptop/iPad/other are never mixed
const saveBaskets = () => store.set('baskets3', baskets);
const days = () => baskets.filter(b => !b.patch).sort((a, b) => a.day < b.day ? -1 : a.day > b.day ? 1 : (a.src === 'phones' ? -1 : 1));
const patches = () => baskets.filter(b => b.patch);
const byKey = k => baskets.find(b => b.key === k);
const soundOf = id => index.find(x => x.id === id);
const nameOf = id => { const s = soundOf(id); return s ? (s.present ? 'now: ' + s.name : pretty(new Date(s.date))) : id; };
const basketName = b => b.patch ? b.name : b.day === iso(today()) ? 'today' : short(fromIso(b.day));

function fill(day, src){
  const n0 = fromIso(day), r = rng(day + src), start = new Date(n0.getFullYear(), n0.getMonth(), n0.getDate());
  const past = index.filter(s => new Date(s.date) < start && !s.present && sourceOf(s.id) === src); if (!past.length) return null;
  const chosen = [], shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const years = [...new Set(past.map(s => new Date(s.date).getFullYear()))].filter(y => y < n0.getFullYear()).sort((a, b) => b - a);
  for (const y of years) { const anchor = new Date(y, n0.getMonth(), n0.getDate(), 12);
    for (const s of shuffle(past.filter(s => Math.abs(new Date(s.date) - anchor) <= WINDOW_DAYS * DAY))) if (chosen.length < BASKET_SIZE && !chosen.includes(s)) chosen.push(s); }
  if (chosen.length < BASKET_SIZE) {
    const doy = d => { const t = new Date(d); return Math.floor((t - new Date(t.getFullYear(), 0, 0)) / DAY); }, td = doy(n0);
    const dist = s => { const dd = Math.abs(doy(s.date) - td); return Math.min(dd, 365 - dd) + r() * .5; };
    for (const s of past.filter(s => !chosen.includes(s)).sort((a, b) => dist(a) - dist(b))) { if (chosen.length >= BASKET_SIZE) break; chosen.push(s); }
  }
  return { key: day + '|' + src, day, src, ids: chosen.map(s => s.id) };
}
function makeBaskets(){
  if (!index.length) return false;
  const n0 = today(), early = n0.getHours() < ARRIVAL_HOUR, lastDay = new Date(n0.getFullYear(), n0.getMonth(), n0.getDate() - (early ? 1 : 0), 12);
  // baskets only from the day you start using it. one exception, done by hand once: opening the page with ?since=YYYY-MM-DD starts the garden on that day
  let first = (testDate && params.get('from')) || store.get('firstDay', null); if (!first) { first = iso(lastDay); store.set('firstDay', first); }
  const since = params.get('since'); if (since && /^\d{4}-\d{2}-\d{2}$/.test(since) && since < first) { first = since; store.set('firstDay', first); }
  const have = new Set(baskets.map(b => b.key)); let made = false;
  for (let d = fromIso(first); d <= lastDay; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 12)) {
    // one basket a day: phones about 70% of days, laptop/iPad/other the rest, and never more than 4 days in a row without laptop
    const day = iso(d); if (baskets.some(b => b.day === day && !b.patch)) continue;
    const prev = days(), run = (() => { let n = 0; for (let i = prev.length - 1; i >= 0 && prev[i].src === 'phones'; i--) n++; return n; })();
    let src = run >= 4 ? 'other' : (rng(day + 'which')() < .7 ? 'phones' : 'other');
    let b = fill(day, src); if (!b) { src = src === 'phones' ? 'other' : 'phones'; b = fill(day, src); } if (!b) continue;
    baskets.push(b); made = true; b.ids.forEach(id => logEvent('arrived', id, { basket: b.key }));
  }
  saveBaskets(); return made;
}

/* ---------- colours: one combo per day, shuffled freshly each month (colors.js) ---------- */
const PAL = (typeof COLORS !== 'undefined' && COLORS.length) ? COLORS : [['dream', '#730d08', '#68bcff']];
const months = {};
function monthOrder(ym){ if (months[ym]) return months[ym]; const r = rng('colors' + ym), o = PAL.map((_, i) => i);
  for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return months[ym] = o; }
function palOf(b){ return b.patch ? PAL[hash(b.key) % PAL.length] : PAL[monthOrder(b.day.slice(0, 7) + (b.src === 'other' ? 'o' : ''))[(+b.day.slice(8, 10) - 1) % PAL.length]]; }
function colorsOf(b){ const [, bg, ink, acc0] = palOf(b); return { bg, ink, acc: acc0 || mix(ink, bg, .35) }; }
// the ground takes today's colour too: today's background, deepened toward soil so the patches still stand on it
const TODAY_P = (() => { const d = iso(today()); return PAL[monthOrder(d.slice(0, 7))[(+d.slice(8, 10) - 1) % PAL.length]]; })();
const SOIL = mix(TODAY_P[1], '#1a0f08', .55), SOIL2 = mix(SOIL, '#ffffff', .08);
// today's main colour, lightened until it reads on the brown soil
function todayInk(){ const d = iso(today()), p = PAL[monthOrder(d.slice(0, 7))[(+d.slice(8, 10) - 1) % PAL.length]]; let c = p[2]; if (lumOf(c) < .45) c = p[1]; let k = 0; while (lumOf(c) < .5 && k++ < 8) c = mix(c, '#ffffff', .2); return c; }
// the one crayon texture used everywhere: the patches' fill
const lumOf = c => { const n = parseInt(c.slice(1), 16); return (.3 * (n >> 16) + .59 * (n >> 8 & 255) + .11 * (n & 255)) / 255; };
const paintTex = (g, mask, color, seed) => CR.speckle(g, mask, color, lumOf(color) < .3 ? mix(color, '#ffffff', .45) : mix(color, '#1a0f08', .6), lumOf(color) < .3 ? .75 : .55);   // one texture everywhere: the pink patch's speckle
/* basket styles: the kashmiri willow basket at five angles is the default; the gathering basket is kept; you can add your own from a photo */
const BMOUTH = {"5": {"cx": 0.6300612803837063, "lip": 0.4938080495356037, "top": 0.09597523219814241, "w": 0.26878612716763006}, "6": {"cx": 0.5224332669935781, "lip": 0.4283464566929134, "top": 0.10236220472440945, "w": 0.32794117647058824}, "7": {"cx": 0.41094793685526243, "lip": 0.37597503900156004, "top": 0.0998439937597504, "w": 0.3803863298662704}, "8": {"cx": 0.5695676757685122, "lip": 0.38557993730407525, "top": 0.10031347962382445, "w": 0.3699851411589896}, "9": {"cx": 0.40930085923284626, "lip": 0.46841294298921415, "top": 0.09553158705701079, "w": 0.29148629148629146}, "10": {"cx": 0.7121317840337652, "lip": 0.5241477272727273, "top": 0.09375, "w": 0.34257975034674065}, "11": {"cx": 0.6386059020923806, "lip": 0.38439306358381503, "top": 0.09248554913294797, "w": 0.48823529411764705}, "12": {"cx": 0.4910106519226497, "lip": 0.2687224669603524, "top": 0.11894273127753303, "w": 0.5209840810419681}, "13": {"cx": 0.47895876500945933, "lip": 0.2867647058823529, "top": 0.12205882352941176, "w": 0.5151079136690647}, "14": {"cx": 0.31235600879290726, "lip": 0.4703389830508475, "top": 0.09180790960451977, "w": 0.4056338028169014}, "0": {"cx": 0.515, "lip": 0.393, "top": 0.11, "w": 0.28}, "1": {"cx": 0.515, "lip": 0.393, "top": 0.11, "w": 0.28}, "2": {"cx": 0.515, "lip": 0.393, "top": 0.11, "w": 0.28}};
const STYLES = [{ id: 'willow', name: 'kashmiri willow 1', keys: ['5', '6', '7', '8', '9'] }, { id: 'willow3', name: 'kashmiri willow 2', keys: ['10', '11', '12', '13', '14'] }, { id: 'gathering', name: 'kashmiri willow 3', keys: ['0', '1', '2'] }];
let style = store.get('style', 'willow');
const styleOf = () => STYLES.find(s => s.id === style) || STYLES[0];
const keyOf = b => { const ks = styleOf().keys; return ks[hash(b.key + 'b') % ks.length]; };
/* where a recording came from decides its basket: the Phones folder -> kashmiri willow 1, everything else (laptop, iPad, other devices) -> kashmiri willow 2 */
const SOURCES = [{ id: 'phones', name: 'Phones, Zoom recorders, other close recorders', keys: ['5', '6', '7', '8', '9'] }, { id: 'other', name: 'Laptop, iPad, other', keys: ['0', '1', '2'] }];
const sourceOf = id => /(^|\/)[^\/]*(phone|recorder|close|zoom)[^\/]*\//i.test(String(id)) ? 'phones' : 'other';   // phones and close recorders share a basket
const groupsOf = b => b.src ? [{ src: SOURCES.find(x => x.id === b.src), ids: b.ids, k: SOURCES.find(x => x.id === b.src).keys[hash(b.key) % SOURCES.find(x => x.id === b.src).keys.length] }] : SOURCES.map(src => ({ src, ids: b.ids.filter(id => sourceOf(id) === src.id) })).filter(gp => gp.ids.length).map(gp => ({ ...gp, k: gp.src.keys[hash(b.key + gp.src.id) % gp.src.keys.length] }));
const mouthOf = k => BMOUTH[k] || { cx: .5, lip: .38, top: .1, w: .3 };

/* ---------- kinds of recording: each its own flower and colours ---------- */
const TYPES = ['daisy', 'puff', 'bell', 'tulip', 'aster', 'poppy'];   // quickest to bloom first, slowest last
const TYPE_COL = ['superjack', 'julie', 'hojicha', 'chai', 'dream', 'melodies'].map((n, i) => PAL.find(p => p[0] === n) || PAL[(i * 7) % PAL.length]);
function kindOf(id){ const parts = String(id).split('/'); const k = parts.length > 2 ? parts[1] : (parts.length > 1 ? parts[0] : (String(id).split('.').pop() || 'x')); return k.toLowerCase(); }
const LEN_STEPS = [15, 45, 120, 300, 900];   // seconds: under 15s a daisy … over 15 min a poppy
const typeOf = id => { const d = (soundOf(id) || {}).dur; if (!(d > 0)) return 0; let t = 0; while (t < LEN_STEPS.length && d >= LEN_STEPS[t]) t++; return t; };
const durOf = blob => new Promise(r => { const a = new Audio(), u = URL.createObjectURL(blob); a.preload = 'metadata'; const done = v => { URL.revokeObjectURL(u); r(v); }; a.onloadedmetadata = () => done(isFinite(a.duration) ? a.duration : 0); a.onerror = () => done(0); setTimeout(() => done(0), 4000); a.src = u; });
async function measureAll(){ let changed = false; for (const s of index) { if (s.dur != null) continue; const b = await soundBlob(s.id); s.dur = b ? await durOf(b) : 0; changed = true; } if (changed) { shared.set('index', index); L = null; layerKey = ''; if (view === 'garden') renderGarden(); } }
const GREEN = '#00973f', DRY = '#94562e', DEAD = '#5a3a1e';
function ageOf(id, b){ const t = last[id] || (b && !b.patch ? fromIso(b.day).getTime() : now()); return clamp((today() - t) / DAY / DIE_DAYS, 0, 1); }
const stemColor = a => a < .85 ? mix(GREEN, DRY, a / .85) : mix(DRY, DEAD, (a - .85) / .15);

/* ---------- pictures (crayon, white, recoloured as needed) ---------- */
const IMG = {};
const loadImages = () => Promise.all(Object.entries(ASSETS).map(([k, src]) => new Promise(r => { const i = new Image(); i.onload = i.onerror = () => r(); i.src = src; IMG[k] = i; })));
const drawn = new Map();   // sound id -> your own drawing (Image)
async function loadDrawn(){ for (const id of store.get('drawnIds', [])) { const blob = await idbGet('d:' + id); if (blob) { const i = new Image(); i.src = URL.createObjectURL(blob); await new Promise(r => { i.onload = i.onerror = r; }); drawn.set(id, i); } } }

/* ---------- views ---------- */
let view = 'garden', curKey = null, query = '', onlyFavs = false;
const cur = () => byKey(curKey);
const top = $('#top');
function say(t, ms){ const w = $('#words'); clearTimeout(w._h); w.textContent = t; w.hidden = !t; if (t && ms) w._h = setTimeout(() => { w.hidden = true; }, ms); }

/* crayon icons */
const ICON = {
  basket: (g, w, h, L) => { const cx = w / 2, cy = h / 2 + 3;
    L(Array.from({ length: 15 }, (_, i) => { const t = Math.PI + i / 14 * Math.PI; return [cx + 10 * Math.cos(t), cy - 6 + 12 * Math.sin(t)]; }), 3);   // the handle
    L(Array.from({ length: 25 }, (_, i) => [cx + 13 * Math.cos(i / 24 * 6.4), cy - 5 + 3.5 * Math.sin(i / 24 * 6.4)]), 3);
    L([[cx - 13, cy - 5], [cx - 12, cy + 3], [cx - 7, cy + 9], [cx + 7, cy + 9], [cx + 12, cy + 3], [cx + 13, cy - 5]], 3); L([[cx - 11, cy + 2], [cx + 11, cy + 2]], 2); },
  gear: (g, w, h, L) => { const cx = w / 2, cy = h / 2; L(Array.from({ length: 33 }, (_, k) => { const t = k / 32 * Math.PI * 2, R = (k >> 1) % 2 ? 9 : 13; return [cx + R * Math.cos(t), cy + R * Math.sin(t)]; })); L(Array.from({ length: 13 }, (_, i) => [cx + 4 * Math.cos(i / 12 * 6.4), cy + 4 * Math.sin(i / 12 * 6.4)])); },
  out: (g, w, h, L) => { const cx = w / 2; L([[cx, 7], [cx, 22]]); L([[cx - 6, 16], [cx, 23], [cx + 6, 16]]); L([[cx - 11, 21], [cx - 11, 28], [cx + 11, 28], [cx + 11, 21]]); },
  star: (g, w, h, L, filled) => { const pts = Array.from({ length: 11 }, (_, k) => { const R = k % 2 ? 5 : 12, a = -Math.PI / 2 + k * Math.PI / 5; return [w / 2 + R * Math.cos(a), h / 2 + 1 + R * Math.sin(a)]; });
    if (filled) { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.fillStyle = g.strokeStyle || '#ffd700'; g.fill(); } L(pts); },
  look: (g, w, h, L) => { L(Array.from({ length: 17 }, (_, i) => [w / 2 - 2 + 7 * Math.cos(i / 16 * 6.4), h / 2 - 2 + 7 * Math.sin(i / 16 * 6.4)])); L([[w / 2 + 3, h / 2 + 3], [w / 2 + 9, h / 2 + 9]], 3); },
  x: (g, w, h, L) => { L([[w * .28, h * .28], [w * .72, h * .72]], 4); L([[w * .72, h * .28], [w * .28, h * .72]], 4); },
  ok: (g, w, h, L) => { L([[w * .2, h * .52], [w * .42, h * .74], [w * .82, h * .26]], 4); },
  again: (g, w, h, L) => { L(Array.from({ length: 18 }, (_, i) => { const t = .5 + i / 17 * 5.2; return [w / 2 + w * .28 * Math.cos(t), h / 2 + h * .28 * Math.sin(t)]; }), 3); L([[w * .78, h * .22], [w * .78, h * .42], [w * .6, h * .4]], 3); },
  clock: (g, w, h, L) => { L(Array.from({ length: 22 }, (_, i) => [w / 2 + w * .32 * Math.cos(i / 21 * 6.4), h / 2 + h * .32 * Math.sin(i / 21 * 6.4)]), 3); L([[w / 2, h * .3], [w / 2, h / 2], [w * .64, h * .58]], 3); },
  walk: (g, w, h, L) => { const foot = (x, y, a) => { L(Array.from({ length: 14 }, (_, i) => { const t = i / 13 * 6.4; return [x + 3.2 * Math.cos(t) * Math.cos(a) - 6 * Math.sin(t) * Math.sin(a), y + 3.2 * Math.cos(t) * Math.sin(a) + 6 * Math.sin(t) * Math.cos(a)]; }), 2.4); }; foot(w * .38, h * .62, -.2); foot(w * .62, h * .36, .2); },
  share: (g, w, h, L) => { const cx = w / 2; L([[cx, h * .62], [cx, h * .18]], 3); L([[cx - 7, h * .3], [cx, h * .18], [cx + 7, h * .3]], 3); L([[w * .22, h * .5], [w * .22, h * .85], [w * .78, h * .85], [w * .78, h * .5]], 3); },
  newpatch: (g, w, h, L) => { L(Array.from({ length: 22 }, (_, i) => { const t = i / 21 * 6.3; return [w / 2 + 12 * Math.cos(t) * (1 + .08 * Math.sin(3 * t)), h / 2 + 1 + 9 * Math.sin(t)]; }), 2.5); L([[w / 2, h / 2 - 4], [w / 2, h / 2 + 6]], 2.5); L([[w / 2 - 5, h / 2 + 1], [w / 2 + 5, h / 2 + 1]], 2.5); },
  mic: (g, w, h, L, on) => { L(Array.from({ length: 22 }, (_, i) => { const t = i / 21 * 6.3; return [w / 2 + 5 * Math.cos(t), h / 2 - 5 + 8 * Math.sin(t)]; })); L(Array.from({ length: 12 }, (_, i) => { const t = i / 11 * Math.PI; return [w / 2 + 9 * Math.cos(t), h / 2 + 1 + 8 * Math.sin(t)]; })); L([[w / 2, h / 2 + 9], [w / 2, h / 2 + 14]]); L([[w / 2 - 6, h / 2 + 14], [w / 2 + 6, h / 2 + 14]]); },
  stop: (g, w, h, L) => { g.fillStyle = g.strokeStyle; g.fillRect(w / 2 - 8, h / 2 - 8, 16, 16); L([[w / 2 - 8, h / 2 - 8], [w / 2 + 8, h / 2 - 8], [w / 2 + 8, h / 2 + 8], [w / 2 - 8, h / 2 + 8], [w / 2 - 8, h / 2 - 8]]); },
  upload: (g, w, h, L) => { L([[w / 2, h / 2 + 5], [w / 2, h / 2 - 11]]); L([[w / 2 - 6, h / 2 - 5], [w / 2, h / 2 - 11], [w / 2 + 6, h / 2 - 5]]); L([[w / 2 - 11, h / 2 + 2], [w / 2 - 11, h / 2 + 11], [w / 2 + 11, h / 2 + 11], [w / 2 + 11, h / 2 + 2]]); },
  torch: (g, w, h, L, filled) => { const cx = w / 2 + 1, cy = h / 2 + 1, a = Math.PI / 4, T = p => p.map(([u, v]) => [cx + u * Math.cos(a) - v * Math.sin(a), cy + u * Math.sin(a) + v * Math.cos(a)]);
    const body = T([[-2, -4.5], [12, -4.5], [12, 4.5], [-2, 4.5]]), head = T([[-8, -8.5], [-2, -4.5], [-2, 4.5], [-8, 8.5]]);
    if (filled) { g.fillStyle = g.strokeStyle || '#ffd700'; [body, head].forEach(p => { g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); }); }
    L([...body, body[0]], 2); L([...head, head[0]], 2); L(T([[-11, -9], [-13.5, -11.5]]), 1.6); L(T([[-12, 0], [-15, 0]]), 1.6); L(T([[-11, 9], [-13.5, 11.5]]), 1.6); },
  help: (g, w, h, L) => { L([[w * .32, h * .34], [w * .36, h * .22], [w * .5, h * .16], [w * .64, h * .22], [w * .66, h * .36], [w * .56, h * .48], [w * .5, h * .56], [w * .5, h * .66]], 3.5); L([[w * .49, h * .8], [w * .51, h * .84]], 5); },
};
function iconBtn(name, label, color, onclick, opt){
  const b = document.createElement('button'); b.setAttribute('aria-label', label); b.title = label;
  const c = document.createElement('canvas'); c.className = 'ic'; b.appendChild(c); b.onclick = onclick;
  requestAnimationFrame(() => CR.icon(c, color, (g, w, h, L) => { g.strokeStyle = color; ICON[name](g, w, h, L, opt); }, hash(name)));
  return b;
}
function renderTop(){
  top.innerHTML = '';
  const ink = todayInk();   // the top bar always uses today's colour, so it reads on every day document.documentElement.style.setProperty('--ink', ink);
  if (view === 'garden') {
    const bb = iconBtn('basket', waiting().length ? 'a basket is waiting' : 'Carrier Baskets', ink, () => { const w = waiting()[0]; if (w && byKey(w.basket)) { go(w.basket); setTimeout(() => openTag(byKey(w.basket)), 60); } }); if (waiting().length) bb.classList.add('dot'); top.append(bb);
    const mid = document.createElement('div'); mid.className = 'grow';
    mid.innerHTML = `<label class="search"><canvas class="frame"></canvas><canvas class="ic"></canvas><input id="q" type="search" placeholder="date, place, kind, words" aria-label="search the garden" value="${esc(query)}"><span class="n" id="qn"></span></label>`;
    top.append(mid);
    requestAnimationFrame(() => { const f = mid.querySelector('.frame'), w = f.clientWidth, h = f.clientHeight;
      CR.icon(f, ink, (g, W, H, L) => L([[3, 3], [W - 3, 4], [W - 4, H - 3], [4, H - 4], [3, 3]], 2.5), 7);
      CR.icon(mid.querySelector('.ic'), ink, (g, W, H, L) => ICON.look(g, W, H, L), 8); });
    const q = mid.querySelector('#q'); q.oninput = () => { query = q.value; q.classList.toggle('who', /(^|\s)@\S/.test(query)); renderGarden(); };
    top.append(iconBtn('newpatch', 'new patch', '#f2e6cc', newPatch));
    top.append(iconBtn('star', onlyFavs ? 'show all patches' : 'show only favourites', '#ffd700', () => { onlyFavs = !onlyFavs; renderTop(); renderGarden(); }, onlyFavs));
    top.append(iconBtn('walk', 'Sonic Garden', ink, () => { location.href = 'walk.html' + location.search; }));
    top.append(iconBtn('help', 'how it works', ink, helpCard));
    top.append(iconBtn('gear', 'setup', ink, setupCard));
  } else {
    const b = cur();
    const bb = iconBtn('basket', 'Carrier Baskets', ink, () => goGarden()); if (waiting().length) bb.classList.add('dot'); top.append(bb);
    const mid = document.createElement('div'); mid.className = 'grow'; mid.textContent = b ? basketName(b) : ''; top.append(mid);
    if (b && b.patch) { mid.title = 'tap to rename'; mid.style.cursor = 'text'; mid.onclick = () => { const inp = document.createElement('input'); inp.value = b.name; inp.setAttribute('aria-label', 'rename this patch');
      inp.style.cssText = 'font:inherit;color:inherit;background:none;border:0;border-bottom:2px solid currentColor;outline:0;text-align:center;width:min(60vw,320px)'; mid.textContent = ''; mid.append(inp); inp.focus(); inp.select();
      const done = ok => { const v = inp.value.trim(); if (ok && v && v !== b.name) { logEvent('patch_renamed', '', { basket: b.key, from: b.name, to: v }); b.dir = b.dir || b.name; b.name = v; saveBaskets(); } renderTop(); };
      inp.onkeydown = ev => { if (ev.key === 'Enter') done(true); if (ev.key === 'Escape') done(false); }; inp.onblur = () => done(true); }; }
    if (b.patch) { const CREAM = '#f2e6cc'; top.append(iconBtn(recorder ? 'stop' : 'mic', recorder ? 'stop recording' : 'record into this patch', CREAM, () => recorder ? stopRecording() : startRecording(b))); top.append(iconBtn('upload', 'add recordings to this patch', CREAM, () => uploadInto(b))); }
    const tb = iconBtn('torch', torchOn ? 'put the torch down' : 'pick up the torch', '#ffd700', () => { torchOn = !torchOn; logEvent(torchOn ? 'torch_on' : 'torch_off'); renderTop(); }, torchOn); top.append(tb);
    top.append(iconBtn('star', favs[b.key] ? 'unfavourite' : 'favourite', '#ffd700', () => { if (favs[b.key]) delete favs[b.key]; else favs[b.key] = true; store.set('favs', favs); logEvent(favs[b.key] ? 'favourited' : 'unfavourited', '', { basket: b.key }); renderTop(); }, !!favs[b.key]));
    top.append(iconBtn('help', 'how it works', ink, helpCard));
    top.append(iconBtn('gear', 'setup', ink, setupCard));
  }
}

/* =================== all baskets: patches that fit together like a hand-drawn map =================== */
const quilt = $('#quilt'), wrap = $('#wrap');
let Q = null;   // the last layout: owner grid, scale, sites
function matches(b){
  const toks = query.toLowerCase().split(/\s+/).filter(Boolean); if (!toks.length) return true;
  const hay = [basketName(b), b.patch ? b.name : pretty(fromIso(b.day)), b.patch ? '' : MONTHS_FULL[fromIso(b.day).getMonth()], favs[b.key] ? 'favourite' : '',
    ...b.ids.flatMap(id => { const s = soundOf(id) || {}; const d = s.date ? new Date(s.date) : null; return [s.name || '', id, kindOf(id), TYPES[typeOf(id)], ...(people[id] || []).map(p => '@' + p.name), d ? pretty(d) + ' ' + MONTHS_FULL[d.getMonth()] + ' ' + d.getFullYear() : '']; })].join(' ').toLowerCase();
  return toks.every(t => hay.includes(t));
}
function renderGarden(){
  const list = [...patches().slice().sort((a, c) => (c.made || '') < (a.made || '') ? -1 : 1), ...days().slice().reverse()].filter(b => !onlyFavs || favs[b.key]);   // patches you made first, newest on top; then the days, newest first   // favourites: only those, a view of their own
  if (onlyFavs && !list.length) say('no favourite patches yet. open a patch and tap its star', 5000);
  const Wc = Math.min(1400, $('#garden').clientWidth || innerWidth), dpr = Math.min(devicePixelRatio || 1, 2);
  if (!list.length) { quilt.width = 1; quilt.height = 1; wrap.querySelectorAll('.lab').forEach(e => e.remove()); return; }
  const cols = Math.max(2, Math.min(list.length, Math.floor(Wc / 300))), rows = Math.ceil(list.length / cols);
  const pad = 26, cw = (Wc - pad * 2) / cols, ch = 250, Hc = pad + rows * ch + pad;
  const q = 2, w = Math.ceil(Wc / q), h = Math.ceil(Hc / q), r = rng('sites' + list.length);
  const sites = list.map((b, i) => ({ b, x: pad + cw * (i % cols + .5) + (r() - .5) * cw * .2, y: pad + ch * (Math.floor(i / cols) + .5) + (r() - .5) * ch * .2 }));
  // nearest site, with the ground warped so the borders curve gently like the edges of patches
  const own = new Int16Array(w * h).fill(-1);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const X = x * q, Y = y * q, wx = 44 * Math.sin(Y * .0105 + 1.3) + 24 * Math.sin(X * .0085 + Y * .0155) + 12 * Math.sin(X * .021 - Y * .017 + 2) + 6 * Math.sin(X * .04 + Y * .03);
    const wy = 44 * Math.sin(X * .0095 + .4) + 24 * Math.sin(Y * .0115 - X * .0145 + 1) + 12 * Math.sin(Y * .023 + X * .014 + 5) + 6 * Math.sin(Y * .045 - X * .03 + 3);
    const ex = Math.min(X - 6, Wc - 6 - X), ey = Math.min(Y - 6, Hc - 6 - Y);
    if (Math.min(ex, ey) < 10 + 9 * Math.sin(X * .011 + Y * .017) + 6 * Math.sin(X * .031 - Y * .023 + 2)) continue;   // a ragged outer edge
    let bd = 1e9, bi = -1; for (let i = 0; i < sites.length; i++) { const d = Math.hypot(X + wx - sites[i].x, Y + wy - sites[i].y); if (d < bd) { bd = d; bi = i; } }
    own[y * w + x] = bi;
  }
  { const R = 6, src = own.slice(), cnt = new Int16Array(sites.length + 1);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = y * w + x; if (src[k] < 0) continue; cnt.fill(0); let best = src[k], bc = 0;
      for (let dy = -R; dy <= R; dy += 2) for (let dx = -R; dx <= R; dx += 2) { if (dx * dx + dy * dy > R * R) continue; const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue; const v = src[ny * w + nx]; if (v < 0) continue; if (++cnt[v] > bc) { bc = cnt[v]; best = v; } }
      own[k] = best; } }   // rounds every corner so the borders are only curves
  // keep each piece in one piece
  const seen = new Uint8Array(w * h);
  for (let k = 0; k < w * h; k++) { if (own[k] < 0 || seen[k]) continue; const i = own[k], comp = [k]; seen[k] = 1;
    for (let c = 0; c < comp.length; c++) { const p = comp[c], px = p % w, py = (p / w) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = px + dx, ny = py + dy, n = ny * w + nx; if (nx >= 0 && ny >= 0 && nx < w && ny < h && !seen[n] && own[n] === i) { seen[n] = 1; comp.push(n); } } }
    sites[i].comps = sites[i].comps || []; sites[i].comps.push(comp); }
  sites.forEach((s, i) => { if (!s.comps) return; s.comps.sort((a, b) => b.length - a.length); s.comps.slice(1).forEach(c => c.forEach(p => { const px = p % w, py = (p / w) | 0; let nb = -1; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = (py + dy) * w + px + dx; if (own[n] >= 0 && own[n] !== i) nb = own[n]; } own[p] = nb; })); });
  // distance inwards from each piece's edge, to seat the basket in the widest part
  const dist = new Float32Array(w * h).fill(0), qd = [];
  for (let k = 0; k < w * h; k++) { if (own[k] < 0) continue; const px = k % w, py = (k / w) | 0; let edge = false; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = px + dx, ny = py + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= h || own[ny * w + nx] !== own[k]) edge = true; } if (edge) { dist[k] = 1; qd.push(k); } }
  for (let c = 0; c < qd.length; c++) { const p = qd[c], px = p % w, py = (p / w) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = px + dx, ny = py + dy, n = ny * w + nx; if (nx >= 0 && ny >= 0 && nx < w && ny < h && own[n] === own[p] && !dist[n]) { dist[n] = dist[p] + 1; qd.push(n); } } }
  sites.forEach(s => { s.best = 0; s.cx = s.x; s.cy = s.y; });
  for (let k = 0; k < w * h; k++) { const i = own[k]; if (i < 0) continue; const s = sites[i], px = k % w, py = (k / w) | 0; const score = dist[k] - Math.hypot(px * q - s.x, py * q - s.y) / q * .08; if (score > s.best) { s.best = score; s.cx = px * q; s.cy = py * q; } }
  Q = { own, w, h, q, sites };
  // paint
  quilt.width = Wc * dpr; quilt.height = Hc * dpr; quilt.style.width = Wc + 'px'; quilt.style.height = Hc + 'px'; wrap.style.width = Wc + 'px';
  const g = quilt.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.imageSmoothingEnabled = true;
  const W2 = Wc, H2 = Hc;
  const soilMask = CR.mk(W2, H2); { const m = soilMask.getContext('2d'); m.fillStyle = '#fff'; m.fillRect(0, 0, W2, H2); }
  g.fillStyle = SOIL; g.fillRect(0, 0, W2, H2); paintTex(g, soilMask, SOIL, 'soil', -.35);
  const lowMask = CR.mk(w, h), lm = lowMask.getContext('2d');
  sites.forEach((s, i) => {
    const b = s.b, C = colorsOf(b), on = matches(b), who = /(^|\s)@\S/.test(query), fade = on ? 0 : (who ? .93 : .72);
    const bg = mix(C.bg, SOIL, fade), ink = mix(C.ink, SOIL, fade);
    // this piece's shape, with a thin seam of soil around it
    const im = lm.createImageData(w, h), edge = lm.createImageData(w, h);
    for (let k = 0; k < w * h; k++) { if (own[k] !== i) continue; const px = k % w, py = (k / w) | 0; let inner = true;
      for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const nx = px + dx, ny = py + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= h || own[ny * w + nx] !== i) inner = false; }
      if (inner) im.data[k * 4 + 3] = 255; else edge.data[k * 4 + 3] = 255; }
    lm.clearRect(0, 0, w, h); lm.putImageData(im, 0, 0);
    const M = CR.mk(W2, H2), mg = M.getContext('2d'); mg.imageSmoothingEnabled = true; mg.imageSmoothingQuality = 'high'; mg.filter = 'blur(.6px)'; mg.drawImage(lowMask, 0, 0, W2, H2);
    lm.clearRect(0, 0, w, h); lm.putImageData(edge, 0, 0);
    const E = CR.mk(W2, H2), eg = E.getContext('2d'); eg.imageSmoothingEnabled = true; eg.filter = 'blur(.5px)'; eg.drawImage(lowMask, 0, 0, W2, H2);
    const L = CR.mk(W2, H2), lg = L.getContext('2d');
    paintTex(lg, M, bg, b.key, -.6 + (i % 5) * .25);
    CR.colorIn(lg, E, (who && on) ? '#ffd700' : mix(bg, ink, .5), b.key + 'e', 3, 2, .9);
    if (who && on) { const E2 = CR.mk(W2, H2), e2 = E2.getContext('2d'); e2.filter = 'blur(2.5px)'; e2.drawImage(E, 0, 0); e2.filter = 'none'; e2.globalCompositeOperation = 'source-in'; e2.fillStyle = '#fff'; e2.fillRect(0, 0, W2, H2); CR.colorIn(lg, E2, '#ffd700', b.key + 'r', 3, 2, .9); }   // a person's patches get a yellow edge (23 Dec)
    g.drawImage(L, 0, 0, W2, H2);
    // a small basket per source, each with its own flowers and seeds
    const groups = groupsOf(b), nG = Math.max(1, groups.length), bw = Math.min(86, Math.max(50, s.best * q * .9)) * (nG > 1 ? .8 : 1); let bh = bw;
    groups.forEach((gp, gi) => { const kk = gp.k, img = IMG['basket' + kk]; bh = bw * img.height / img.width;
      const bx0 = s.cx - bw / 2 + (gi - (nG - 1) / 2) * bw * 1.05, by0 = s.cy - bh / 2 - 8;
      g.drawImage(CR.tint(IMG['bfill' + kk], mix(mix(C.ink, '#000000', .7), SOIL, fade)), bx0, by0, bw, bh);
      g.drawImage(CR.tint(img, ink), bx0, by0, bw, bh);
      const mo = mouthOf(kk), ids = gp.ids.filter(id => gatheredOf(b).includes(id));
      ids.forEach((id, j) => { const pl = plays[id] || 0;
        const t = TYPES[typeOf(id)], tc = TYPE_COL[typeOf(id)], a = ageOf(id, b), wilt = a > .6 ? (a - .6) / .4 : 0, fh = bh * (.5 + .16 * Math.sqrt(pl)), fw = fh * 420 / 900;
        const fx = bx0 + bw * mo.cx + (j - (ids.length - 1) / 2) * bw * mo.w * .28, fy = by0 + bh * mo.lip;
        g.save(); g.globalAlpha = on ? 1 : .3; g.translate(fx, fy); g.rotate(((hash(id) % 2) ? 1 : -1) * wilt * .55);
        g.drawImage(CR.tint(IMG['stem_' + t], stemColor(a)), -fw / 2, -fh, fw, fh); g.drawImage(CR.tint(IMG['head_' + t], mix(tc[2], DRY, wilt * .85)), -fw / 2, -fh, fw, fh); g.drawImage(CR.tint(IMG['ctr_' + t], mix(tc[3] || tc[1], DEAD, wilt * .8)), -fw / 2, -fh, fw, fh); g.restore(); });
    });
    s.lab = { x: s.cx, y: s.cy + bh / 2 - 2, ink, text: basketName(b) };
    if (favs[b.key]) { const sx = s.cx + bw * .75, sy = s.cy - bh * .55; const pts = Array.from({ length: 11 }, (_, k) => { const R = k % 2 ? 6 : 14, a = -Math.PI / 2 + k * Math.PI / 5; return [sx + R * Math.cos(a), sy + R * Math.sin(a)]; });
      g.save(); g.beginPath(); pts.forEach(([x, y], k) => k ? g.lineTo(x, y) : g.moveTo(x, y)); g.fillStyle = mix('#ffd700', SOIL, fade); g.fill(); g.restore(); CR.line(g, pts, 3, mix('#c9a400', SOIL, fade), b.key + 's'); }
    if (bee.key === b.key && bee.awake) g.drawImage(IMG.bee, s.cx + bw * .45, s.cy - bh * .9, 34, 27);
  });
  wrap.querySelectorAll('.lab').forEach(e => e.remove());
  sites.forEach(s => { if (!s.lab) return; const d = document.createElement('div'); d.className = 'lab'; d.style.left = s.lab.x + 'px'; d.style.top = s.lab.y + 'px'; d.style.color = s.lab.ink; d.textContent = s.lab.text; wrap.appendChild(d); });
  const n = list.filter(matches).length, qn = $('#qn'); if (qn) qn.textContent = (query || onlyFavs) ? n + (n === 1 ? ' patch' : ' patches') : '';
}
function pieceAt(e){ if (!Q) return null; const r = quilt.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / Q.q), y = Math.floor((e.clientY - r.top) / Q.q); const i = Q.own[y * Q.w + x]; return i >= 0 ? Q.sites[i].b : null; }
quilt.addEventListener('click', e => { const b = pieceAt(e); if (b) go(b.key); });
quilt.addEventListener('contextmenu', e => { const b = pieceAt(e); if (!b) return; e.preventDefault(); if (favs[b.key]) delete favs[b.key]; else favs[b.key] = true; store.set('favs', favs); renderGarden(); });

/* =================== one basket: its patch, the basket, its flowers, the bee =================== */
const dcv = $('#dcv'), dg = dcv.getContext('2d');
let L = null;   // layout of the open basket
let layer = null, layerKey = '';
function layoutDay(b){
  const W = innerWidth, H = innerHeight, cx = W / 2, cy = H * .58;
  const rx = Math.min(W * .44, H * .95), ry = Math.min(H * .34, rx * .62);
  const gp = groupsOf(b)[0] || { k: '5' }, kk = gp.k, mo = mouthOf(kk), ar = IMG['basket' + kk].height / IMG['basket' + kk].width;
  const bw = clamp(rx * .3, 90, 180), bh = bw * ar, bx = cx + rx * .5 - bw / 2, by = cy + ry * .55 - bh;
  const bk = { k: kk, mo, bx, by, bw, bh, src: gp.src }, flowers = [], got = gatheredOf(b);
  // each sound gets its own spot in the soil, the same spot every time, away from the basket and from each other
  const spots = [], r = rng('soil' + b.key);
  b.ids.forEach(id => { let best = null, bd = -1;
    for (let k = 0; k < 40; k++) { const u = (r() * 2 - 1) * .82, v = (r() * 2 - 1) * .62, x = cx + u * rx, y = cy + v * ry + ry * .2;
      if ((u * u) / .7 + (v * v) / .5 > 1) continue; const clear = Math.min(Math.hypot(x - (bx + bw / 2), (y - (by + bh)) * 1.6) - bw * .8, ...spots.map(p => Math.hypot(p.x - x, (p.y - y) * 1.4) - 70));
      if (clear > bd) { bd = clear; best = { x, y }; } }
    spots.push(best || { x: cx, y: cy }); });
  const inBasket = b.ids.filter(id => got.includes(id));
  b.ids.forEach((id, j) => { const pl = plays[id] || 0, sp = spots[j], h = ry * (.62 + .14 * Math.sqrt(pl));
    if (got.includes(id)) { const n = inBasket.indexOf(id), m = inBasket.length;
      flowers.push({ id, gathered: true, sx: sp.x, sy: sp.y, x: bx + bw * mo.cx + (n - (m - 1) / 2) * bw * mo.w * .3, base: by + bh * mo.lip, h: bh * (.7 + .12 * Math.sqrt(pl)), pl, open: true }); }
    else flowers.push({ id, x: sp.x, base: sp.y, h, ry, pl, open: !!heard[id] }); });
  flowers.sort((p, q) => (p.gathered ? 1e5 : p.base) - (q.gathered ? 1e5 : q.base));
  return { W, H, cx, cy, rx, ry, flowers, baskets: [bk], bx, by, bw, bh, k: kk, mo };
}
// the patch and its edge, drawn exactly the way the patches in all baskets are: worked out at half size, the edge band found from the pixels, scaled up and softened
function patchMasks(pts, W, H){ const q = 2, w = Math.ceil(W / q), h = Math.ceil(H / q), low = CR.mk(w, h), lg = low.getContext('2d');
  lg.beginPath(); pts.forEach(([x, y], i) => i ? lg.lineTo(x / q, y / q) : lg.moveTo(x / q, y / q)); lg.closePath(); lg.fillStyle = '#fff'; lg.fill();
  const src = lg.getImageData(0, 0, w, h).data, own = k => src[k * 4 + 3] > 127, im = lg.createImageData(w, h), edge = lg.createImageData(w, h), out = lg.createImageData(w, h);
  const N = [[2, 0], [-2, 0], [0, 2], [0, -2], [1, 1], [-1, -1], [1, -1], [-1, 1]];
  for (let k = 0; k < w * h; k++) { const px = k % w, py = (k / w) | 0, mine = own(k); let near = false;
    for (const [dx, dy] of N) { const nx = px + dx, ny = py + dy, o = nx >= 0 && ny >= 0 && nx < w && ny < h && own(ny * w + nx); if (o !== mine) near = true; }
    if (mine) (near ? edge : im).data[k * 4 + 3] = 255; else if (near) out.data[k * 4 + 3] = 255; }   // out: where the next patch's edge would sit
  const up = (data, blur) => { lg.clearRect(0, 0, w, h); lg.putImageData(data, 0, 0); const c = CR.mk(W, H), g = c.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.filter = 'blur(' + blur + 'px)'; g.drawImage(low, 0, 0, W, H); return c; };
  return { M: up(im, .6), E: up(edge, .5), O: up(out, .5) }; }
function paintPatch(g, pts, W, H, C, key){ const { M, E, O } = patchMasks(pts, W, H); paintTex(g, M, C.bg, key); CR.colorIn(g, E, mix(C.bg, C.ink, .5), key + 'e', 3, 2, .9);
  CR.colorIn(g, O, mix(SOIL, C.ink, .35), key + 'o', 3, 2, .9); }   // the seam is two edges wide in all baskets: this patch's, and the soil's beside it
function paintLayer(b){
  const dpr = Math.min(devicePixelRatio || 1, 2), C = colorsOf(b), { W, H } = L;
  const c = CR.mk(W * dpr, H * dpr), g = c.getContext('2d'); g.scale(dpr, dpr);
  const full = CR.mk(W, H); { const m = full.getContext('2d'); m.fillStyle = '#fff'; m.fillRect(0, 0, W, H); }
  g.fillStyle = SOIL; g.fillRect(0, 0, W, H); paintTex(g, full, SOIL, 'soil-day', -.35);
  const pts = CR.blob(L.cx, L.cy, L.rx, L.ry, b.key, 120, .7);
  paintPatch(g, pts, W, H, C, b.key);
  // the basket: a solid body coloured in with the third colour, the weave drawn over it in the main colour
  const out = CR.mk(c.width, c.height); out.getContext('2d').drawImage(c, 0, 0); return out;
}
function shadowUnder(g, sx, sy, bw){ const gr = g.createRadialGradient(sx, sy, 2, sx, sy, bw * .62); gr.addColorStop(0, 'rgba(10,5,2,.5)'); gr.addColorStop(1, 'rgba(10,5,2,0)'); g.save(); g.translate(sx, sy); g.scale(1, .28); g.translate(-sx, -sy); g.fillStyle = gr; g.beginPath(); g.arc(sx, sy, bw * .62, 0, 7); g.fill(); g.restore(); }
const pics = new Map();   // small crayon pictures drawn once: buds, sprouts, cut stems
function pic(key, w, h, draw){ let c = pics.get(key); if (!c) { c = mk(w * 2, h * 2); const g = c.getContext('2d'); g.scale(2, 2); draw(g, w, h); pics.set(key, c); } return c; }
function budPic(id, h){ const ti = typeOf(id), tc = TYPE_COL[ti], W = 40, H = Math.round(h);
  return pic('bud' + id + H, W, H, (g, w, hh) => { const x = w / 2, r = rng('bud' + id), pts = [];
    for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push([x + Math.sin(t * 2 + r()) * 4 * (1 - t), hh - 2 - (hh - 16) * t]); }
    CR.line(g, pts, 4, GREEN, 'bs' + id, 2, 1); g.fillStyle = mix(tc[2], GREEN, .35); g.beginPath(); g.ellipse(x - 1, 12, 5, 9, 0, 0, 7); g.fill();
    CR.line(g, [[x - 7, 20], [x - 2, 9]], 3, GREEN, 'b1' + id, 1, .6); CR.line(g, [[x + 6, 20], [x + 1, 9]], 3, GREEN, 'b2' + id, 1, .6); }); }
function sproutPic(id){ return pic('sprout' + id, 70, 70, (g, w, h) => { const x = w / 2, base = h - 4, hh = 44, dark = mix(GREEN, '#0a2a10', .45), light = mix(GREEN, '#d8f08a', .45);
  const st = []; for (let i = 0; i <= 10; i++) { const t = i / 10; st.push([x + Math.sin(t * 2.2) * 4 * (1 - t) - 3 * t, base - hh * t]); } CR.line(g, st, 4, mix(GREEN, '#7a9a2a', .25), 'sp' + id, 3, 1);
  const leaf = (len, wid, ang, k) => { const pts = []; for (let i = 0; i <= 20; i++) { const t = i / 20; pts.push([t * len, Math.sin(t * Math.PI) * wid * (1 - .35 * t)]); } for (let i = 20; i >= 0; i--) { const t = i / 20; pts.push([t * len, -Math.sin(t * Math.PI) * wid * .75 * (1 - .35 * t)]); }
    const c = Math.cos(ang), s2 = Math.sin(ang), P = pts.map(([a, b2]) => [x - 3 + a * c - b2 * s2, base - hh + a * s2 + b2 * c]); g.save(); g.beginPath(); P.forEach(([a, b2], i) => i ? g.lineTo(a, b2) : g.moveTo(a, b2)); g.closePath(); g.fillStyle = k ? GREEN : mix(GREEN, '#3aa040', .3); g.fill(); g.restore(); CR.line(g, P.concat([P[0]]), 1.6, dark, 'lo' + id + k, 1, .7); };
  leaf(20, 8, -2.55, 0); leaf(18, 7, -.45, 1); g.fillStyle = light; g.beginPath(); g.ellipse(x - 3, base - hh - 4, 2.5, 4, 0, 0, 7); g.fill();
  g.fillStyle = '#2e2010'; const r = rng('cr' + id); for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse(x + (r() - .5) * 22, base + 1 + r() * 2, 2 + r() * 2, 1.2 + r(), r() * 3, 0, 7); g.fill(); } }); }
function stubPic(id){ return pic('stub' + id, 16, 30, (g, w, h) => { CR.line(g, [[w / 2, h - 2], [w / 2 + 1, h - 14], [w / 2 + 3, h - 24]], 4, GREEN, 'st' + id, 2, 1); g.fillStyle = mix(GREEN, '#e8f0a0', .4); g.beginPath(); g.ellipse(w / 2 + 3, h - 24, 3, 1.5, -.4, 0, 7); g.fill(); }); }
function bloom(g, id, x, base, h, a, lean){   // the crayon flower itself, dried and leaning as it ages
  const wilt = a > .6 ? (a - .6) / .4 : 0, t = TYPES[typeOf(id)], tc = TYPE_COL[typeOf(id)], w = h * 420 / 900, mine = drawn.get(id);
  g.save(); g.translate(x, base); g.rotate(lean * wilt * .55);
  if (mine) { const mw = h * mine.width / mine.height; g.drawImage(mine, -mw / 2, -h, mw, h); }
  else { g.drawImage(CR.tint(IMG['stem_' + t], stemColor(a)), -w / 2, -h, w, h); g.drawImage(CR.tint(IMG['head_' + t], mix(tc[2], DRY, wilt * .85)), -w / 2, -h, w, h); g.drawImage(CR.tint(IMG['ctr_' + t], mix(tc[3] || tc[1], DEAD, wilt * .8)), -w / 2, -h, w, h); }
  g.restore(); return { x: x + lean * wilt * h * .3, y: base - h * .72 };
}
function drawFlower(g, f, b){
  const id = f.id, side = (hash(id) % 2) ? 1 : -1, listening = bee.on && bee.on.id === id && bee.state === 'sit';
  if (f.gathered) { g.drawImage(stubPic(id), f.sx - 8, f.sy - 30, 16, 30); }
  if (f.drag) { bloom(g, id, f.drag.x, f.drag.y + f.h * .5, f.h * .8, 0, side); return; }
  if (!f.open) {   // a bud: not heard all the way through yet. while the bee listens it opens.
    const p = listening ? clamp(audio.duration ? audio.currentTime / audio.duration : 0, 0, 1) : 0, bh = f.h * .62;
    if (p > .05) { g.save(); g.globalAlpha = 1 - p; g.drawImage(budPic(id, bh), f.x - 20, f.base - bh, 40, bh); g.restore(); g.save(); g.globalAlpha = p; bloom(g, id, f.x, f.base, bh + (f.h - bh) * p, 0, side); g.restore(); }
    else g.drawImage(budPic(id, bh), f.x - 20, f.base - bh, 40, bh);
    f.box = { x: f.x - 18, y: f.base - bh, w: 36, h: bh }; f.head = { x: f.x, y: f.base - bh + 10 }; return; }
  const dry = !f.gathered && revive[id] === 1, a = dry ? 1 : ageOf(id, b);
  f.head = bloom(g, id, f.x, f.base, f.h, a, side);
  if (dry) g.drawImage(sproutPic(id), f.x + 4, f.base - 66, 70, 70);   // one listen after drying: a sprout comes up at its base
  f.box = { x: f.x - f.h * .2, y: f.base - f.h, w: f.h * .4, h: f.h };
}

// where an unheard sound's seed sits: along the front lip of the opening, spread across it
function seedSpot(f){
  const B = f.bk || L, seeds = L.flowers.filter(x => !x.pl && x.bk === f.bk), k = seeds.indexOf(f), n = Math.max(1, seeds.length);
  const u = n === 1 ? 0 : (k / (n - 1)) * 1.6 - .8, rr = rng('spot' + f.id);   // along the front curve of the opening, a little uneven
  const mo = B.mo;   // along the front lip of this basket's opening
  return { x: B.bx + B.bw * (mo.cx + u * mo.w * .42) + (rr() - .5) * 4, y: B.by + B.bh * mo.lip - 4 - Math.abs(u) * B.bh * .03 + (rr() - .5) * 3 };
}
function drawSeed(g, x, y, r, id, size = 20){   // one of the five crayon seeds you picked, in one brown
  const img = IMG['seedk' + (hash(id) % 5)], a = ((hash(id + 'a') % 100) / 100 - .5) * 1.2, w = size,   // a third of the bee's width
    h = w * img.height / img.width;
  g.save(); g.translate(x, y); g.rotate(a); g.drawImage(CR.tint(img, '#6b4423'), -w / 2, -h / 2, w, h); g.restore();
}
/* the bee */
const audio = $('#audio');
const bee = { key: null, x: 0, y: 0, on: null, target: null, route: [], state: 'sleep', awake: false, face: 1, t: 0 };
const broken = {}; let counted = false, currentURL = null;
let beeMode = store.get('beeMode', 'order'), beeRest = 0, recent = store.get('recent', []);
function beeOrder(){
  if (beeMode === 'wander') { const b = cur() && !cur().patch ? cur() : days().slice(-1)[0]; if (!b) return [];
    const ids = b.ids.filter(id => !privates[id] && !broken[id]), r = Math.random, pool = ids.filter(id => !recent.slice(0, 2).includes(id)), use = pool.length ? pool : ids;
    for (let i = use.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [use[i], use[j]] = [use[j], use[i]]; } return use.map(id => ({ key: b.key, id })); }
  const o = []; for (const b of days().slice().reverse()) b.ids.filter(id => !privates[id]).sort((a, c) => (plays[a] || 0) - (plays[c] || 0)).forEach(id => o.push({ key: b.key, id })); return o; }
function planRoute(){ bee.route = beeOrder(); bee.target = null; }
// wander to other patches (23 Dec): after 3 recordings heard to the end in one patch, the bee flies to another patch at random and the view goes with it
let wanderOn = store.get('wanderOn', true), hereKey = null, hereHeard = new Set(), wanderNext = false; const WANDER_AFTER = 3;
function wanderAway(){ const pool = [...days(), ...patches()].filter(b => b.key !== hereKey && b.ids.some(id => !privates[id] && !broken[id])); if (!pool.length) return false;
  const b = pool[Math.floor(Math.random() * pool.length)], ids = b.ids.filter(id => !privates[id] && !broken[id]); for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  bee.route = ids.map(id => ({ key: b.key, id })); bee.target = null; hereKey = b.key; hereHeard = new Set(); logEvent('bee_wandered', '', { basket: b.key }); return true; }
function nextStop(){ while (bee.route.length) { const s = bee.route.shift(), b = byKey(s.key); if (b && b.ids.includes(s.id) && (!privates[s.id] || s.lit) && !broken[s.id]) return s; } return null; }
function stopXY(s){ if (!L || !cur() || cur().key !== s.key) return null; const f = L.flowers.find(f => f.id === s.id); if (!f) return null; return f.head || { x: f.x, y: f.base - f.h * .6 }; }
function beeStep(dt){
  if (!bee.awake || today().getHours() < ARRIVAL_HOUR || !index.length || gift || tv) return;   // the bee waits while you write at the basket
  if (bee.state === 'sit') return;
  if (bee.spot) { const dx = bee.spot.x - bee.x, dy = bee.spot.y - bee.y, d = Math.hypot(dx, dy), sp = 220 * dt; if (Math.abs(dx) > 2) bee.face = dx > 0 ? 1 : -1;
    if (d > 4) { bee.x += dx / d * Math.min(sp, d); bee.y += dy / d * Math.min(sp, d); bee.state = 'fly'; return; }
    if (!bee.spot.until) bee.spot.until = now() + 10000; bee.x = bee.spot.x + Math.sin(bee.t * 1.7) * 10; bee.y = bee.spot.y + Math.sin(bee.t * 3.1) * 5; bee.state = 'fly';
    if (now() < bee.spot.until) return; bee.spot = null; }
  if (!bee.target && wanderOn && wanderNext) { wanderNext = false; wanderAway(); }
  if (!bee.target) { if (beeMode === 'wander' && !bee.route.length) { if (!beeRest) beeRest = now() + (20 + Math.random() * 25) * 60e3; if (now() < beeRest) { bee.state = 'rest'; return; } beeRest = 0; planRoute(); }
    bee.target = nextStop();
    if (!bee.target && wanderOn && hereHeard.size && wanderAway()) bee.target = nextStop();   // a small patch ran out: wander on
    if (!bee.target) { const b = cur() && !cur().patch ? cur() : days().slice(-1)[0], ids = b ? b.ids.filter(id => !privates[id] && !broken[id]) : [];
      for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
      if (ids.length > 1 && ids[0] === recent[0]) ids.push(ids.shift());
      bee.route = ids.map(id => ({ key: b.key, id })); bee.target = nextStop(); }
    if (!bee.target) { bee.state = 'rest'; return; } }
  if (bee.target.key !== curKey) {   // the next sound is in another basket: the view follows the bee there
    if (view === 'day') { const k = bee.target.key; bee.key = k; go(k, true); bee.x = -30; bee.y = innerHeight * .35; }
    return;
  }
  bee.key = curKey; const p = stopXY(bee.target); if (!p) return;
  const dx = p.x - bee.x, dy = p.y - 14 - bee.y, d = Math.hypot(dx, dy), sp = 190 * dt;
  if (Math.abs(dx) > 2) bee.face = dx > 0 ? 1 : -1;
  if (d < 3) { land(); return; }
  bee.x += dx / d * Math.min(sp, d) + Math.sin(bee.t * 7) * .6; bee.y += dy / d * Math.min(sp, d) + Math.cos(bee.t * 5) * .8; bee.state = 'fly';
}
async function fromFolder(id){ try { const root = await idbGet('folder'); if (!root || !root.getDirectoryHandle || (await root.queryPermission({ mode: 'read' })) !== 'granted') return null;
  const parts = id.split('/'); if (parts[0] === root.name) parts.shift(); let d = root; for (const p of parts.slice(0, -1)) d = await d.getDirectoryHandle(p); return await (await d.getFileHandle(parts[parts.length - 1])).getFile(); } catch (e) { return null; } }
async function readable(blob){ try { await blob.slice(0, 16).arrayBuffer(); return true; } catch (e) { return false; } }
async function soundBlob(id){ const f = await fromFolder(id); if (f) return f; const b = await idbGet('a:' + id); return b && await readable(b) ? b : null; }
async function land(){
  bee.state = 'sit'; bee.on = bee.target; bee.target = null; bee.on.dead = ageOf(bee.on.id, byKey(bee.on.key)) >= 1 || revive[bee.on.id] === 1;
  const on = bee.on, blob = await soundBlob(on.id); if (bee.on !== on) return;   // the view moved on while the recording was being found
  if (!blob) { broken[on.id] = true; if (on.sent) say('the bee cannot reach ' + (soundOf(on.id) || {}).name + ': allow the folder again, or check the file is still there', 6000); leave(); return; }
  if (currentURL) URL.revokeObjectURL(currentURL); currentURL = URL.createObjectURL(blob); counted = false; audio.src = currentURL; audioOn(); route(audio); recKey = on.key;
  audio.play().catch(err => { if (err && err.name === 'NotAllowedError') { bee.awake = false; bee.route.unshift(bee.on); bee.on = null; bee.state = 'fly'; say('tap anywhere to wake the bee', 0); } else if (bee.on) { broken[bee.on.id] = true; if (bee.on.sent) say((soundOf(bee.on.id) || {}).name + ' will not play in this browser', 6000); leave(); } });
  logEvent('bee_landed', bee.on.id, { basket: bee.on.key }); say((soundOf(bee.on.id) || {}).name || nameOf(bee.on.id), 0);
}
function countPlay(){ const id = bee.on.id; plays[id] = (plays[id] || 0) + 1; last[id] = now(); store.set('plays', plays); store.set('last', last); if (L) { const f = L.flowers.find(f => f.id === id); if (f) { f.pl = plays[id]; if (f.ry) f.h = f.ry * (.62 + .14 * Math.sqrt(f.pl)); } } }   // grows with the same rule as the layout (it used the basket's size and shrank, 23 Dec)
function leave(){ bee.on = null; bee.state = 'fly'; say(''); }
audio.onerror = () => { if (bee.state === 'sit' && bee.on) { broken[bee.on.id] = true; if (bee.on.sent) say((soundOf(bee.on.id) || {}).name + ' will not play in this browser', 6000); leave(); } };
let tail = null, overlapAt = 0;
audio.ontimeupdate = () => { if (!counted && audio.currentTime > 3 && bee.on) { counted = true; countPlay(); }
  if (bee.on && audio.duration > 12 && !audio.paused) { if (!overlapAt) overlapAt = 2 + Math.random() * 6;
    if (audio.duration - audio.currentTime < overlapAt) { try { if (tail) tail.pause(); tail = new Audio(audio.src); route(tail); tail.volume = audio.volume; tail.currentTime = audio.currentTime; tail.play().catch(() => {}); } catch (e) {}
      audio.pause(); overlapAt = 0; if (!counted) countPlay(); heardAll(bee.on); logEvent('listened_to_end', bee.on.id); leave(); } } };
function heardAll(o){ if (!o) return; const id = o.id; if (o.key !== hereKey) { hereKey = o.key; hereHeard = new Set(); } hereHeard.add(id); if (wanderOn && hereHeard.size >= WANDER_AFTER) wanderNext = true; heard[id] = (heard[id] || 0) + 1; store.set('heard', heard); { const hb = byKey(o.key); if (hb && !hb.patch) writePatch(hb.day); }
  if (revive[id] === 1) delete revive[id]; else if (o.dead) revive[id] = 1; store.set('revive', revive);
  recent = [id].concat(recent.filter(x => x !== id)).slice(0, 6); store.set('recent', recent);
  if (L) { const f = L.flowers.find(f => f.id === id); if (f) f.open = true; } }
audio.onplay = () => { overlapAt = 0; };
audio.onended = () => { if (bee.on && !counted) countPlay(); heardAll(bee.on); logEvent('listened_to_end', bee.on && bee.on.id); setTimeout(leave, 500); };
let folderAsked = false;
async function reopenFolder(){ if (folderAsked) return; folderAsked = true; const root = await idbGet('folder'); if (!root || !root.queryPermission) return;
  try { if ((await root.queryPermission({ mode: 'readwrite' })) === 'granted') return; if ((await root.requestPermission({ mode: 'readwrite' })) === 'granted') { for (const k in broken) delete broken[k]; recheckFolder(false).then(ok => { if (ok) { flushPending(); writeAllPatches(); } }); } else say('the tool cannot open your recordings without the folder. choose it again in settings', 6000); } catch (e) {} }
const SILENT = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAIlYAAESsAAACABAAZGF0YQAAAAA=';
document.addEventListener('pointerdown', () => { audioOn(); reopenFolder(); if (!privAudio._unlocked) { privAudio._unlocked = true; if (!privAudio.src) { privAudio.src = SILENT; privAudio.play().then(() => privAudio.pause()).catch(() => {}); } } if (!bee.awake && index.length) { bee.awake = true; audio.play().catch(() => {}); audio.pause(); say(''); if (!bee.key) bee.key = (days().slice(-1)[0] || {}).key; } }, true);


/* =================== private flowers: scribbled over, found and heard only under a light (23 Dec) =================== */
const LIGHT_R = 46, privAudio = new Audio(); let ptr = null, torchOn = false, privOn = null, privDone = null, litSince = 0;
function lightAt(){ if (!ptr || view !== 'day' || !L || gift || !torchOn) return null; return ptr; }   // the light only comes from the torch (23 Dec)
function litNow(f){ const lt = lightAt(); return !!(lt && f.head && Math.hypot(lt.x - f.head.x, lt.y - f.head.y) < LIGHT_R + 6); }
function scribPic(id, ground){ return pic('scribq' + id + ground, 90, 90, (g, w, h) => { const r = rng('scrib' + id), p = [];   // quiet loops in a darker shade of the patch's own ground (23 Dec)
  for (let t = 0; t < 10 * 6.3; t += .32) { const rr = 14 + r() * 10; p.push([w / 2 + Math.cos(t) * rr + (t - 31.5) * .2, h / 2 - 6 + Math.sin(t) * rr * .85 + (t / 63) * 14]); }
  CR.line(g, p, 2.4, mix(ground, '#000000', .38), 'sc' + id); CR.line(g, p.map(([a, b]) => [a + 2, b + 2]), 1.6, mix(ground, '#000000', .25), 'sd' + id); }); }
const glowPic = () => pic('glow', 120, 120, (g, w, h) => { const m = CR.polyMask(w * 2, h * 2, CR.blob(w, h, LIGHT_R * 2, LIGHT_R * 2, 'glow', 40, .6)); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); CR.colorIn(g, m, '#ffe9a0', 'glow', 10, 8); g.restore(); });
const torchPic = () => pic('torchcur', 44, 44, (g, w, h) => ICON.torch(g, w, h, (pts, wd = 3) => CR.line(g, pts, wd, '#ffd700', 'tc' + pts.length, 2, .7)));
function drawPrivate(g, b){ const lt = lightAt(), ink = colorsOf(b).ink;
  for (const f of L.flowers) { if (!privates[f.id] || f.gathered || !f.head) continue; const lit = lt && Math.hypot(lt.x - f.head.x, lt.y - f.head.y) < LIGHT_R + 10, sz = clamp(f.h * .5, 64, 110), cx = f.head.x - (f.open ? f.h * .11 : 0), cy = f.head.y + (f.open ? 8 : 0);
    if (lit) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .22; g.drawImage(glowPic(), cx - 60, cy - 60, 120, 120); g.restore(); }
    g.save(); g.globalAlpha = lit ? .3 : 1; g.drawImage(scribPic(f.id, colorsOf(b).bg), cx - sz / 2, cy - sz / 2, sz, sz); g.restore(); } }
function drawTorch(g){ const lt = lightAt(); if (!lt) return; g.drawImage(torchPic(), lt.x + 20, lt.y + 20, 44, 44); }
// a private recording plays only while the light rests on it. the bee goes on, quieter, underneath
let litId = null;
function updatePrivate(){ const lt = lightAt(), f = lt && L.flowers.find(f => privates[f.id] && !f.gathered && f.head && Math.hypot(lt.x - f.head.x, lt.y - f.head.y) < LIGHT_R * .8), id = f ? f.id : null;
  if (id) { if (litId !== id) { litId = id; litSince = now(); } else if (now() - litSince > 300 && privDone !== id) beeToPrivate(id); return; }
  if (litId && bee.on && bee.on.id === litId && privates[litId]) { audio.pause(); leave(); }   // the light moved off: the bee leaves it
  litId = null; privDone = null; }
function beeToPrivate(id){ const b = cur(); if (!b) return; privDone = id; bee.spot = null; audio.pause(); if (tail) { tail.pause(); tail = null; } bee.on = null;
  bee.route = [{ key: b.key, id, lit: true }, ...bee.route.filter(s => s.id !== id)]; bee.target = null; bee.state = 'fly'; bee.awake = true; logEvent('private_under_light', id); }
async function startPrivate(id){ stopPrivate(); privOn = id; const blob = await soundBlob(id); if (privOn !== id || !blob) return;
  if (privAudio._url) URL.revokeObjectURL(privAudio._url); privAudio._url = privAudio.src = URL.createObjectURL(blob); audioOn(); route(privAudio); recKey = curKey;
  audio.volume = .25; if (tail) tail.volume = .25; privAudio.play().catch(err => { if (err && err.name === 'NotAllowedError') say('tap the flower under the light to hear it', 4000); stopPrivate(); privDone = null; litSince = 0; }); logEvent('private_under_light', id); }
function stopPrivate(){ if (!privOn) return; privAudio.pause(); privOn = null; audio.volume = 1; if (tail) tail.volume = 1; }
privAudio.onended = () => { const id = privOn; if (!id) return; plays[id] = (plays[id] || 0) + 1; last[id] = now(); store.set('plays', plays); store.set('last', last); heardAll({ id, key: curKey }); privDone = id; stopPrivate(); };

/* =================== Patches: each day's patch.md and what the bee played.wav, in the folder (23 Dec) =================== */
const WAV_NAME = 'what the bee played.wav', REC_RATE = 22050, recBuf = new Map(), routed = new WeakSet(); let actx = null, recKey = null, recBytes = 0, wavLen = store.get('wavLen', {});
function audioOn(){ try { if (!actx) { actx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: REC_RATE }); actx._mix = actx.createGain(); const sp = actx.createScriptProcessor(4096, 1, 1); actx._mix.connect(sp); sp.connect(actx.destination);
    sp.onaudioprocess = ev => { ev.outputBuffer.getChannelData(0).fill(0); if (!playingNow()) return; const b = byKey(recKey); if (!b || b.patch) return;
      const inp = ev.inputBuffer.getChannelData(0), pcm = new Int16Array(inp.length); for (let i = 0; i < inp.length; i++) pcm[i] = Math.max(-1, Math.min(1, inp[i])) * 32767;
      if (!recBuf.has(b.day)) recBuf.set(b.day, []); recBuf.get(b.day).push(pcm); recBytes += pcm.byteLength; }; }
  if (actx.state !== 'running') actx.resume().catch(() => {}); } catch (e) {} }
// listening in only: the sound always goes straight to your speakers, the recorder hears a copy. if the recorder stops, the bee does not go quiet
function route(el){ if (routed.has(el) || !el.captureStream) return; routed.add(el);
  const hook = () => { try { if (!actx || actx.state !== 'running') return; const tr = el.captureStream().getAudioTracks()[0]; if (!tr || el._trk === tr.id) return;
    if (el._src) el._src.disconnect(); el._trk = tr.id; el._src = actx.createMediaStreamSource(new MediaStream([tr])); el._src.connect(actx._mix); } catch (e) {} };
  el.addEventListener('playing', hook); if (!el.paused) hook(); }
const playingNow = () => (!audio.paused && !audio.ended) || (tail && !tail.paused && !tail.ended) || (!privAudio.paused && !privAudio.ended);
function wavHeader(){ const v = new DataView(new ArrayBuffer(44)), w = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, REC_RATE, true); v.setUint32(28, REC_RATE * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, 0, true); return v.buffer; }
const u32 = n => { const v = new DataView(new ArrayBuffer(4)); v.setUint32(0, n, true); return v.buffer; };
const DAILY_DIR = 'daily', HAND_DIR = 'handmade';   // names inside Patches (placeholders until chosen)
async function patchDir(root, day){ return (await (await root.getDirectoryHandle('Patches', { create: true })).getDirectoryHandle(DAILY_DIR, { create: true })).getDirectoryHandle(day, { create: true }); }
async function handDir(root, name){ return (await (await root.getDirectoryHandle('Patches', { create: true })).getDirectoryHandle(HAND_DIR, { create: true })).getDirectoryHandle(clean(name) || 'patch', { create: true }); }
let flushing = false;
async function flushRec(){ if (!recBuf.size || flushing) return; const root = await folderHandle(false);
  if (!root) { if (recBytes > 60e6) { recBuf.clear(); recBytes = 0; } return; }   // no folder to write to: keep about 20 minutes, then let it go
  flushing = true;
  try { for (const [day, chunks] of [...recBuf]) { recBuf.delete(day); const n = chunks.reduce((a, c) => a + c.length, 0), all = new Int16Array(n); let o = 0; for (const c of chunks) { all.set(c, o); o += c.length; } recBytes -= all.byteLength;
      const fh = await (await patchDir(root, day)).getFileHandle(WAV_NAME, { create: true }); let size = (await fh.getFile()).size; const w = await fh.createWritable({ keepExistingData: true });
      if (size < 44) { await w.write({ type: 'write', position: 0, data: wavHeader() }); size = 44; }
      await w.write({ type: 'write', position: size, data: all.buffer }); size += all.byteLength;
      await w.write({ type: 'write', position: 4, data: u32(size - 8) }); await w.write({ type: 'write', position: 40, data: u32(size - 44) }); await w.close();
      wavLen[day] = (size - 44) / 2 / REC_RATE; store.set('wavLen', wavLen); writePatch(day); } } catch (e) {}
  flushing = false; }
setInterval(flushRec, 20000); addEventListener('visibilitychange', () => { if (document.hidden) flushRec(); });
function patchMd(b){ const d = fromIso(b.day), gone = Object.entries(shared.get('gone', {})).filter(([, g]) => (g.baskets || []).includes(b.key)), np = b.ids.filter(id => privates[id]).length;
  const L2 = ['# Patch ' + d.getDate() + ' ' + d.toLocaleString('en-GB', { month: 'long' }) + ' ' + d.getFullYear(), '', (b.src === 'phones' ? 'phones' : 'laptop, iPad, other') + ', ' + b.ids.length + (b.ids.length === 1 ? ' recording' : ' recordings') + (np ? ', ' + np + ' private' : ''), '',
    '## What the bee played', '', wavLen[b.day] ? WAV_NAME + '   ' + lenOf(wavLen[b.day]) : 'nothing yet', '', '## Offered', ''];
  for (const id of b.ids) { if (privates[id]) { L2.push('private recording', ''); continue; }
    const s = soundOf(id) || { name: id.split('/').pop() }, h = heard[id] || 0, e = entries.find(x => x.basket === b.key && (x.ids || []).includes(id));
    L2.push(s.name, '  length    ' + (lenOf(s.dur) || 'unknown'), '  heard     ' + (h ? h + (h === 1 ? ' time' : ' times') : 'not yet'));
    if (gatheredOf(b).includes(id)) L2.push('  gathered  ' + (e ? folderFor(e) : 'yes')); L2.push(''); }
  if (gone.length) { L2.push('## Gone', ''); for (const [gid, g] of gone) L2.push('~~' + (privates[gid] ? 'private recording' : g.name) + '~~', '  deleted ' + short(new Date(g.gone)), ''); }
  return L2.join('\n'); }
const patchTimers = {};
function writePatch(day){ clearTimeout(patchTimers[day]); patchTimers[day] = setTimeout(async () => { const b = days().find(x => x.day === day); if (!b) return; const root = await folderHandle(false); if (!root) return;
  try { const fh = await (await patchDir(root, day)).getFileHandle('patch.md', { create: true }), w = await fh.createWritable(); await w.write(patchMd(b)); await w.close(); } catch (e) {} }, 1500); }
function writeAllPatches(){ days().forEach((b, i) => setTimeout(() => writePatch(b.day), i * 50)); }


/* =================== a patch you make: record into it, or add recordings from your computer (23 Dec) =================== */
let recorder = null, recStart = 0, recTimer = null;
async function plantFiles(b, files){ const root = await folderHandle(true); let n = 0, skipped = [];
  for (const f of files) { if (!AUDIO_EXT.test(f.name)) { skipped.push(f.name); continue; }
    let id;
    if (root) { const dir = await handDir(root, b.dir || b.name), fh = await dir.getFileHandle(f.name, { create: true }), w = await fh.createWritable(); await w.write(f); await w.close(); const P = await root.getDirectoryHandle('Patches', { create: true }), H = await P.getDirectoryHandle(HAND_DIR, { create: true }); id = root.name + '/' + P.name + '/' + H.name + '/' + dir.name + '/' + f.name; }   // use the folders' real names, e.g. Handmade on Windows (23 Dec)
    else { id = 'here/' + clean(b.name) + '/' + f.name; await idbPut('a:' + id, f); }   // no folder chosen: kept in this browser only
    if (!index.some(s => s.id === id)) { const dn = dateFromName(f.name), dm = dn ? null : await dateFromMeta(f), d = dn || dm || new Date(f.lastModified || Date.now());
      index.push({ id, name: f.name, date: d.toISOString(), src: dn ? 'name' : dm ? 'meta' : 'file', dur: await durOf(f), dated2: true }); }
    if (!b.ids.includes(id)) b.ids.push(id); n++; }
  shared.set('index', index); saveBaskets(); logEvent('planted_in_patch', '', { basket: b.key, count: n }); L = null; renderTop();
  say((n ? n + (n === 1 ? ' recording' : ' recordings') + ' planted in ' + b.name : 'nothing planted') + (skipped.length ? '. skipped, not audio: ' + skipped.join(', ') : '') + (root ? '' : '. choose your folder in settings to keep them there'), 6000); }
function uploadInto(b){ const inp = document.createElement('input'); inp.type = 'file'; inp.multiple = true; inp.accept = 'audio/*,.m4a,.mp3,.wav,.aac,.ogg,.flac,.webm,.opus';
  inp.onchange = () => { if (inp.files.length) plantFiles(b, [...inp.files]); }; inp.click(); }
async function startRecording(b){ let stream; try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { say('the microphone was not allowed. allow it for this page to record', 6000); return; }
  const type = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t)) || '', chunks = [];
  recorder = new MediaRecorder(stream, type ? { mimeType: type } : undefined); recorder.ondataavailable = e => e.data.size && chunks.push(e.data);
  recorder.onstop = () => { stream.getTracks().forEach(t => t.stop()); clearInterval(recTimer); const ext = (recorder.mimeType || type).includes('mp4') ? 'm4a' : 'webm', d = new Date(), p2 = n => String(n).padStart(2, '0');
    const name = clean(b.name) + ' ' + iso(d) + ' ' + p2(d.getHours()) + '.' + p2(d.getMinutes()) + '.' + p2(d.getSeconds()) + '.' + ext;
    const f = new File([new Blob(chunks, { type: recorder.mimeType || type })], name, { lastModified: d.getTime() }); recorder = null; renderTop(); plantFiles(b, [f]); };
  audio.pause(); recorder.start(1000); recStart = Date.now(); logEvent('recording_started', '', { basket: b.key }); renderTop();
  recTimer = setInterval(() => say('recording ' + lenOf(Math.max(1, (Date.now() - recStart) / 1000)), 0), 500); }
function stopRecording(){ if (recorder && recorder.state !== 'inactive') recorder.stop(); }



// the trail's scroll bar: a thin crayon line in the card's pink, thicker where you are (23 Dec)
function crayonScroll(card, box, ink){ card.querySelector('canvas.sbar')?.remove();   // no scroll line; the trail fades at the bottom while there is more below (23 Dec)
  const fade = () => { const more = box.scrollHeight - box.scrollTop - box.clientHeight > 4; box.style.maskImage = box.style.webkitMaskImage = more ? 'linear-gradient(to bottom,#000 0,#000 82%,transparent 100%)' : 'none'; };
  fade(); box.onscroll = fade; return;
  if (box.scrollHeight <= box.clientHeight + 2) return;
  const c = document.createElement('canvas'); c.className = 'sbar'; const H = box.clientHeight; c.style.cssText = `position:absolute;left:${box.offsetLeft + box.offsetWidth - 12 - 24}px;top:${box.offsetTop}px;width:12px;height:${H}px;pointer-events:none`; card.append(c);
  const draw = () => { const th = Math.max(36, H * box.clientHeight / box.scrollHeight), ty = 4 + (H - 8 - th) * box.scrollTop / Math.max(1, box.scrollHeight - box.clientHeight);
    CR.icon(c, ink, (g, w, h, L) => { L([[w / 2, 4], [w / 2, h - 4]], 1.4); L([[w / 2, ty], [w / 2, ty + th]], 4.5); }, 'sbar'); };
  draw(); box.onscroll = draw; }
/* =================== a recording's trail: a creeper climbing from where it was planted (23 Dec) =================== */
let people = store.get('people', {});
function addTo(from, id, to){ if (!to || to.ids.includes(id)) return; to.ids.push(id); saveBaskets(); logEvent('added_to_patch', id, { basket: to.key, from: from.key }); L = null; say('added to ' + to.name + '. it stays here too', 2500); }
function trailOf(b, id){ const log = store.get('log', []), s = soundOf(id) || {}, name = x => (soundOf(x) || {}).name || x.split('/').pop(), bname = k => { const bb = byKey(k); return bb ? (bb.patch ? bb.name : pretty(fromIso(bb.day)) + ' basket') : 'a patch'; };
  const ev = [], first = days().filter(d => d.ids.includes(id)).sort((x, y) => x.day < y.day ? -1 : 1)[0];
  ev.push({ t: s.date || '', kind: 'seed', a: 'planted: recorded on ' + (id.split('/').slice(-2, -1)[0] || (sourceOf(id) === 'phones' ? 'a phone or close recorder' : 'a laptop, iPad or other')), d: s.date ? pretty(new Date(s.date)) : '' });
  if (first) ev.push({ t: first.day + 'T08:00', kind: 'sprout', a: 'sprouted in ' + bname(first.key), d: pretty(fromIso(first.day)), k: first.key, kn: bname(first.key) });
  let lastLand = {}, prevOther = null;
  log.forEach(e => { if (e.type === 'bee_landed') { if (e.id === id) lastLand = { basket: e.basket, after: prevOther }; else prevOther = e.id; }
    if ((e.type === 'listened_to_end') && e.id === id) { const tt = new Date(e.t); ev.push({ t: e.t, kind: 'heard', k: lastLand.basket || b.key, kn: bname(lastLand.basket || b.key), f: lastLand.after, fn: lastLand.after ? name(lastLand.after) : '', a: 'heard in ' + bname(lastLand.basket || b.key) + (lastLand.after ? ', after ' + name(lastLand.after) : ''), d: short(tt) + ', ' + String(tt.getHours()).padStart(2, '0') + ':' + String(tt.getMinutes()).padStart(2, '0') }); }
    if ((e.type === 'added_to_patch' || e.type === 'moved_to_patch') && e.id === id) ev.push({ t: e.t, kind: 'runner', a: 'added to ' + bname(e.basket), d: short(new Date(e.t)), k: e.basket, kn: bname(e.basket) }); });
  (people[id] || []).forEach((p, i) => ev.push({ t: p.added, kind: p.shared ? 'person' : 'bud', a: '@' + p.name + ' is in it', p: p.name, d: p.shared ? 'shared with them ' + short(new Date(p.shared)) : '', pi: i }));
  ev.sort((x, y) => (x.t || '') < (y.t || '') ? -1 : 1);
  const lastT = last[id] || (first ? fromIso(first.day).getTime() : Date.now()), dryD = new Date(lastT + 30 * 864e5);
  ev.push({ kind: 'dry', a: dryD < new Date() ? 'dried' : 'dries if not heard again', d: short(dryD) });
  return ev.reverse(); }   // newest at the top: it climbs
function personView(name){ goGarden(); const q = $('#q'); if (q) { q.value = '@' + name; query = q.value; q.classList.add('who'); } renderGarden(); }
function trail(box, b, id, again){ const ev = trailOf(b, id), ink = todayInk();
  box.onclick = ev2 => { const t = ev2.target.closest('.lnk'); if (!t) return; ev2.stopPropagation();
    if (t.dataset.p) personView(t.dataset.p);
    else if (t.dataset.k) { closeCard(); go(t.dataset.k); }
    else if (t.dataset.f) { const k = t.dataset.fk || b.key; closeCard(); if (k !== curKey || view !== 'day') go(k); setTimeout(() => { if (!L) return; const f = L.flowers.find(x => x.id === t.dataset.f); if (f) flowerCard(f); else say('that recording is not in this patch now', 2500); }, 700); } };
  const lk = e => { let h = esc(e.a); const wrap = (txt, attr) => { const t = esc(txt); const i = h.indexOf(t); if (i >= 0) h = h.slice(0, i) + `<span class="lnk" ${attr}>${t}</span>` + h.slice(i + t.length); };
    if (e.p) wrap('@' + e.p, `data-p="${esc(e.p)}"`); if (e.k && byKey(e.k)) wrap(e.kn, `data-k="${esc(e.k)}"`); if (e.f && soundOf(e.f)) { const t = esc(e.fn), i = h.lastIndexOf(t); if (i >= 0) h = h.slice(0, i) + `<span class="lnk" data-f="${esc(e.f)}" data-fk="${esc(e.k || '')}">${t}</span>` + h.slice(i + t.length); } return h; };
  box.innerHTML = ev.map(e => `<div class="e ${e.kind}"><div class="a">${lk(e)}</div><div class="b">${e.kind === 'bud' ? '<label class="tick"><canvas></canvas>shared with them</label>' : esc(e.d || '')}</div></div>`).join('');
  box.querySelectorAll('.e.bud .tick').forEach((t, k) => { const e = ev.filter(x => x.kind === 'bud')[k]; CR.icon(t.querySelector('canvas'), ink, (g, w, h, L) => L([[3, 3], [w - 3, 3.5], [w - 3.5, h - 3], [3.5, h - 3], [3, 3]], 2.2), 'tk' + k);
    t.onclick = () => { people[id][e.pi].shared = new Date().toISOString(); store.set('people', people); logEvent('shared_with', id, { name: people[id][e.pi].name }); again(); }; });
  requestAnimationFrame(() => drawVine(box)); }
function drawVine(box){ const es = [...box.querySelectorAll('.e')]; if (!es.length) return; const H = box.scrollHeight + 8, W = 64, k = 2, c = document.createElement('canvas'); c.className = 'vine';
  c.width = W * k; c.height = H * k; c.style.height = H + 'px'; box.prepend(c); const g = c.getContext('2d'); g.scale(k, k);
  const G = '#00973f', DRY = '#a07a40', DK = '#0b6a2c', LEAF = '#2fae5c', L = (p, w, col, s) => CR.line(g, p, w, col, s, 2, 1.1);
  const ys = es.map(e => e.offsetTop + 14), yTop = Math.min(...ys) - 8, yBot = Math.max(...ys) + 10, vx = y => 22 + Math.sin(y / 14) * 6;
  const leaf = (x, y, dir, s) => { const pts = []; for (let t = 0; t <= 1; t += .1) pts.push([x + dir * t * 16, y - Math.sin(t * Math.PI) * 7 - t * 4]); for (let t = 1; t >= 0; t -= .1) pts.push([x + dir * t * 16, y + Math.sin(t * Math.PI) * 4 - t * 4]);
    const m = CR.polyMask(W * k, H * k, pts.map(([a, b]) => [a * k, b * k])); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); CR.colorIn(g, m, LEAF, s, 4, 4); g.restore(); L([[x, y], [x + dir * 13, y - 4]], 1.2, DK, s + 'v'); };
  const dryY = ys[es.findIndex(e => e.classList.contains('dry'))], main = []; for (let y = yBot; y >= yTop; y -= 3) main.push([vx(y), y]);
  L(main.filter(([, y]) => y > dryY + 12), 3.4, G, 'vg'); L(main.filter(([, y]) => y <= dryY + 12), 2.6, DRY, 'vb');
  es.forEach((e, i) => { const y = ys[i], x = vx(y), cl = e.classList;
    if (cl.contains('dry')) { const p = []; for (let t = 0; t < 2.6 * Math.PI; t += .25) { const r = 7 - t * .8; p.push([x + Math.cos(t) * r + 4, y - 6 + Math.sin(t) * r + t * 1.5]); } L(p, 2, DRY, 't' + i); return; }
    if (cl.contains('seed')) { const m = CR.polyMask(W * k, H * k, CR.blob(x * k, (y + 4) * k, 9 * k, 5 * k, 'seed', 16, .5)); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); CR.colorIn(g, m, '#8a3a0c', 'sd', 4, 4); g.restore(); return; }
    if (cl.contains('sprout')) { L([[x, y], [x - 8, y - 6], [x - 2, y - 1]], 2.4, G, 'sp' + i); L([[x, y], [x + 8, y - 7], [x + 2, y - 1]], 2.4, G, 'sq' + i); return; }
    if (cl.contains('runner') || cl.contains('bud') || cl.contains('person')) { L([[x, y + 26], [x + 10, y + 14], [38, y + 5], [46, y]], 2.6, G, 'br' + i);
      if (cl.contains('runner')) leaf(46, y, 1, 'l' + i);
      else if (cl.contains('bud')) { const m = CR.polyMask(W * k, H * k, CR.blob(50 * k, (y - 3) * k, 4 * k, 7 * k, 'bd' + i, 14, .4)); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); CR.colorIn(g, m, '#ffd700', 'bd' + i, 3, 3); g.restore(); }
      else for (let q = 0; q < 5; q++) { const a = q * 1.256, px = 50 + Math.cos(a) * 5, py = y - 2 + Math.sin(a) * 5; L(Array.from({ length: 9 }, (_, t) => [px + 3.2 * Math.cos(t / 8 * 6.3), py + 3.2 * Math.sin(t / 8 * 6.3)]), 2, '#ffd700', 'pf' + i + q); }
      return; }
    leaf(x, y, i % 2 ? -1 : 1, 'l' + i); }); }

/* the morning gift: the first time today's basket is opened after 8, it comes down from above */
let gift = null;
function maybeGift(b){ if (!b || b.patch || b.day !== iso(today()) || store.get('gift', '') === b.key) return; gift = { t: 0 }; store.set('gift', b.key); }

let lastT = performance.now();
function frame(t){
  const dt = Math.min(.05, (t - lastT) / 1000); lastT = t; bee.t += dt;
  if (view === 'day' && cur()) {
    const b = cur(), dpr = Math.min(devicePixelRatio || 1, 2);
    if (!L || L.W !== innerWidth || L.H !== innerHeight || layerKey !== b.key) { L = layoutDay(b); layer = paintLayer(b); layerKey = b.key; dcv.width = L.W * dpr; dcv.height = L.H * dpr; if (!bee.x) { bee.x = L.cx + L.rx * .5; bee.y = L.cy - L.ry; } }
    dg.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (gift) {   // sleep, then down it comes, lands, the bee wakes
      gift.t += dt; const C = colorsOf(b), gt = gift.t;
      dg.drawImage(layer, 0, 0, L.W, L.H);
      // cover the basket with soil first: it hasn't arrived yet
      const drop = gt < 1.2 ? -1 : Math.min(1, (gt - 1.2) / 1.6), ease = drop < 0 ? 0 : 1 - Math.pow(1 - drop, 3), bounce = drop >= 1 ? Math.max(0, Math.sin((gt - 2.8) * 9) * 6 * Math.exp(-(gt - 2.8) * 4)) : 0;
      const patchOnly = gift.patchOnly || (gift.patchOnly = (() => { const c2 = CR.mk(L.W * dpr, L.H * dpr), g2 = c2.getContext('2d'); g2.scale(dpr, dpr); const tmp = { ...L };
        const full = CR.mk(L.W, L.H); full.getContext('2d').fillRect(0, 0, L.W, L.H); g2.fillStyle = SOIL; g2.fillRect(0, 0, L.W, L.H); paintTex(g2, full, SOIL, 'soil-day', -.35);
        const pts = CR.blob(L.cx, L.cy, L.rx, L.ry, b.key, 120, .7); paintPatch(g2, pts, L.W, L.H, C, b.key); return c2; })());
      dg.drawImage(patchOnly, 0, 0, L.W, L.H);
      const yOff = drop < 0 ? -L.H : -(1 - ease) * (L.by + L.bh + 40) - bounce;
      if (drop >= 0) { L.baskets.forEach(B => { dg.drawImage(CR.tint(IMG['bfill' + B.k], mix(C.ink, '#000000', .7)), B.bx, B.by + yOff, B.bw, B.bh); dg.drawImage(CR.tint(IMG['basket' + B.k], C.ink), B.bx, B.by + yOff, B.bw, B.bh); });
        }
      // the bee: asleep on the patch, then carrying the basket down, then awake
      const bx = drop < 0 ? L.cx + L.rx * .35 : L.cx + 10, by = drop < 0 ? L.cy + L.ry * .2 : L.by + yOff - 40;
      dg.save(); dg.translate(bx, by); const fl = drop >= 0 && drop < 1 && (Math.floor(gt * 20) % 2); dg.drawImage(fl ? IMG.bee2 : IMG.bee, -22, -17, 44, 35); dg.restore();
      if (drop < 0) { dg.fillStyle = C.ink; dg.font = '16px ui-monospace, monospace'; ['z', 'z', 'Z'].forEach((z, i) => dg.fillText(z, bx + 26 + i * 10, by - 18 - i * 12 - Math.sin(gt * 3 + i) * 2)); }
      if (drop >= 0 && drop < 1) { dg.strokeStyle = C.ink; dg.lineWidth = 2; dg.beginPath(); dg.moveTo(bx - 4, by + 14); dg.lineTo(L.bx + L.bw * .3, L.by + yOff + 8); dg.moveTo(bx + 6, by + 14); dg.lineTo(L.bx + L.bw * .7, L.by + yOff + 8); dg.stroke(); }
      if (gt > 4) { gift = null; bee.x = bx; bee.y = by; planRoute(); }
    } else {
      dg.drawImage(layer, 0, 0, L.W, L.H);
      const C = colorsOf(b), B = L.baskets[0];
      L.flowers.filter(f => !f.gathered && !f.drag).forEach(f => drawFlower(dg, f, b));
      drawPrivate(dg, b); updatePrivate();
      shadowUnder(dg, B.bx + B.bw / 2, B.by + B.bh - 4, B.bw);
      dg.drawImage(CR.tint(IMG['bfill' + B.k], mix(C.ink, '#000000', .7)), B.bx, B.by, B.bw, B.bh);
      L.flowers.filter(f => f.gathered).forEach(f => drawFlower(dg, f, b));
      dg.drawImage(CR.tint(IMG['basket' + B.k], C.ink), B.bx, B.by, B.bw, B.bh);
      drawHanging(dg, b, B);
      L.flowers.filter(f => f.drag).forEach(f => drawFlower(dg, f, b));
      drawTorch(dg);
      beeStep(dt);
      if (bee.key === b.key || !bee.awake) { const fly = bee.state === 'fly' && Math.floor(bee.t * 22) % 2, bob = bee.state === 'sit' ? Math.sin(bee.t * 4) * 2 : 0;
        dg.save(); dg.translate(bee.x, bee.y + bob); dg.scale(bee.face > 0 ? -1 : 1, 1); dg.globalAlpha = bee.awake ? 1 : .7; dg.drawImage(fly ? IMG.bee2 : IMG.bee, -30, -24, 60, 48); dg.restore(); }
    }
  }
  requestAnimationFrame(frame);
}

function hush(){ audio.pause(); if (tail) { tail.pause(); tail = null; } stopPrivate(); if (bee.on) leave(); bee.target = null; bee.spot = null; }   // leaving a patch stops what was playing (23 Dec)
function go(key, byBee){ if (!byBee && key !== curKey) hush();
  const b = byKey(key); if (!b) return;
  curKey = key; view = 'day'; L = null; closeCard(); $('#garden').hidden = true; $('#day').hidden = false; renderTop();
  if (!byBee) { maybeGift(b);
    if (bee.key !== key && index.length) { const here = b.ids.filter(id => !privates[id] && !broken[id]).sort((a, c) => (plays[a] || 0) - (plays[c] || 0)).map(id => ({ key, id }));
      if (here.length) { if (bee.on) { audio.pause(); bee.on = null; } bee.route = [...here, ...beeOrder().filter(x => x.key !== key)]; bee.target = null; bee.state = 'fly'; bee.key = key; } } }
}
function goGarden(){ hush(); view = 'garden'; closeCard(); $('#day').hidden = true; $('#garden').hidden = false; renderTop(); renderGarden(); }

/* touching: a flower opens its card; an open flower can be dragged into the basket; the basket opens its tag */
const hitFlower = e => L && L.flowers.slice().reverse().find(f => !f.gathered && f.box && (!privates[f.id] || litNow(f)) && e.clientX >= f.box.x && e.clientX <= f.box.x + f.box.w && e.clientY >= f.box.y && e.clientY <= f.box.y + f.box.h);
const inBasket = e => { if (!L) return false; const B = L.baskets[0]; return e.clientX >= B.bx && e.clientX <= B.bx + B.bw && e.clientY >= B.by - B.bh * .2 && e.clientY <= B.by + B.bh; };
const onHanging = e => L && L.hang && e.clientX >= L.hang.x && e.clientX <= L.hang.x + L.hang.w && e.clientY >= L.hang.y && e.clientY <= L.hang.y + L.hang.h;
let drag = null;
dcv.addEventListener('pointerdown', e => { if (!L || gift) return; const f = hitFlower(e); if (f && f.open) drag = { f, x0: e.clientX, y0: e.clientY, moved: false }; });
dcv.addEventListener('pointermove', e => { ptr = { x: e.clientX, y: e.clientY };
  if (drag) { if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 8) drag.moved = true; if (drag.moved) { drag.f.drag = { x: e.clientX, y: e.clientY }; dcv.style.cursor = 'grabbing'; } return; }
  if (!L) return; dcv.style.cursor = lightAt() ? 'none' : hitFlower(e) || inBasket(e) || onHanging(e) ? 'pointer' : 'default'; });
dcv.addEventListener('pointerleave', () => { ptr = null; });
addEventListener('pointerup', e => { if (!drag) return; const d = drag; drag = null; delete d.f.drag; dcv.style.cursor = 'default';
  if (d.moved) { if (inBasket(e)) gather(cur(), d.f.id); else say('', 0); d.f.justDragged = true; } });
let lastTap = null;
dcv.addEventListener('pointerup', e => { if (!L || gift || (drag && drag.moved)) return; const t = now();
  if (lastTap && t - lastTap.t < 320 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 30) { lastTap = null; closeCard(); const f = hitFlower(e);
    if (f) sendBee(cur(), f.id); else { if (bee.on) { audio.pause(); leave(); } bee.awake = true; bee.key = curKey; bee.target = null; bee.spot = { x: e.clientX, y: e.clientY - 10 }; }
    dcv.dataset.dbl = t; return; }
  lastTap = { t, x: e.clientX, y: e.clientY }; });
dcv.addEventListener('click', e => { if (dcv.dataset.dbl && now() - dcv.dataset.dbl < 400) return;
  if (!L || gift) return; const f = hitFlower(e);
  if (f && f.justDragged) { delete f.justDragged; return; }
  if (f && privates[f.id]) beeToPrivate(f.id);   // under the light, a tap brings the bee too
  if (f) { flowerCard(f, e); return; }
  if (onHanging(e)) { closeCard(); readTag(cur()); return; }
  if (inBasket(e) && gatheredOf(cur()).length) { closeCard(); openTag(cur()); return; }
  closeCard(); });
function gather(b, id){ if (!b) return; const got = gatheredOf(b); if (got.includes(id) || !heard[id]) return; got.push(id); saveBaskets(); logEvent('gathered', id, { basket: b.key }); if (!b.patch) writePatch(b.day); L = null; closeCard(); }


/* =================== the tag and the slip: writing about what you gathered, then doing something with it =================== */
const PCREAM = '#a8875a', PINK_P = () => mix(todayInk(), '#3a2414', .15);   // icon colours on paper: the theme, darkened enough to read (23 Dec)
const DARK = '#3a2414', PAPER = '#f4eee0', HAND = 'ui-monospace,Menlo,Consolas,monospace';   // the same type as the rest (23 Dec)
const SHEET = 'https://docs.google.com/spreadsheets/d/1TpCzCC_lMkI2CIP3zAg_c7h_7I0CF_q8loxyI1SJc-4/edit?usp=sharing';   // your prompts sheet; a link pasted in Setup replaces it
let prompts = { reflect: [], do: [] };
async function loadPrompts(){ if (typeof PROMPTS === 'undefined') return; prompts = await PROMPTS.load(store.get('sheetUrl', '') || SHEET); }
const entriesOf = b => entries.filter(e => e.basket === b.key);
const waiting = () => entries.filter(e => e.status === 'waiting');
// crayon paper: coloured in with the speckle, a soft darker edge
function paperCanvas(cv, w, h, shape, seed){ const dpr = Math.min(devicePixelRatio || 1, 2); cv.width = w * dpr; cv.height = h * dpr; cv.style.width = w + 'px'; cv.style.height = h + 'px';
  const g = cv.getContext('2d'); g.scale(dpr, dpr); const pts = shape(w, h), M = CR.polyMask(w, h, pts); paintTex(g, M, PAPER, seed); CR.line(g, pts.concat([pts[0]]), 2.6, mix(PAPER, DARK, .55), seed + 'o', 2, .8); return g; }
const tagShape = (w, h) => [[w / 2 - w * .16, 34], [w / 2, 6], [w / 2 + w * .16, 34], [w - 4, 34], [w - 4, h - 4], [4, h - 4], [4, 34]];
const slipShape = (w, h) => [[4, 6], [w - 4, 4], [w - 6, h - 4], [6, h - 6]];
function tagHole(g, w){ g.strokeStyle = mix(PAPER, DARK, .3); g.lineWidth = 5; g.beginPath(); g.arc(w / 2, 22, 9, 0, 7); g.stroke(); g.strokeStyle = DARK; g.lineWidth = 2; g.beginPath(); g.arc(w / 2, 22, 5, 0, 7); g.stroke(); }
function icon(cv, name, color, size = 30){ cv.className = 'ic'; cv.style.width = cv.style.height = size + 'px'; CR.icon(cv, color, (g, w, h, L) => { g.strokeStyle = color; ICON[name](g, w, h, L); }, hash(name)); return cv; }
function iconB(name, label, color, onclick, size){ const b = document.createElement('button'); b.className = 'tb'; b.setAttribute('aria-label', label); b.title = label; b.appendChild(icon(document.createElement('canvas'), name, color, size)); b.onclick = onclick; return b; }
// a word coloured over with crayon, for tags
function crayonWord(el, color){ requestAnimationFrame(() => { const w = el.offsetWidth + 8, h = el.offsetHeight + 4, c = mk(w * 2, h * 2), g = c.getContext('2d'); g.scale(2, 2); const r = rng(el.textContent);
  g.globalAlpha = .75; for (let k = 0; k < 5; k++) { const y = 3 + k * (h - 6) / 4 + (r() - .5) * 2, pts = []; for (let i = 0; i <= 8; i++) pts.push([2 + i / 8 * (w - 4) + (r() - .5) * 2, y + (r() - .5) * 2.5]); if (k % 2) pts.reverse(); CR.line(g, pts, 6, color, el.textContent + k, 1, 1.6); }
  el.style.backgroundImage = 'url(' + c.toDataURL() + ')'; }); }
function face(cv){ cv.width = cv.height = 48; cv.style.width = cv.style.height = '24px'; const g = cv.getContext('2d'); g.scale(2, 2);
  CR.line(g, Array.from({ length: 20 }, (_, i) => [12 + 9 * Math.cos(i / 19 * 6.4), 12 + 9 * Math.sin(i / 19 * 6.4)]), 1.8, DARK, 'face', 1, .6); g.fillStyle = DARK; g.beginPath(); g.arc(9, 10, 1.3, 0, 7); g.arc(15, 10, 1.3, 0, 7); g.fill(); CR.line(g, [[8, 15], [12, 17], [16, 15]], 1.4, DARK, 'fm', 1, .5); return cv; }

// on the basket in the garden: the tag (and a folded slip while it waits) hang at its front
function drawHanging(g, b, B){ const es = entriesOf(b); if (!es.length) { L.hang = null; return; }
  const e = es[es.length - 1], x = B.bx + B.bw * .62, y = B.by + B.bh * .42, w = Math.max(44, B.bw * .34), h = w * .72;
  const t = pic('hang' + w + (e.status === 'waiting'), w + 30, h + 20, (g2) => { const shape = [[w * .34, 8], [w * .5, 0], [w * .66, 8], [w, 8], [w, h], [0, h], [0, 8]], M = CR.polyMask(w + 30, h + 20, shape.map(([a, b2]) => [a + 2, b2 + 2])); paintTex(g2, M, PAPER, 'hangtag'); CR.line(g2, shape.map(([a, b2]) => [a + 2, b2 + 2]).concat([[w * .34 + 2, 10]]), 1.6, mix(PAPER, DARK, .55), 'hto', 1, .6);
    if (e.status === 'waiting') { const sl = [[w * .3, h * .55], [w + 24, h * .5], [w + 26, h + 16], [w * .32, h + 18]], M2 = CR.polyMask(w + 30, h + 20, sl); paintTex(g2, M2, mix(PAPER, '#d8c8b0', .4), 'hangslip'); CR.line(g2, sl.concat([sl[0]]), 1.4, mix(PAPER, DARK, .55), 'hso', 1, .6); } });
  g.save(); g.translate(x, y); g.rotate(.12); g.drawImage(t, 0, 0, w + 30, h + 20); g.restore(); L.hang = { x, y, w: w + 30, h: h + 24 }; }

let tv = null;   // the open tag view
function closeTag(){ $('#tagView')?.remove(); tv = null; writeAudio.pause(); }
function tagScene(b){ // the patch behind, the basket brought close
  const el = document.createElement('div'); el.id = 'tagView'; el.innerHTML = '<canvas class="scene"></canvas>'; document.body.appendChild(el);
  const cv = el.querySelector('.scene'), dpr = Math.min(devicePixelRatio || 1, 2), W = innerWidth, H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; return { el, cv, W, H, dpr }; }
function drawScene(b){ if (!tv) return; const { cv, W, H, dpr } = tv, g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); const C = colorsOf(b);
  if (layer) g.drawImage(layer, 0, 0, W, H); g.fillStyle = 'rgba(20,10,6,.25)'; g.fillRect(0, 0, W, H);
  const B = L.baskets[0], bw = Math.min(300, W * .3), bh = bw * B.bh / B.bw, cx = tv.step === 'choose' ? W * .5 : W * .36, by = H * .72, bx = cx - bw / 2, top0 = by - bh; tv.big = { bx, by: top0, bw, bh };
  shadowUnder(g, cx, by - 4, bw);
  g.drawImage(CR.tint(IMG['bfill' + B.k], mix(C.ink, '#000000', .7)), bx, top0, bw, bh);
  const ids = tv.ids, mo = B.mo; tv.boxes = [];
  ids.forEach((id, j) => { const on = tv.chosen.has(id), lift = tv.step === 'choose' ? (on ? 50 : 14) : 0, spread = tv.step === 'choose' ? 1.6 : .9, ang = (j - (ids.length - 1) / 2) * (tv.step === 'choose' ? .28 : .12);
    const x = bx + bw * mo.cx + (j - (ids.length - 1) / 2) * bw * mo.w * .3 * spread, base = top0 + bh * mo.lip + 10 - lift, h = bh * (tv.step === 'choose' ? 1.1 : .85);
    g.save(); g.globalAlpha = tv.step !== 'choose' || on ? 1 : .38; g.translate(x, base); g.rotate(ang); bloom(g, id, 0, 0, h, 0, 1); g.restore(); tv.boxes.push({ id, x: x - h * .25 + Math.sin(ang) * -h * .5, y: base - h, w: h * .5, h }); });
  g.drawImage(CR.tint(IMG['basket' + B.k], C.ink), bx, top0, bw, bh); }

// 1. choose which of the gathered flowers to write about
function openTag(b){ hush(); const w = waiting().find(e => e.basket === b.key); if (w) { tv = Object.assign(tagScene(b), { b, ids: w.ids, chosen: new Set(w.ids), step: 'slip', entry: w }); drawScene(b); slipStep(); return; }
  const ids = gatheredOf(b).slice(); tv = Object.assign(tagScene(b), { b, ids, chosen: new Set(ids), step: 'choose' }); drawScene(b);
  const ink = colorsOf(b).ink, ok = iconB('ok', 'write about these', '#f2e6cc', () => { if (!tv.chosen.size) return; tv.step = 'tag'; drawScene(b); ok.remove(); tagStep(); }, 46); ok.classList.add('corner'); tv.el.appendChild(ok);
  tv.cv.onclick = e => { if (tv.step !== 'choose') return; const hit = tv.boxes.find(q => e.clientX >= q.x && e.clientX <= q.x + q.w && e.clientY >= q.y && e.clientY <= q.y + q.h); if (hit) { if (tv.chosen.has(hit.id)) tv.chosen.delete(hit.id); else tv.chosen.add(hit.id); drawScene(b); } }; }
function readTag(b){ hush(); const e = entriesOf(b).slice(-1)[0]; if (!e) return; tv = Object.assign(tagScene(b), { b, ids: e.ids, chosen: new Set(e.ids), step: 'tag', entry: e }); drawScene(b); tagStep(true); }

// 2. the tag: a prompt, your writing, tags; new prompt, no prompt, done all at the bottom
function metaHTML(ids){ const one = ids.length === 1; return ids.slice(0, 3).map(id => { const sd = soundOf(id) || {}; return `<div class="mrow${one ? ' one' : ''}"><canvas class="mth" data-id="${esc(id)}"></canvas><div><div class="mname">${esc(sd.name || id.split('/').pop())}</div><table>${sd.dur > 0 ? `<tr><td>length</td><td>${lenOf(sd.dur)}</td></tr>` : ''}<tr><td>heard</td><td>${heardWord(plays[id] || 0)}</td></tr></table></div></div>`; }).join('') + (ids.length > 3 ? `<div class="mmore">and ${ids.length - 3} more</div>` : ''); }   // laid out like the top of the flower card
function metaThumbs(el, b){ el.querySelectorAll('canvas.mth').forEach(cv => { const id = cv.dataset.id, C = colorsOf(b); cv.width = cv.height = 140; const g = cv.getContext('2d'), M = mk(140, 140); M.getContext('2d').fillRect(0, 0, 140, 140); paintTex(g, M, C.bg, 'th' + id); bloom(g, id, 70, 134, 124, 0, 1); }); el.querySelectorAll('.mname').forEach(n => n.style.color = PINK_P()); }
// while you write, the recordings in the basket can play on a loop (setting, 23 Dec)
let loopWrite = store.get('loopWrite', false); const writeAudio = new Audio(); let writeIds = [], writeAt = 0;
async function writeLoop(ids){ writeAudio.pause(); writeIds = ids.filter(id => !privates[id]); writeAt = 0; if (!loopWrite || !writeIds.length) return; playWrite(); }
async function playWrite(){ const id = writeIds[writeAt % writeIds.length], blob = await soundBlob(id); if (!tv || !loopWrite || !blob) return; if (writeAudio._u) URL.revokeObjectURL(writeAudio._u); writeAudio._u = writeAudio.src = URL.createObjectURL(blob); writeAudio.play().catch(() => {}); }
writeAudio.onended = () => { writeAt++; if (tv && loopWrite) playWrite(); };
function tagStep(reading){
  if (writeAudio.paused) writeLoop([...tv.chosen]);
  const b = tv.b, e = tv.entry || (tv.entry = { key: 'e' + now(), basket: b.key, day: b.day || iso(today()), ids: [...tv.chosen], prompt: PROMPTS && prompts.reflect.length ? PROMPTS.pick(prompts.reflect, 'reflect') : '', text: '', tags: [], created: new Date().toISOString(), status: 'writing' });
  const W = 380, H = 330, big = tv.big, x = clamp(big.bx + big.bw * .62, 10, innerWidth - W - 10), y = clamp(big.by + big.bh * .25, 60, innerHeight - H - 10), ink = mix(colorsOf(b).ink, DARK, .6);
  const t = document.createElement('div'); t.className = 'paper tag'; t.style.left = x + 'px'; t.style.top = y + 'px'; t.style.width = W + 'px'; t.style.height = H + 'px';
  t.innerHTML = `<canvas class="pp"></canvas><div class="in"><div class="meta">${metaHTML([...tv.chosen])}</div><div class="prompt"></div><textarea aria-label="write about it" placeholder="…"></textarea><a class="more" hidden>more…</a><div class="foot"><div class="tags"></div><div class="ics"></div></div></div>`;
  tv.el.appendChild(t); const g = paperCanvas(t.querySelector('.pp'), W, H, tagShape, 'tag' + e.key); tagHole(g, W); metaThumbs(t, b);
  const pr = t.querySelector('.prompt'), ta = t.querySelector('textarea'), more = t.querySelector('.more'), tagsEl = t.querySelector('.tags'), ics = t.querySelector('.ics');
  pr.style.color = ink; const showPrompt = () => { pr.textContent = e.prompt || ''; pr.hidden = !e.prompt; }; showPrompt(); ta.value = e.text;
  const fits = () => { more.hidden = ta.scrollHeight <= ta.clientHeight + 2; }; ta.oninput = () => { e.text = ta.value; fits(); }; setTimeout(fits, 0);
  more.onclick = () => bigTag(e, () => { ta.value = e.text; fits(); });
  const people = [...new Set(entries.flatMap(x => x.tags || []).filter(x => x[0] === '@'))];
  const drawTags = () => { tagsEl.innerHTML = ''; e.tags.forEach(tg => { const s2 = document.createElement('button'); s2.className = 'tg'; s2.textContent = tg; s2.title = 'remove ' + tg; s2.onclick = () => { e.tags = e.tags.filter(x => x !== tg); drawTags(); }; tagsEl.appendChild(s2); crayonWord(s2, mix(colorsOf(b).ink, '#ffffff', .35)); });
    const add = document.createElement('button'); add.className = 'add'; add.textContent = '+'; add.setAttribute('aria-label', 'add a tag'); add.onclick = () => { const inp = document.createElement('input'); inp.className = 'newtag'; inp.setAttribute('list', 'peopleList'); inp.placeholder = '#'; add.replaceWith(inp); inp.focus();
      const fin = () => { let v = inp.value.trim().replace(/\s+/g, '-'); if (v) { if (v[0] !== '@' && v[0] !== '#') v = '#' + v; if (!e.tags.includes(v)) e.tags.push(v); } drawTags(); };
      inp.onkeydown = ev => { if (ev.key === 'Enter') fin(); if (ev.key === 'Escape') { ev.stopPropagation(); drawTags(); } }; inp.onblur = fin; }; tagsEl.appendChild(add); };
  drawTags(); let dl = $('#peopleList'); if (!dl) { dl = document.createElement('datalist'); dl.id = 'peopleList'; document.body.appendChild(dl); } dl.innerHTML = people.map(p => `<option value="${esc(p)}">`).join('');
  if (prompts.reflect.length > 1) ics.appendChild(iconB('again', 'another prompt', PCREAM, () => { e.prompt = PROMPTS.pick(prompts.reflect, 'reflect'); showPrompt(); }, 30));
  if (prompts.reflect.length) ics.appendChild(iconB('x', 'no prompt', PINK_P(), () => { e.prompt = ''; showPrompt(); }, 26));
  ics.appendChild(iconB('ok', 'done', PINK_P(), () => { e.ids = [...tv.chosen]; if (!entries.includes(e)) entries.push(e); if (e.status === 'writing') e.status = 'waiting'; saveEntries(); logEvent('wrote', '', { basket: b.key }); t.remove();
    if (reading && e.slip) { closeTag(); saveEntry(e); return; } slipStep(); }, 34));
  if (!reading) ta.focus(); }
function bigTag(e, back){ const W = Math.min(600, innerWidth - 20), H = Math.min(560, innerHeight - 80), o = document.createElement('div'); o.className = 'paper tag bigtag'; o.style.width = W + 'px'; o.style.height = H + 'px'; o.style.left = (innerWidth - W) / 2 + 'px'; o.style.top = (innerHeight - H) / 2 + 'px';
  o.innerHTML = `<canvas class="pp"></canvas><div class="in"><div class="prompt"></div><textarea aria-label="write about it"></textarea><div class="foot"><div class="tags"></div><div class="ics"></div></div></div>`; tv.el.appendChild(o);
  tagHole(paperCanvas(o.querySelector('.pp'), W, H, tagShape, 'big' + e.key), W); const pr = o.querySelector('.prompt'); pr.textContent = e.prompt || ''; pr.hidden = !e.prompt; pr.style.color = mix(colorsOf(tv.b).ink, DARK, .6);
  const ta = o.querySelector('textarea'); ta.value = e.text; ta.oninput = () => { e.text = ta.value; }; ta.focus();
  o.querySelector('.ics').appendChild(iconB('ok', 'back to the tag', PINK_P(), () => { o.remove(); back(); }, 34)); }

// 3. the slip: something to do, sharing with whoever is in it, one line about what you did
function slipStep(){
  if (writeAudio.paused) writeLoop(tv.entry && tv.entry.ids && tv.entry.ids.length ? tv.entry.ids : [...tv.chosen]);
  const b = tv.b, e = tv.entry, s0 = e.slip || (e.slip = { prompt: prompts.do.length ? PROMPTS.pick(prompts.do, 'do') : '', share: {}, note: '' });
  tv.step = 'slip'; drawScene(b);
  // the written tag, turned aside
  const big = tv.big, sm = document.createElement('div'); sm.className = 'paper tag small'; sm.style.left = clamp(big.bx - 150, 6, innerWidth) + 'px'; sm.style.top = (big.by + big.bh * .3) + 'px';
  sm.innerHTML = '<canvas class="pp"></canvas><div class="in"><div class="txt"></div></div>'; tv.el.appendChild(sm); tagHole(paperCanvas(sm.querySelector('.pp'), 180, 130, tagShape, 'sm' + e.key), 180);
  sm.querySelector('.txt').textContent = e.text || e.prompt || ''; sm.onclick = () => { sl.remove(); sm.remove(); tv.step = 'tag'; drawScene(b); tagStep(true); };
  const W = 420, H = 300, x = clamp(big.bx + big.bw * .55, 10, innerWidth - W - 10), y = clamp(big.by - 40, 60, innerHeight - H - 10), ink = mix(colorsOf(b).ink, DARK, .6);
  const sl = document.createElement('div'); sl.className = 'paper slip'; sl.style.left = x + 'px'; sl.style.top = y + 'px'; sl.style.width = W + 'px'; sl.style.height = H + 'px';
  sl.innerHTML = `<canvas class="pp"></canvas><div class="in"><div class="meta">${metaHTML(e.ids && e.ids.length ? e.ids : [...tv.chosen])}</div><div class="top2"><div class="prompt"></div><div class="ics1"></div></div><div class="people"></div><input class="note" type="text" aria-label="what you did, if you want" placeholder="…"><div class="foot"><span></span><div class="ics"></div></div></div>`;
  tv.el.appendChild(sl); const g = paperCanvas(sl.querySelector('.pp'), W, H, slipShape, 'slip' + e.key); metaThumbs(sl, b); CR.line(g, [[8, H * .5], [W - 8, H * .5]], 1.2, mix(PAPER, DARK, .3), 'fold', 1, .4);
  const pr = sl.querySelector('.prompt'); pr.style.color = ink; const showP = () => { pr.textContent = s0.prompt; pr.hidden = !s0.prompt; }; showP();
  if (prompts.do.length > 1) sl.querySelector('.ics1').appendChild(iconB('again', 'something else to do', PCREAM, () => { s0.prompt = PROMPTS.pick(prompts.do, 'do'); showP(); }, 28));
  const ppl = (e.tags || []).filter(t => t[0] === '@'), pe = sl.querySelector('.people');
  ppl.forEach(p => { const row = document.createElement('div'); row.className = 'person'; row.appendChild(face(document.createElement('canvas'))); const nm = document.createElement('span'); nm.textContent = p.slice(1); row.appendChild(nm);
    [['share', 'shared with ' + p.slice(1), 'shared'], ['clock', 'not yet', 'later'], ['x', "can't share", 'cannot']].forEach(([ic, lab, st]) => { const bt = iconB(ic, lab, DARK, () => { s0.share[p] = st; if (st === 'shared') { e.ids.forEach(id => { heard[id] = (heard[id] || 0) + 1; plays[id] = (plays[id] || 0) + 1; last[id] = now(); }); store.set('heard', heard); store.set('plays', plays); store.set('last', last); logEvent('shared', '', { basket: b.key, detail: p }); } mark(); }, 28); bt.dataset.st = st; row.appendChild(bt); });
    const mark = () => row.querySelectorAll('button').forEach(bt => bt.classList.toggle('on', s0.share[p] === bt.dataset.st)); mark(); pe.appendChild(row); });
  const note = sl.querySelector('.note'); note.value = s0.note; note.oninput = () => { s0.note = note.value; };
  const ics = sl.querySelector('.ics');
  ics.appendChild(iconB('clock', 'later', PINK_P(), () => { e.status = 'waiting'; e.reminded = e.reminded || []; saveEntries(); askToNotify(); closeTag(); saveEntry(e); renderTop(); }, 30));
  ics.appendChild(iconB('ok', 'done', PINK_P(), () => { e.status = 'done'; e.doneAt = new Date().toISOString(); saveEntries(); logEvent('did_something', '', { basket: b.key }); closeTag(); saveEntry(e); renderTop(); }, 34)); }

/* saving: Carrier Bags / <date name> / sounds, tag.md, slip.md, and one reflections.csv for everything, in the sonic ecosystem folder */
const clean = t => String(t || '').replace(/[\\/:*?"<>|]/g, '').trim();
function folderFor(e){ if (e.folder) return e.folder; const nm = clean(((e.tags || []).find(t => t[0] === '#') || '#basket').slice(1)) || 'basket'; let f = e.day + ' ' + nm, n = 2; while (entries.some(x => x !== e && x.folder === f)) f = e.day + ' ' + nm + ' ' + n++; e.folder = f; saveEntries(); return f; }
function tagMd(e){ return ['# ' + e.day, '', 'Sounds: ' + e.ids.map(id => (soundOf(id) || {}).name || id).join(', '), '', e.prompt ? '> ' + e.prompt + '\n' : '', e.text || '', '', (e.tags || []).join(' '), '', 'Written ' + new Date(e.created).toLocaleString()].join('\n'); }
function slipMd(e){ const s0 = e.slip || {}; return ['# Something to do', '', s0.prompt ? '> ' + s0.prompt + '\n' : '', ...Object.entries(s0.share || {}).map(([p, st]) => p.slice(1) + ': ' + st), '', s0.note || '', '', e.status === 'done' ? 'Done ' + new Date(e.doneAt).toLocaleString() : 'Waiting'].join('\n'); }
const csvCell = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
function reflectionsCsv(){ return ['date,sounds,prompt,writing,tags,people,do something,shared,what I did,status,written,done'].concat(entries.filter(e => e.status !== 'writing').map(e => { const s0 = e.slip || {};
  return [e.day, e.ids.map(id => (soundOf(id) || {}).name || id).join('; '), e.prompt, e.text, (e.tags || []).filter(t => t[0] === '#').join(' '), (e.tags || []).filter(t => t[0] === '@').join(' '), s0.prompt, Object.entries(s0.share || {}).map(([p, st]) => p.slice(1) + ' ' + st).join('; '), s0.note, e.status, e.created, e.doneAt || ''].map(csvCell).join(','); })).join('\n'); }
async function folderHandle(ask){ const root = await idbGet('folder'); if (!root || !root.getDirectoryHandle) return null;
  try { let p = await root.queryPermission({ mode: 'readwrite' }); if (p !== 'granted' && ask) p = await root.requestPermission({ mode: 'readwrite' }); return p === 'granted' ? root : null; } catch (err) { return null; } }
async function saveEntry(e, quiet){
  e.pending = true; saveEntries(); const root = await folderHandle(!quiet); if (!root) return false;
  try { const bags = await root.getDirectoryHandle('Carrier Bags', { create: true }), dir = await bags.getDirectoryHandle(folderFor(e), { create: true });
    const put = async (d, name, data) => { const fh = await d.getFileHandle(name, { create: true }), w = await fh.createWritable(); await w.write(data); await w.close(); };
    for (const id of e.ids) { const blob = await soundBlob(id), nm = clean((soundOf(id) || {}).name || id.split('/').pop()); if (blob && nm) { try { await dir.getFileHandle(nm); } catch (x) { await put(dir, nm, blob); } } }
    await put(dir, 'tag.md', tagMd(e)); if (e.slip) await put(dir, 'slip.md', slipMd(e));
    e.pending = false; saveEntries(); await put(root, 'reflections.csv', reflectionsCsv()); { const hb = byKey(e.basket); if (hb && !hb.patch) writePatch(hb.day); } return true; } catch (err) { return false; } }
async function flushPending(){ for (const e of entries.filter(x => x.pending)) await saveEntry(e, true); }

/* reminders: a dot on the basket icon while something waits; a notification the next day and once more within the week */
function askToNotify(){ try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); } catch (err) {} }
function remind(){ const t = now(); let changed = false;
  waiting().forEach(e => { const age = (t - new Date(e.created).getTime()) / DAY; e.reminded = e.reminded || [];
    [[1, 'next day'], [4, 'within the week']].forEach(([d, k]) => { if (age >= d && !e.reminded.includes(k) && age < 8) { e.reminded.push(k); changed = true;
      try { if ('Notification' in window && Notification.permission === 'granted') new Notification('A basket is waiting', { body: 'From ' + pretty(fromIso(e.day)) + '. Something to do with what you gathered.' }); } catch (err) {} } }); });
  if (changed) saveEntries(); }

/* =================== small cards =================== */
function closeCard(){ $('#card')?.remove(); $('#newPatch')?.remove(); }
function newPatch(){ closeCard(); const C = colorsOf(days().slice(-1)[0] || { day: iso(today()), ids: [] }), el = document.createElement('div'); el.id = 'newPatch';
  el.style.cssText = 'position:fixed;top:64px;right:16px;z-index:40;width:300px;padding:16px 18px;background-repeat:no-repeat';
  el.innerHTML = '<input placeholder="name the patch, then enter" style="width:100%;font:15px ui-monospace,Menlo,Consolas,monospace;color:#fff6ee;background:none;border:0;border-bottom:2px solid ' + C.ink + ';outline:0;padding:4px 0">';
  document.body.append(el); crayonBox(el, mix(C.bg, '#1a0f08', .35), C.ink, 'np'); const inp = el.querySelector('input'); inp.focus();
  inp.onkeydown = ev => { if (ev.key === 'Escape') el.remove(); if (ev.key !== 'Enter' || !inp.value.trim()) return;
    baskets.push({ key: 'patch:' + now(), patch: true, name: inp.value.trim(), ids: [], made: new Date().toISOString() }); saveBaskets(); logEvent('patch_made', '', { name: inp.value.trim() }); el.remove(); L = null; renderGarden(); say('made ' + inp.value.trim() + '. add recordings to it from any flower\'s card', 4000); }; }
function card(html, at){
  closeCard(); const c = document.createElement('div'); c.className = 'card'; c.id = 'card'; c.innerHTML = html; document.body.appendChild(c);
  const x = at ? at.x : innerWidth / 2 - c.offsetWidth / 2, y = at ? at.y : innerHeight / 2 - c.offsetHeight / 2;
  c.style.left = clamp(x - c.offsetWidth / 2, 10, innerWidth - c.offsetWidth - 10) + 'px'; c.style.top = clamp(y - c.offsetHeight - 14, 60, innerHeight - c.offsetHeight - 10) + 'px';
  return c;
}
// the flower card: laid out like adding a block to an Are.na channel, drawn in the garden's crayon
function crayonBox(el, color, edge, seed, w0, h0){ const w = w0 || el.offsetWidth, h = h0 || el.offsetHeight; if (!w || !h) return; const k = 2, W2 = w * k, H2 = h * k;
  const c = mk(W2, H2), g = c.getContext('2d');   // drawn at double size with no transform: the speckle works in the canvas's own pixels
  const M = mk(W2, H2), mg = M.getContext('2d'); mg.fillStyle = '#fff'; mg.beginPath(); mg.moveTo(2, 2); mg.lineTo(W2 - 2, 4); mg.lineTo(W2 - 4, H2 - 2); mg.lineTo(4, H2 - 4); mg.closePath(); mg.fill(); paintTex(g, M, color, seed);
  if (edge) { const E = mk(W2, H2), eg = E.getContext('2d'); eg.strokeStyle = '#fff'; eg.lineWidth = 6 * k; eg.strokeRect(3 * k, 3 * k, W2 - 6 * k, H2 - 6 * k); paintTex(g, E, edge, seed + 'e'); }
  el.style.backgroundImage = 'url(' + c.toDataURL() + ')'; el.style.backgroundSize = '100% 100%'; }
const lenOf = d => { if (!(d > 0)) return ''; const t = Math.round(d), p2 = n => String(n).padStart(2, '0'); return p2(Math.floor(t / 3600)) + ':' + p2(Math.floor(t % 3600 / 60)) + ':' + p2(t % 60); };   // hr:mm:ss
const heardWord = n => !n ? 'not yet' : n === 1 ? 'once' : n === 2 ? 'twice' : n + ' times';
function flowerCard(f, e){
  const b = cur(), id = f.id, snd = soundOf(id) || {}, n = plays[id] || 0, ink = todayInk(), soft = mix(ink, '#ffffff', .6), bg = mix(SOIL, '#1a0f08', .15);
  const got = gatheredOf(b).includes(id), canGather = !!heard[id] && !got && !b.patch, src = sourceOf(id) === 'phones' ? 'phone' : 'laptop, iPad, other';
  closeCard(); const c = document.createElement('div'); c.id = 'card'; c.className = 'fcard'; c.style.setProperty('--ink', ink); c.style.setProperty('--soft', soft);
  c.innerHTML = `<button class="fx" data-a="close" aria-label="close"><canvas></canvas></button>
    <div class="fhead"><canvas class="fthumb"></canvas><div><div class="fdate">${esc(snd.name || id.split('/').pop())}</div>
      <table class="finfo">${snd.dur > 0 ? `<tr><td>length</td><td>${lenOf(snd.dur)}</td></tr>` : ''}<tr><td>heard</td><td>${heardWord(n)}</td></tr></table></div></div>
    <div class="facts">
      <button data-a="go"><canvas data-i="bee"></canvas><span>send the bee</span></button>
      <button data-a="gather" ${canGather ? '' : 'disabled'} title="${got ? 'already in the basket' : heard[id] ? '' : 'listen to it all the way through first'}"><canvas data-i="basket"></canvas><span>${got ? 'gathered' : 'gather'}</span></button>
      <button data-a="draw"><canvas data-i="pencil"></canvas><span>redraw</span></button>
      <button data-a="priv"><canvas data-i="eye"></canvas><span>${privates[id] ? 'private' : 'make private'}</span></button>
      <button data-a="who"><canvas data-i="who"></canvas><span>who is in it</span></button></div>
    <div class="fwho" hidden><input type="text" placeholder="@someone who is in it, then enter" aria-label="who is in it"></div>
    <label class="fsearch"><input type="text" placeholder="add to a patch…" aria-label="add to a patch"><canvas data-i="look"></canvas></label>
    <div class="flist"></div>
    <div class="cr"></div>`;
  document.body.appendChild(c);
  const W = Math.min(440, innerWidth - 20); c.style.width = W + 'px';
  const ICN = { pencil: (g, w, h, L) => { L([[w * .25, h * .78], [w * .72, h * .3], [w * .82, h * .4], [w * .35, h * .88], [w * .22, h * .9], [w * .25, h * .78]], 3); L([[w * .64, h * .38], [w * .74, h * .48]], 2); },
    eye: (g, w, h, L) => { L(Array.from({ length: 20 }, (_, i) => [w * .15 + w * .7 * i / 19, h / 2 - h * .22 * Math.sin(i / 19 * Math.PI)]), 3); L(Array.from({ length: 20 }, (_, i) => [w * .15 + w * .7 * i / 19, h / 2 + h * .22 * Math.sin(i / 19 * Math.PI)]), 3); L(Array.from({ length: 12 }, (_, i) => [w / 2 + w * .1 * Math.cos(i / 11 * 6.4), h / 2 + h * .1 * Math.sin(i / 11 * 6.4)]), 3); },
    look: (g, w, h, L) => ICON.look ? ICON.look(g, w, h, L) : (L(Array.from({ length: 17 }, (_, i) => [w / 2 - 2 + 7 * Math.cos(i / 16 * 6.4), h / 2 - 2 + 7 * Math.sin(i / 16 * 6.4)])), L([[w / 2 + 3, h / 2 + 3], [w / 2 + 9, h / 2 + 9]], 3)),
    basket: (g, w, h, L) => ICON.basket(g, w, h, L), x: (g, w, h, L) => ICON.x(g, w, h, L), ok: (g, w, h, L) => ICON.ok(g, w, h, L),
    who: (g, w, h, L) => { L(Array.from({ length: 14 }, (_, i) => [w / 2 - 2 + 5 * Math.cos(i / 13 * 6.3), h / 2 - 6 + 5 * Math.sin(i / 13 * 6.3)]), 2.6); L(Array.from({ length: 12 }, (_, i) => { const t = Math.PI + i / 11 * Math.PI; return [w / 2 - 2 + 10 * Math.cos(t), h / 2 + 12 + 9 * Math.sin(t)]; }), 2.6); L([[w / 2 + 10, h / 2 - 8], [w / 2 + 10, h / 2 - 1]], 2.2); L([[w / 2 + 6.5, h / 2 - 4.5], [w / 2 + 13.5, h / 2 - 4.5]], 2.2); } };
  c.querySelectorAll('canvas[data-i]').forEach(cv => { const k = cv.dataset.i; if (k === 'bee') { CR.icon(cv, ink, (g, w, h) => { const im = IMG.bee, bw = w * .9, bh = bw * im.height / im.width; g.drawImage(im, (w - bw) / 2, (h - bh) / 2, bw, bh); }, 1); return; }
    const col = k === 'who' || k === 'eye' ? '#ffd700' : k === 'basket' ? '#2fae5c' : k === 'pencil' ? '#f2e6cc' : ink; CR.icon(cv, col, (g, w, h, L) => { g.strokeStyle = col; ICN[k](g, w, h, L); }, hash(k)); });
  CR.icon(c.querySelector('.fx canvas'), ink, (g, w, h, L) => { g.strokeStyle = ink; ICN.x(g, w, h, L); }, 7);
  { const cv = c.querySelector('.fthumb'), C = colorsOf(b); cv.width = cv.height = 180; const g = cv.getContext('2d'), M = mk(180, 180); M.getContext('2d').fillRect(0, 0, 180, 180); paintTex(g, M, C.bg, 'th' + id); bloom(g, id, 90, 172, 160, 0, 1); }
  // add to a patch, like connecting on Are.na: the recording stays where it grew, a runner goes to the new patch (23 Dec)
  const list = c.querySelector('.flist'), q = c.querySelector('.fsearch input');
  const rows = () => { const t = q.value.trim(), tl = t.toLowerCase(); list.innerHTML = ''; if (!t) return;
    const ps = patches().filter(p => p.key !== b.key && p.name.toLowerCase().includes(tl)), items = ps.map(p => ({ p }));
    if (!patches().some(p => p.name.toLowerCase() === tl)) items.push({ make: t });
    items.forEach(it => { const r = document.createElement('button'); r.className = 'frow'; const inIt = it.p && it.p.ids.includes(id);
      const col = it.p ? mix(colorsOf(it.p).bg, '#1a0f08', .35) : mix(SOIL, '#1a0f08', .1); r.dataset.a = it.p ? 'to' : 'newp'; if (it.p) r.dataset.k = it.p.key; else r.dataset.n = it.make; if (inIt) r.disabled = true;
      r.innerHTML = `<span>${it.p ? esc(it.p.name) : '+ new patch: ' + esc(it.make)}</span><span>${inIt ? 'in it' : 'add'}</span>`;
      list.appendChild(r); crayonBox(r, col, mix(col, '#000000', .45), 'row' + (it.p ? it.p.key : 'new'), W - 48, 44); }); };
  { const wi = c.querySelector('.fwho input'); wi.onkeydown = ev => { if (ev.key !== 'Enter') return; const nm = wi.value.trim().replace(/^@+/, ''); if (!nm) return; const pp = people[id] || (people[id] = []); if (!pp.some(x => x.name.toLowerCase() === nm.toLowerCase())) pp.push({ name: nm, added: new Date().toISOString() }); store.set('people', people); logEvent('person_in_it', id, { name: nm }); flowerCard(f, e); }; }
  rows(); q.oninput = () => { rows(); crayonBox(c, bg, mix(SOIL, ink, .5), 'fcard', c.offsetWidth, c.offsetHeight); };
  trail(c.querySelector('.cr'), b, id, () => flowerCard(f, e));
  requestAnimationFrame(() => requestAnimationFrame(() => crayonScroll(c, c.querySelector('.cr'), ink)));
  crayonBox(c, bg, mix(SOIL, ink, .5), 'fcard', c.offsetWidth, c.offsetHeight); 
  const x = e ? e.clientX : innerWidth / 2, y = e ? e.clientY : innerHeight / 2;
  c.style.left = clamp(x - W / 2, 10, innerWidth - W - 10) + 'px'; c.style.top = clamp(y - c.offsetHeight - 14, 60, Math.max(60, innerHeight - c.offsetHeight - 10)) + 'px';
  c.addEventListener('click', ev => { const btn = ev.target.closest('[data-a]'); if (!btn || btn.disabled) return; const a = btn.dataset.a;
    if (a === 'close') closeCard();
    if (a === 'go') { sendBee(b, id); closeCard(); }
    if (a === 'gather') { gather(b, id); closeCard(); }
    if (a === 'draw') { closeCard(); redraw(id, f); }
    if (a === 'priv') { if (privates[id]) delete privates[id]; else privates[id] = true; store.set('private', privates); { const pb = cur(); if (pb && !pb.patch) writePatch(pb.day); } if (privates[id] && bee.on && bee.on.id === id) { audio.pause(); leave(); } closeCard(); }
    if (a === 'to') { addTo(b, id, byKey(btn.dataset.k)); flowerCard(f, e); }
    if (a === 'newp') { const nb = { key: 'patch:' + now(), patch: true, name: btn.dataset.n, ids: [], made: new Date().toISOString() }; baskets.push(nb); addTo(b, id, nb); flowerCard(f, e); }
    if (a === 'who') { const w = c.querySelector('.fwho'); w.hidden = !w.hidden; if (!w.hidden) w.querySelector('input').focus(); crayonBox(c, bg, mix(SOIL, ink, .5), 'fcard', c.offsetWidth, c.offsetHeight); }
    if (a === 'new') { const inp = document.createElement('input'); inp.className = 'fnewin'; inp.placeholder = 'name the patch, then enter'; btn.replaceWith(inp); inp.focus();
      inp.onkeydown = ev2 => { if (ev2.key === 'Enter' && inp.value.trim()) { const nb = { key: 'patch:' + now(), patch: true, name: inp.value.trim(), ids: [], made: new Date().toISOString() }; baskets.push(nb); moveTo(b, id, nb); closeCard(); } }; } });
}
function sendBee(b, id){ if (privates[id]) return; delete broken[id]; bee.spot = null; audio.pause(); if (tail) { tail.pause(); tail = null; } stopPrivate(); bee.on = null; const rest = b.ids.filter(x => x !== id && !privates[x]); for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; } bee.route = [id, ...rest].map(x => ({ key: b.key, id: x })); bee.route[0].sent = true; bee.target = null; bee.state = 'fly'; bee.awake = true; }
function moveTo(from, id, to){ if (!to) return; from.ids = from.ids.filter(x => x !== id); if (!to.ids.includes(id)) to.ids.push(id); saveBaskets(); logEvent('moved_to_patch', id, { basket: to.key, from: from.key }); L = null; say('moved into ' + to.name, 2500); }
function setupCard(){
  closeCard(); $('#setupSheet')?.remove();
  const el = document.createElement('div'); el.id = 'setupSheet'; el.className = 'overlay';
  const counts = SOURCES.map(src => index.filter(x => sourceOf(x.id) === src.id).length);
  const row = (act, ic, title, desc) => `<button class="set" data-a="${act}"><canvas class="ic big" data-ic="${ic}"></canvas><span><b>${title}</b><small>${desc}</small></span></button>`;
  el.innerHTML = `<canvas class="bg"></canvas><div class="sheet" role="dialog" aria-label="Setup">
    <button class="close" data-a="close" aria-label="Close setup"><canvas class="ic" data-ic="x"></canvas></button>
    <h2>Setup</h2>
    <h3>Recordings</h3>
    ${row('folder', 'folder', 'Recordings folder', index.length ? index.length + ' recordings. ' + (folderLive ? 'Choose the sonic ecosystem folder again to change it.' : 'This browser cannot read the folder by itself, so choose it again here to bring in new recordings. In Brave, turning on the folder setting fixes this (see help).') : 'Choose your sonic ecosystem folder. It should hold a Phones folder and a Laptop, iPad, Other folder.')}
    ${index.length && folderLive ? row('recheck', 'again', 'Check for new recordings', 'The tool reads your folder each time it opens. This reads it again now, so recordings you just added to the folder show up without reopening.') : ''}
    <h3>Baskets</h3>
    ${SOURCES.map((src, i) => `<div class="set"><canvas class="tile" data-k="${src.keys[1]}"></canvas><span><b>Kashmiri willow ${i + 1}</b><small>Holds recordings from ${src.name}${counts[i] ? ' (' + counts[i] + ')' : ''}.</small></span></div>`).join('')}
    <h3>The bee</h3>
    <div class="set"><canvas class="beeic"></canvas><span><b>How the bee chooses</b><small>In order plays the least played sounds first. Wander plays them in a random order, skips what it just played, and comes back to them later in the day.</small><span class="seg"><button data-a="bee" data-v="order" class="${beeMode === 'order' ? 'on' : ''}">in order</button><button data-a="bee" data-v="wander" class="${beeMode === 'wander' ? 'on' : ''}">wander</button></span></span></div>
    <div class="set"><canvas class="beeic"></canvas><span><b>Wander to other patches</b><small>After 3 recordings in a patch have been heard to the end, the bee flies to another patch at random, and the view goes with it. Off: the bee stays in one patch all day.</small><span class="seg"><button data-a="wanderp" data-v="1" class="${wanderOn ? 'on' : ''}">on</button><button data-a="wanderp" data-v="0" class="${wanderOn ? '' : 'on'}">off</button></span></span></div>
    <div class="set"><canvas class="beeic"></canvas><span><b>While you write</b><small>Loop plays the recordings you are writing about, one after another, over and over, until you close the basket. Quiet plays nothing.</small><span class="seg"><button data-a="loopw" data-v="1" class="${loopWrite ? 'on' : ''}">loop</button><button data-a="loopw" data-v="0" class="${loopWrite ? '' : 'on'}">quiet</button></span></span></div>
    <h3>Prompts</h3>
    <div class="set"><canvas class="ic big" data-ic="sheet"></canvas><span><b>Prompts sheet</b><small>A Google Sheet with two columns, reflect and do something. Share it so anyone with the link can view, then paste its link here. Add rows any time.${prompts.reflect.length || prompts.do.length ? ' Now: ' + prompts.reflect.length + ' reflect, ' + prompts.do.length + ' do something.' : ''}</small><input id="sheetUrl" type="url" placeholder="https://docs.google.com/spreadsheets/d/…" value="${esc(store.get('sheetUrl', '') || SHEET)}"></span></div>
    <h3>Writing</h3>
    <div class="set"><canvas class="ic big" data-ic="folder"></canvas><span><b>Where your writing goes</b><small>Each basket you write about is saved in Carrier Bags, in a folder named with its date and first tag: the sounds, tag.md and slip.md. Everything you write is also collected in reflections.csv in the sonic ecosystem folder.${entries.some(e => e.pending) ? ' Some writing is waiting to be saved: choose the recordings folder in a browser that can write to it.' : ''}</small></span></div>
    <p class="note">Recordings are read from this computer and are not uploaded. Only the prompts sheet is read from the web.</p></div>`;
  document.body.appendChild(el);
  const INK = todayInk(); el.style.setProperty('--sInk', INK); el.style.setProperty('--sSoft', mix(INK, '#ffffff', .7));
  { const bg = el.querySelector('.bg'), dpr = Math.min(devicePixelRatio || 1, 2), W = innerWidth, H = innerHeight; bg.width = W * dpr; bg.height = H * dpr; const g = bg.getContext('2d'); g.scale(dpr, dpr);
    const full = CR.mk(W, H); full.getContext('2d').fillRect(0, 0, W, H); g.fillStyle = SOIL; g.fillRect(0, 0, W, H); paintTex(g, full, SOIL, 'soil-setup', -.35); }
  const draw = {
    folder: (g, w, h, L) => { L([[w * .12, h * .3], [w * .4, h * .3], [w * .48, h * .4], [w * .88, h * .4], [w * .88, h * .8], [w * .12, h * .8], [w * .12, h * .3]], 3); },
    again: (g, w, h, L) => { L(Array.from({ length: 18 }, (_, i) => { const t = .5 + i / 17 * 5.2; return [w / 2 + w * .28 * Math.cos(t), h / 2 + h * .28 * Math.sin(t)]; }), 3); L([[w * .78, h * .22], [w * .78, h * .42], [w * .6, h * .4]], 3); },
    x: (g, w, h, L) => ICON.x(g, w, h, L),
    sheet: (g, w, h, L) => { L([[w * .2, h * .15], [w * .8, h * .15], [w * .8, h * .85], [w * .2, h * .85], [w * .2, h * .15]], 3); L([[w * .2, h * .4], [w * .8, h * .4]], 2); L([[w * .2, h * .62], [w * .8, h * .62]], 2); L([[w * .45, h * .15], [w * .45, h * .85]], 2); } };
  el.querySelectorAll('canvas.beeic').forEach(cv => { if (cv && IMG.bee) CR.icon(cv, INK, (g, w, h) => { const bw = w * .8, bh = bw * IMG.bee.height / IMG.bee.width; g.drawImage(IMG.bee, (w - bw) / 2, (h - bh) / 2, bw, bh); }, 1); });
  { const u = el.querySelector('#sheetUrl'); u.onchange = async () => { store.set('sheetUrl', u.value.trim()); await loadPrompts(); setupCard(); }; }
  el.querySelectorAll('[data-ic]').forEach(c => CR.icon(c, INK, draw[c.dataset.ic], hash(c.dataset.ic)));
  el.querySelectorAll('canvas.tile').forEach(cv => { const k = cv.dataset.k; CR.icon(cv, INK, (g, w, h) => { const f = IMG['bfill' + k], bk = IMG['basket' + k]; if (!f || !bk) return; const bh = h * .9, bw = bh * bk.width / bk.height; g.drawImage(CR.tint(f, '#3c0f1e'), (w - bw) / 2, h - bh, bw, bh); g.drawImage(CR.tint(bk, INK), (w - bw) / 2, h - bh, bw, bh); }, 1); });
  el.addEventListener('click', async ev => { const t = ev.target.closest('[data-a]'); if (!t) return; const a = t.dataset.a;
    if (a === 'close') el.remove();
    if (a === 'folder') pickFolder(); if (a === 'recheck') { if (!(await recheckFolder(true))) pickFolder(); }
    if (a === 'wanderp') { wanderOn = t.dataset.v === '1'; store.set('wanderOn', wanderOn); wanderNext = false; el.querySelectorAll('[data-a=wanderp]').forEach(x => x.classList.toggle('on', x === t)); }
    if (a === 'loopw') { loopWrite = t.dataset.v === '1'; store.set('loopWrite', loopWrite); if (!loopWrite) writeAudio.pause(); el.querySelectorAll('[data-a=loopw]').forEach(x => x.classList.toggle('on', x === t)); }
    if (a === 'bee') { beeMode = t.dataset.v; store.set('beeMode', beeMode); beeRest = 0; planRoute(); el.querySelectorAll('[data-a=bee]').forEach(x => x.classList.toggle('on', x === t)); } });
}

function helpCard(){
  closeCard(); $('#setupSheet')?.remove();
  const el = document.createElement('div'); el.id = 'setupSheet'; el.className = 'overlay';
  const row = (ic, title, desc) => `<div class="set"><canvas class="ic big" data-ic="${ic}"></canvas><span><b>${title}</b><small>${desc}</small></span></div>`;
  el.innerHTML = `<canvas class="bg"></canvas><div class="sheet" role="dialog" aria-label="How it works">
    <button class="close" data-a="close" aria-label="Close"><canvas class="ic" data-ic="x"></canvas></button>
    <h2>How it works</h2>
    <h3>About</h3>
    ${row('basket', 'What this is', 'Sonic Archive Ecosystem is a garden for your own sound archive. Each day a few of your old recordings come up as flowers. You listen, gather what you want to keep, and write about it or do something with it. There are two views: Carrier Baskets, flat, and Sonic Garden, a walk in 3D.')}
    ${row('clock', 'Why', 'A recording you never hear again slowly drops out of your life. This brings a few back each day, a few at a time, so the archive stays tied to now. It was made for a research paper on living with past and present sound archives, and it keeps a record of how it is used.')}
    <h3>Listening</h3>
    ${row('bud', 'Buds and flowers', 'Each morning, recordings from around this date in earlier years come up as buds. A bud opens into a flower once you have heard it to the end.')}
    ${row('bee', 'The bee', 'Tap anywhere to wake it. It plays the patch in a loop, in a random order, and lets the end of one recording run under the start of the next. Double tap the ground to move it there.')}
    ${row('pencil', 'A flower\'s card', 'Tap a flower to see its file name, length, how often you heard it and when it was recorded. From the card: send the bee to play it now, gather it, redraw it, make it private, or add it to another patch.')}
    ${row('dry', 'Dry flowers', 'A recording you have not played for 30 days dries out but stays standing. Play it once and a sprout comes up. Play it again and it turns green.')}
    <h3>Gathering and writing</h3>
    ${row('basket', 'Gathering', 'Drag an open flower into the basket, or choose gather on its card. Buds cannot be gathered until you have heard them. A cut stem stays where it grew.')}
    ${row('pencil', 'Writing', 'Tap the basket, choose which gathered flowers to write about, and write on the tag. The prompt comes from the reflect column of your sheet; the circle arrow gives another. Add #tags and @people.')}
    ${row('share', 'Doing something', 'After the tag, a slip gives you something to do, from the do something column. If someone is tagged you are asked whether you shared it with them.')}
    ${row('clock', 'Waiting baskets', 'If you choose later on the slip, a dot appears on the basket icon. You are reminded the next day and once more within the week.')}
    <h3>Patches</h3>
    ${row('newpatch', 'Making a patch', 'In Carrier Baskets, tap new patch and name it. Add recordings to it from any flower\'s card; the recording stays in the patch it came from too.')}
    ${row('mic', 'Record or add', 'In a patch you made, the cream microphone records into it and the cream arrow adds recordings from your computer (audio only). They are saved in Patches / handmade / the patch name.')}
    ${row('pencil', 'Renaming a patch', 'Open a patch you made and tap its name at the top. Type the new name and press enter. Its folder in Patches / handmade keeps its first name.')}
    ${row('star', 'Favourites', 'Star a patch on its page. In Carrier Baskets, the star shows only your favourite patches; tap it again to see all.')}
    <h3>Private</h3>
    ${row('eye', 'Private flowers', 'Make a flower private from its card. It is scribbled over in a darker shade of its patch, and the bee leaves it alone.')}
    ${row('torch', 'The torch', 'The only light. Pick it up and the light shows only on scribbled flowers: it thins the scribble, and resting it on one brings the bee to play it. Put it down and they stay scribbled. It is top right in Sonic Garden.')}
    <h3>The two views</h3>
    ${row('basket', 'Carrier Baskets', 'The basket icon shows every day as a patch, each basket holding what you gathered. Search by date, place, kind or words. Tap a patch to open it.')}
    ${row('walk', 'Sonic Garden', 'The footprints icon walks you back through the days in 3D. The recordings you have not gathered grow there. Tap one and the bee plays it. Drag to look, scroll or use the arrow keys to walk.')}
    <h3>Your folder</h3>
    ${row('basket', 'Patches', 'Patches has two folders. handmade holds what you record or add in the patches you make. daily has a folder for each day: patch.md lists what you were offered, how often you heard each one, what you gathered and what was deleted, and what the bee played.wav keeps everything you heard that day, overlaps and all.')}
    ${row('pencil', 'Carrier Bags', 'Each basket you write about gets a folder in Carrier Bags, named with its date and first tag: the recordings you chose, tag.md and slip.md. reflections.csv keeps a row for each.')}
    <h3>Settings</h3>
    ${row('gear', 'Recordings folder', 'Choose your sonic ecosystem folder. The tool reads it each time it opens, so anything you add or delete there shows up without uploading. Choose it again to change it.')}
    ${row('gear', 'Check for new recordings', 'Reads the folder again now, instead of waiting for the next time you open the tool.')}
    ${row('gear', 'Baskets', 'Recordings from phones, Zoom recorders and other close recorders go in one basket; laptop, iPad and other recordings in the second. A folder counts as the first kind if its name has phone, recorder, close or zoom in it.')}
    ${row('gear', 'How the bee chooses', 'In order plays the least played recordings first. Wander plays them in a random order, skips what it just played, and comes back to them later in the day.')}
    ${row('gear', 'Wander to other patches', 'After 3 recordings in a patch have been heard to the end, the bee flies to another patch at random, older days and the patches you made included, and the view goes with it. Off: it stays in one patch all day.')}
    ${row('gear', 'While you write', 'Loop plays the recordings you are writing about, one after another, over and over, until you close the basket. Quiet plays nothing.')}
    ${row('gear', 'Prompts sheet', 'The link to your Google Sheet, with a reflect column and a do something column. Change the link to use another sheet. Rows you add show up the next time you open the tool.')}
    ${row('gear', 'Where your writing goes', 'Shows where tags, slips and the recordings you chose are saved in your folder.')}
    <p class="note">In Brave, turn on brave://flags/#file-system-access-api so the tool can open your folder. Otherwise it has to copy your recordings into the browser.</p>
    <p class="note">Recordings are read from this computer and are not uploaded or copied.</p></div>`;
  document.body.appendChild(el);
  const INK = todayInk(); el.style.setProperty('--sInk', INK); el.style.setProperty('--sSoft', mix(INK, '#ffffff', .7));
  { const bg = el.querySelector('.bg'), dpr = Math.min(devicePixelRatio || 1, 2), W = innerWidth, H = innerHeight; bg.width = W * dpr; bg.height = H * dpr; const g = bg.getContext('2d'); g.scale(dpr, dpr);
    const full = CR.mk(W, H); full.getContext('2d').fillRect(0, 0, W, H); g.fillStyle = SOIL; g.fillRect(0, 0, W, H); paintTex(g, full, SOIL, 'soil-setup', -.35); }
  const pics2 = { bee: (g, w, h) => { if (!IMG.bee) return; const bw = w * .8, bh = bw * IMG.bee.height / IMG.bee.width; g.drawImage(IMG.bee, (w - bw) / 2, (h - bh) / 2, bw, bh); }, bud: (g, w, h) => { const t = TYPES[3], tc = TYPE_COL[3], fh = h, fw = fh * 420 / 900; g.strokeStyle = GREEN; g.lineWidth = 3; g.beginPath(); g.moveTo(w * .3, h); g.lineTo(w * .3, h * .35); g.stroke(); g.fillStyle = mix(tc[2], GREEN, .35); g.beginPath(); g.ellipse(w * .3, h * .28, 4, 7, 0, 0, 7); g.fill(); g.drawImage(CR.tint(IMG['stem_' + t], GREEN), w * .7 - fw / 2, 0, fw, fh); g.drawImage(CR.tint(IMG['head_' + t], tc[2]), w * .7 - fw / 2, 0, fw, fh); },
    dry: (g, w, h) => { const t = TYPES[0], fh = h * 1.1, fw = fh * 420 / 900; g.save(); g.translate(w / 2, h); g.rotate(.4); g.drawImage(CR.tint(IMG['stem_' + t], mix(DRY, '#ffffff', .35)), -fw / 2, -fh, fw, fh); g.drawImage(CR.tint(IMG['head_' + t], mix(DRY, '#ffffff', .25)), -fw / 2, -fh, fw, fh); g.restore(); } };
  const lines = { eye: (g, w, h, L) => { L(Array.from({ length: 20 }, (_, i) => [w * .15 + w * .7 * i / 19, h / 2 - h * .22 * Math.sin(i / 19 * Math.PI)]), 3); L(Array.from({ length: 20 }, (_, i) => [w * .15 + w * .7 * i / 19, h / 2 + h * .22 * Math.sin(i / 19 * Math.PI)]), 3); L(Array.from({ length: 12 }, (_, i) => [w / 2 + w * .1 * Math.cos(i / 11 * 6.4), h / 2 + h * .1 * Math.sin(i / 11 * 6.4)]), 3); }, pencil: (g, w, h, L) => { L([[w * .25, h * .78], [w * .72, h * .3], [w * .82, h * .4], [w * .35, h * .88], [w * .22, h * .9], [w * .25, h * .78]], 3); L([[w * .64, h * .38], [w * .74, h * .48]], 2); } };
  const THEME = { torch: '#ffd700', star: '#ffd700', eye: '#ffd700', who: '#ffd700', pencil: '#f2e6cc', newpatch: '#f2e6cc', mic: '#f2e6cc', upload: '#f2e6cc' };
  el.querySelectorAll('[data-ic]').forEach(c => { const k = c.dataset.ic, IK = THEME[k] || INK; if (pics2[k]) CR.icon(c, INK, pics2[k], 1); else CR.icon(c, IK, (g, w, h, L) => { g.strokeStyle = IK; (lines[k] || ICON[k])(g, w, h, L); }, hash(k)); });
  el.addEventListener('click', ev => { if (ev.target.closest('[data-a=close]')) el.remove(); });
}
/* a basket from your photo, drawn the same way as the others: cut it out from its background, keep the weave as crayon lines, make five angles */
async function importStyle(file){
  const img = await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = URL.createObjectURL(file); }); if (!img) return null;
  const W = 520, H = Math.round(W * img.height / img.width), c = CR.mk(W, H), g = c.getContext('2d'); g.drawImage(img, 0, 0, W, H);
  const d = g.getImageData(0, 0, W, H).data, n = W * H, lum = new Float32Array(n), m = new Uint8Array(n);
  let br = 0, bgc = 0, bb = 0, cnt = 0; const edge = (x, y) => { const p = (y * W + x) * 4; br += d[p]; bgc += d[p + 1]; bb += d[p + 2]; cnt++; };
  for (let x = 0; x < W; x += 2) { edge(x, 0); edge(x, H - 1); } for (let y = 0; y < H; y += 2) { edge(0, y); edge(W - 1, y); } br /= cnt; bgc /= cnt; bb /= cnt;
  for (let i = 0; i < n; i++) { const r = d[i * 4], gg = d[i * 4 + 1], b = d[i * 4 + 2]; lum[i] = (r + gg + b) / 3; const sat = Math.max(r, gg, b) - Math.min(r, gg, b);
    m[i] = (Math.abs(r - br) + Math.abs(gg - bgc) + Math.abs(b - bb) > 50 && sat > 22) ? 1 : 0; }
  // keep the biggest piece
  const lab = new Int32Array(n), sizes = [0]; let best = 0;
  for (let i = 0; i < n; i++) { if (!m[i] || lab[i]) continue; const id = sizes.length, q = [i]; lab[i] = id; let sz = 0;
    while (q.length) { const p = q.pop(); sz++; const x = p % W, y = (p / W) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, k = ny * W + nx; if (nx >= 0 && ny >= 0 && nx < W && ny < H && m[k] && !lab[k]) { lab[k] = id; q.push(k); } } }
    sizes.push(sz); if (sz > (sizes[best] || 0)) best = id; }
  if (!best || sizes[best] < n * .03) return null;
  // weave: brighter than its surroundings
  const blur = new Float32Array(n), R = 5; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0, k = 0; for (let dy = -R; dy <= R; dy += 2) for (let dx = -R; dx <= R; dx += 2) { const nx = Math.min(W - 1, Math.max(0, x + dx)), ny = Math.min(H - 1, Math.max(0, y + dy)); s += lum[ny * W + nx]; k++; } blur[y * W + x] = s / k; }
  const fill = CR.mk(W, H), lines = CR.mk(W, H), fd = fill.getContext('2d').createImageData(W, H), ld = lines.getContext('2d').createImageData(W, H);
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (let i = 0; i < n; i++) { if (lab[i] !== best) continue; const x = i % W, y = (i / W) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    fd.data[i * 4] = fd.data[i * 4 + 1] = fd.data[i * 4 + 2] = 255; fd.data[i * 4 + 3] = 255;
    let edgeP = false; for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) { const k = (y + dy) * W + x + dx; if (lab[k] !== best) edgeP = true; }
    if (lum[i] - blur[i] > 4 || edgeP) { ld.data[i * 4] = ld.data[i * 4 + 1] = ld.data[i * 4 + 2] = 255; ld.data[i * 4 + 3] = 255; } }
  fill.getContext('2d').putImageData(fd, 0, 0); const lg = lines.getContext('2d'); lg.putImageData(ld, 0, 0); CR.wax(lg, W, H, .45);
  const id = 'own' + now(), keys = [], toImg = cv => new Promise(r => cv.toBlob(async bl => { const i = new Image(); i.src = URL.createObjectURL(bl); await new Promise(z => { i.onload = i.onerror = z; }); r({ i, bl }); }, 'image/png'));
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
  for (const [ang, flip] of [[-25, 0], [0, 0], [25, 0], [-20, 1], [15, 1]]) {
    const out = []; for (const src of [fill, lines]) { const D = Math.ceil(Math.hypot(bw, bh)) + 8, o = CR.mk(D, D), og = o.getContext('2d'); og.translate(D / 2, D / 2); og.rotate(ang * Math.PI / 180); if (flip) og.scale(-1, 1); og.drawImage(src, x0, y0, bw, bh, -bw / 2, -bh / 2, bw, bh); out.push(o); }
    const k = id + '_' + keys.length; const [F, Lc] = await Promise.all(out.map(toImg)); IMG['bfill' + k] = F.i; IMG['basket' + k] = Lc.i; await idbPut('st:f:' + k, F.bl); await idbPut('st:l:' + k, Lc.bl); keys.push(k);
    BMOUTH[k] = { cx: .5, lip: .4, top: .1, w: .3 }; }
  const st = { id, name: 'my basket ' + (STYLES.length - 1), keys }; STYLES.push(st); const mine = store.get('styles', []); mine.push(st); store.set('styles', mine); logEvent('basket_style_added', '', { detail: id });
  return id;
}
async function loadStyles(){ for (const st of store.get('styles', [])) { for (const k of st.keys) for (const [p, kind] of [['bfill', 'f'], ['basket', 'l']]) { const bl = await idbGet('st:' + kind + ':' + k); if (bl) { const i = new Image(); i.src = URL.createObjectURL(bl); await new Promise(z => { i.onload = i.onerror = z; }); IMG[p + k] = i; } }
  if (st.keys.every(k => IMG['basket' + k])) { STYLES.push(st); st.keys.forEach(k => BMOUTH[k] = { cx: .5, lip: .4, top: .1, w: .3 }); } } }
addEventListener('keydown', e => { if (e.key === 'Escape') { closeCard(); closeRedraw(false); $('#setupSheet')?.remove(); if (tv) { const en = tv.entry; if (en && (en.text || (en.tags || []).length) && !entries.includes(en)) { en.status = 'waiting'; entries.push(en); saveEntries(); } closeTag(); renderTop(); } } });

/* =================== redraw a flower with crayons =================== */
const CRAYONS = ['#e06666', '#e69138', '#f1c232', '#00973f', '#6fa8dc', '#8e7cc3', '#94562e', '#2b1a1f'];
let rd = null;
function redraw(id, f){
  const el = document.createElement('div'); el.id = 'redraw';
  el.innerHTML = `<div class="sheet" role="dialog" aria-label="redraw"><h2>redraw</h2><canvas id="pad"></canvas><canvas id="box" aria-label="crayons and eraser"></canvas><div class="acts"><button id="rdX" aria-label="cancel"><canvas class="ic"></canvas></button><button id="rdOk" aria-label="done"><canvas class="ic"></canvas></button></div></div>`;
  document.body.appendChild(el);
  const pad = $('#pad'), box = $('#box'), dpr = Math.min(devicePixelRatio || 1, 2), pw = pad.clientWidth, ph = pad.clientHeight;
  pad.width = pw * dpr; pad.height = ph * dpr;
  const art = CR.mk(pad.width, pad.height), ag = art.getContext('2d');   // what you've drawn
  rd = { id, f, pick: 0, art, dpr };
  const pg = pad.getContext('2d');
  const show = (live) => { pg.clearRect(0, 0, pad.width, pad.height); pg.drawImage(art, 0, 0); if (live) pg.drawImage(live, 0, 0); };
  // crayons: the tops only, all the same shape, and an eraser the same size without the tip
  const paintBox = () => { const bw = box.clientWidth, bh = box.clientHeight; box.width = bw * dpr; box.height = bh * dpr; const g = box.getContext('2d'); g.scale(dpr, dpr);
    const CW = 34, gap = 12, n = 9, x0 = (bw - (n * CW + (n - 1) * gap)) / 2, tip = 28, top0 = 8; rd.slots = [];
    for (let k = 0; k < n; k++) { const x = x0 + k * (CW + gap), y = top0 + (rd.pick === k ? 0 : 6), col = k < 8 ? CRAYONS[k] : '#f2a7b8';
      const shape = k < 8 ? [[x + CW / 2, y], [x + CW, y + tip], [x + CW, bh], [x, bh], [x, y + tip]] : [[x, y + tip], [x + CW, y + tip], [x + CW, bh], [x, bh]];
      const M = CR.polyMask(bw, bh, shape); CR.colorIn(g, M, col, 'c' + k, 4, 3, 1.2);
      const dark = mix(col, '#000000', .45); CR.line(g, shape.concat([shape[0]]), 2.5, dark, 'o' + k, 1, .3);
      if (k < 8) [y + tip + 12, y + tip + 19].forEach(yy => CR.line(g, [[x, yy], [x + CW, yy]], 2, dark, 'b' + k + yy, 1, .3));
      rd.slots.push([x, x + CW]); } };
  paintBox();
  box.onclick = e => { const r = box.getBoundingClientRect(), x = e.clientX - r.left; const k = rd.slots.findIndex(([a, b]) => x >= a && x <= b); if (k >= 0) { rd.pick = k; paintBox(); } };
  CR.icon($('#rdX canvas'), todayInk(), (g, w, h, L) => ICON.x(g, w, h, L), 3); CR.icon($('#rdOk canvas'), todayInk(), (g, w, h, L) => ICON.ok(g, w, h, L), 4);
  let stroke = null, pts = [];
  pad.onpointerdown = e => { pad.setPointerCapture(e.pointerId); const r = pad.getBoundingClientRect(); pts = [[(e.clientX - r.left) * dpr, (e.clientY - r.top) * dpr]]; stroke = CR.mk(pad.width, pad.height); };
  pad.onpointermove = e => { if (!stroke) return; const r = pad.getBoundingClientRect(); pts.push([(e.clientX - r.left) * dpr, (e.clientY - r.top) * dpr]);
    const g = stroke.getContext('2d'); g.clearRect(0, 0, stroke.width, stroke.height);
    if (rd.pick === 8) { const s = CR.mk(pad.width, pad.height), sg = s.getContext('2d'); sg.drawImage(art, 0, 0); show(); pg.save(); pg.globalCompositeOperation = 'destination-out'; pg.lineWidth = 22 * dpr; pg.lineCap = 'round'; pg.lineJoin = 'round'; pg.beginPath(); pts.forEach(([x, y], i) => i ? pg.lineTo(x, y) : pg.moveTo(x, y)); pg.stroke(); pg.restore(); return; }
    g.strokeStyle = CRAYONS[rd.pick]; g.lineWidth = 9 * dpr; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); CR.wax(g, stroke.width, stroke.height, .85); show(stroke); };
  pad.onpointerup = () => { if (!stroke) return;
    if (rd.pick === 8) { ag.save(); ag.globalCompositeOperation = 'destination-out'; ag.lineWidth = 22 * dpr; ag.lineCap = 'round'; ag.lineJoin = 'round'; ag.beginPath(); pts.forEach(([x, y], i) => i ? ag.lineTo(x, y) : ag.moveTo(x, y)); ag.stroke(); ag.restore(); }
    else ag.drawImage(stroke, 0, 0);
    stroke = null; show(); };
  $('#rdX').onclick = () => closeRedraw(false); $('#rdOk').onclick = () => closeRedraw(true);
  show();
}
async function closeRedraw(save){
  const el = $('#redraw'); if (!el || !rd) { el?.remove(); return; }
  if (save) {
    // trim to what was drawn, keep it as this flower everywhere
    const { art, id } = rd, g = art.getContext('2d'), d = g.getImageData(0, 0, art.width, art.height).data; let x0 = art.width, y0 = art.height, x1 = -1, y1 = -1;
    for (let y = 0; y < art.height; y += 2) for (let x = 0; x < art.width; x += 2) if (d[(y * art.width + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 > 0) { const c = CR.mk(x1 - x0 + 4, y1 - y0 + 4); c.getContext('2d').drawImage(art, -x0 + 2, -y0 + 2);
      const blob = await new Promise(r => c.toBlob(r, 'image/png')); await idbPut('d:' + id, blob);
      const ids = store.get('drawnIds', []); if (!ids.includes(id)) { ids.push(id); store.set('drawnIds', ids); }
      const i = new Image(); i.src = URL.createObjectURL(blob); await new Promise(r => { i.onload = i.onerror = r; }); drawn.set(id, i); logEvent('redrawn', id); }
  }
  el.remove(); rd = null;
}

/* =================== bringing the archive in: read from a folder on this computer, nothing goes online =================== */
$('#fileIn').onchange = e => ingest([...e.target.files]);
async function ingest(files, quiet){
  const list = files.filter(f => AUDIO_EXT.test(f.name) && !/(^|\/)carrier bags\//i.test(f._rel || f.webkitRelativePath || '') && !(/(^|\/)patches\//i.test(f._rel || f.webkitRelativePath || '') && !/(^|\/)patches\/handmade\//i.test(f._rel || f.webkitRelativePath || ''))); if (!list.length) { if (!quiet) say(files.length ? 'no recordings in that folder (m4a, mp3, wav…)' : 'nothing chosen', 3500); return; }
  try { navigator.storage?.persist && await navigator.storage.persist(); } catch (e) {}
  const known = new Set(index.map(s => s.id)), added = []; let n = 0;
  for (const f of list) { n++; const id = f._rel || f.webkitRelativePath || f.name; if (known.has(id)) continue; if (!quiet) say(`reading ${n} of ${list.length}`, 0);
    const dn = dateFromName(f.name), dm = dn ? null : await dateFromMeta(f), d = dn || dm || new Date(f.lastModified); if (!f._rel && !(await idbPut('a:' + id, f))) continue;   // a chosen folder is read directly, nothing is copied
    added.push({ id, name: f.name, date: d.toISOString(), src: dn ? 'name' : dm ? 'meta' : 'file', dur: await durOf(f), dated2: true }); }
  if (quiet && !added.length) return;
  index = index.concat(added); shared.set('index', index); logEvent('archive_added', '', { count: added.length });
  makeBaskets(); planRoute();
  if (quiet) { L = null; if (view === 'garden') renderGarden(); }   // found by itself in the background: stay where you are (23 Dec)
  else { closeCard(); $('#setupSheet')?.remove(); const t = days().slice(-1)[0]; if (t) { bee.key = t.key; bee.awake = true; go(t.key); } }
  say(added.length ? added.length + (added.length === 1 ? ' new recording brought in' : ' new recordings brought in') : 'nothing new in the folder', 3500); if (!days().length) say('no baskets yet: the recordings need dates from earlier years', 6000);
}
async function redate(){ if (redate.busy) return; redate.busy = true; let n = 0;
  for (const s of index) { if (s.dated2 || s.src === 'name') continue; const f = await soundBlob(s.id); if (!f) continue; s.dated2 = true;
    const d = dateFromName(s.name) || await dateFromMeta(f) || (f.lastModified ? new Date(f.lastModified) : null);   // last: the date the file itself carries on your computer
    if (d && d.toISOString() !== s.date) { s.date = d.toISOString(); s.src = dateFromName(s.name) ? 'name' : (await dateFromMeta(f)) ? 'meta' : 'file'; n++; } }
  shared.set('index', index); redate.busy = false; if (n) { logEvent('dates_from_files', '', { count: n }); L = null; } }
async function walkDir(dir, path){ const out = []; for await (const [name, h] of dir.entries()) { if (h.kind === 'directory' && /^carrier bags$/i.test(name)) continue;
  if (h.kind === 'file' && AUDIO_EXT.test(name)) { try { const f = await h.getFile(); f._rel = path + name; out.push(f); } catch (e) {} }
  else if (h.kind === 'directory') out.push(...await walkDir(h, path + name + '/')); } return out; }
async function pickFolder(){
  if (!window.showDirectoryPicker || window.top !== window) { $('#fileIn').click(); return; }
  try { const h = await showDirectoryPicker({ id: 'recordings', mode: 'readwrite' }); await idbPut('folder', h); folderLive = true; closeCard(); const fs = await walkDir(h, h.name + '/'); forgetGone(fs, h.name); await ingest(fs); freeCopies(); flushPending(); writeAllPatches(); } catch (e) { if (e && e.name !== 'AbortError') { say('could not open the folder here, try again', 3000); } }
}
async function freeCopies(){ const ks = (await idbKeys()) || []; let n = 0;
  for (const k of ks) { if (typeof k !== 'string' || !k.startsWith('a:')) continue; if (await fromFolder(k.slice(2))) { await idbDel(k); n++; } }
  if (n) logEvent('copies_freed', '', { count: n }); return n; }
// a recording deleted from the archive leaves the garden, but a trace stays: its name and the day it went (for the patch list)
function forgetGone(files, root){ const here = new Set(files.map(f => f._rel)), pre = root + '/';
  const gone = shared.get('gone', {}), lost = index.filter(s => s.id.startsWith(pre) && !here.has(s.id)); if (!lost.length) return 0;
  const ids = new Set(lost.map(s => s.id));
  for (const s of lost) gone[s.id] = { name: s.name, date: s.date, dur: s.dur, gone: new Date().toISOString(), baskets: baskets.filter(b => b.ids.includes(s.id)).map(b => b.key) };
  index = index.filter(s => !ids.has(s.id)); shared.set('index', index); shared.set('gone', gone);
  for (const b of baskets) b.ids = b.ids.filter(id => !ids.has(id)); saveBaskets();
  logEvent('archive_removed', '', { count: lost.length }); L = null; layerKey = ''; if (view === 'garden') renderGarden(); else if (typeof redraw === 'function') redraw(); return lost.length; }
let folderLive = false;   // true once this browser can read the folder by itself
async function recheckFolder(ask){
  const h = await idbGet('folder'); if (!h || !h.queryPermission) return false;
  let p = await h.queryPermission({ mode: 'read' }); if (p !== 'granted' && ask) p = await h.requestPermission({ mode: 'read' });
  if (p !== 'granted') return false; folderLive = true; const fs = await walkDir(h, h.name + '/'); forgetGone(fs, h.name); await ingest(fs, !ask); freeCopies(); return true;
}

/* =================== check out: a basket's recordings leave with you =================== */
function checkout(){
  const b = cur(); if (!b) return;
  const c = card(`<div class="t">name this carrier bag</div><input id="bagName" type="text" value="${esc(b.patch ? b.name : basketName(b))}" style="font:16px ui-monospace,monospace;width:100%;margin-top:6px"><div class="row"><button data-a="save">save to Carrier Bags</button></div>`);
  const go2 = async () => { const nm = ($('#bagName').value || '').trim().replace(/[\\/:*?"<>|]/g, '') || 'carrier bag'; closeCard(); await saveBag(b, iso(new Date()) + ' ' + nm); };
  c.addEventListener('click', e => { if (e.target.closest('[data-a=save]')) go2(); }); $('#bagName').onkeydown = e => { if (e.key === 'Enter') go2(); }; $('#bagName').select();
}
async function saveBag(b, folderName){
  const lines = ['Sonic Archive Ecosystem', folderName, b.patch ? b.name : 'basket of ' + pretty(fromIso(b.day)), 'checked out ' + new Date().toLocaleString(), ''], files = [];
  for (const id of b.ids) { const s = soundOf(id) || { name: id }, blob = await soundBlob(id); if (blob) files.push([s.name, blob]);
    lines.push(s.name, '  from: ' + (sourceOf(id) === 'phones' ? 'Phones' : 'Laptop, iPad, Other'), '  recorded: ' + (s.present ? 'now' : pretty(new Date(s.date))), '  played: ' + (plays[id] || 0), privates[id] ? '  private' : '', ''); }
  const log = store.get('log', []), csv = 'time,event,sound,basket\n' + log.filter(l => !l.basket || l.basket === b.key || b.ids.includes(l.id)).map(l => [l.t, l.type, '"' + String(l.id || '').replace(/"/g, "'") + '"', '"' + (l.basket || '') + '"'].join(',')).join('\n');
  // into the sonic ecosystem folder on this computer: Carrier Bags / <date name>
  const root = await idbGet('folder');
  if (root && root.getDirectoryHandle) {
    try { let p = await root.queryPermission({ mode: 'readwrite' }); if (p !== 'granted') p = await root.requestPermission({ mode: 'readwrite' });
      if (p === 'granted') {
        const bags = await root.getDirectoryHandle('Carrier Bags', { create: true }), dir = await bags.getDirectoryHandle(folderName, { create: true });
        const put = async (name, data) => { const fh = await dir.getFileHandle(name, { create: true }), w = await fh.createWritable(); await w.write(data); await w.close(); };
        for (const [n, bl] of files) await put(n, bl);
        await put('receipt.txt', lines.join('\n')); await put('encounters.csv', csv);
        logEvent('checked_out', '', { basket: b.key, detail: folderName }); say('saved in Carrier Bags / ' + folderName, 4000); return; }
    } catch (e) {}
  }
  // where the browser can't write to the folder (inside claude.ai, or a browser without folder access): a zip named the same, to put in Carrier Bags yourself
  if (typeof JSZip === 'undefined') return;
  const zip = new JSZip(), d = zip.folder(folderName); files.forEach(([n, bl]) => d.file(n, bl)); d.file('receipt.txt', lines.join('\n')); d.file('encounters.csv', csv);
  const out = await zip.generateAsync({ type: 'blob' }), a = document.createElement('a'); a.href = URL.createObjectURL(out); a.download = folderName + '.zip'; a.click();
  logEvent('checked_out', '', { basket: b.key, detail: folderName }); say('downloaded ' + folderName + '.zip: put it in Carrier Bags', 5000);
}

/* =================== start =================== */
addEventListener('resize', () => { if (view === 'garden') renderGarden(); L = null; });
(async () => {
  { const T = 360, c = CR.mk(T, T), g = c.getContext('2d'), m = CR.mk(T, T); m.getContext('2d').fillRect(0, 0, T, T); g.fillStyle = SOIL; g.fillRect(0, 0, T, T); paintTex(g, m, SOIL, 'page', -.35);
    const url = 'url(' + c.toDataURL() + ')'; document.body.style.background = url + ' 0 0 / ' + T + 'px repeat ' + SOIL; document.documentElement.style.setProperty('--soil', SOIL); ['#garden', '#day', '#top'].forEach(q => { const e = $(q); if (e) e.style.background = 'transparent'; }); }
  await Promise.all([openDB(), loadImages()]); await loadDrawn(); await loadStyles();
  makeBaskets(); planRoute();
  const t = days().slice(-1)[0];
  if (t) { bee.key = t.key; go(t.key); if (!bee.awake) say('tap anywhere to wake the bee', 0); }
  else { goGarden(); setupCard(); }
  recheckFolder(false).then(ok => { if (ok) { flushPending(); writeAllPatches(); } redate(); }); measureAll(); loadPrompts(); remind(); setInterval(remind, 30 * 60e3);
  requestAnimationFrame(frame);
  window.__g = { ICON, IMG, crayonBox, colorsOf, dateFromMeta, go, goGarden, get view(){ return view; }, ingest, favs, get L(){ return L; }, redraw, bee, gather, openTag, readTag, get tv(){ return tv; }, get entries(){ return entries; }, heard, revive, heardAll, cur, helpCard, setupCard, get prompts(){ return prompts; }, set prompts(v){ prompts = v; }, reflectionsCsv, tagMd, slipMd, get beeMode(){ return beeMode; }, saveEntry, idbPut, flushPending, soundBlob };
})();
}
