/* Sonic Archive Ecosystem: the walk back through the days.
   today's basket is closest; each step forward is a day further back.
   it reads the same recordings, listens and gathered flowers as the 2D view: what grows in the soil here is what you have not gathered. */
(() => {
const PAL = (typeof COLORS !== 'undefined' && COLORS.length) ? COLORS : [['dream', '#730d08', '#68bcff']];
function hash(s){ let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed){ let s = hash(seed) || 1; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }
const months = {};
function monthOrder(ym){ if (months[ym]) return months[ym]; const r = rng('colors' + ym), o = PAL.map((_, i) => i);
  for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return months[ym] = o; }
const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const palOf = day => PAL[monthOrder(day.slice(0, 7))[(+day.slice(8, 10) - 1) % PAL.length]];
const col = h => new THREE.Color(h);
const mix = (a, b, t) => col(a).lerp(col(b), t);

// kinds of recording each get their own flower. in this prototype the kind is made up; with the real archive it comes from where the recording came from (phone, laptop, Dolby On...)
const TYPES = ['daisy', 'puff', 'bell', 'tulip', 'aster', 'poppy'];   // shortest recording to longest, as in the 2D garden
const LEN_STEPS = [15, 45, 120, 300, 900], typeOfLen = d => { let t = 0; while (t < LEN_STEPS.length && d >= LEN_STEPS[t]) t++; return t; };
// each kind of recording also keeps its own colors, taken from one of the reference combos, so you can tell kinds apart on every day
const TYPE_COL = ['superjack', 'julie', 'hojicha', 'chai', 'dream', 'melodies'].map((n, i) => PAL.find(p => p[0] === n) || PAL[(i * 7) % PAL.length]);
// your archive, as the 2D view keeps it on this computer
const params = new URLSearchParams(location.search), testDate = params.get('date'), PFX = testDate ? 'cbt_' : 'cb_';
const ls = (k, d, pfx = PFX) => { try { const v = localStorage.getItem(pfx + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
const lset = (k, v) => { try { localStorage.setItem(PFX + k, JSON.stringify(v)); } catch (e) {} };
const index = ls('index', [], 'cb_'), privates = ls('private', {});
const today = testDate ? new Date(testDate + 'T12:00') : new Date(), DAY = 864e5, DIE_DAYS = 30;
const soundOf = id => index.find(s => s.id === id);
const palOfB = b => PAL[monthOrder(b.day.slice(0, 7) + (b.src === 'other' ? 'o' : ''))[(+b.day.slice(8, 10) - 1) % PAL.length]];
const fresh = () => ({ plays: ls('plays', {}), heard: ls('heard', {}), last: ls('last', {}), revive: ls('revive', {}) });
let st = fresh();
const ageOf = (id, day) => { const t = st.last[id] || new Date(day + 'T12:00').getTime(); return Math.max(0, Math.min(1, (today - t) / DAY / DIE_DAYS)); };
const BMOUTH = {"5": {"cx": 0.6300612803837063, "lip": 0.4938080495356037, "top": 0.09597523219814241, "w": 0.26878612716763006}, "6": {"cx": 0.5224332669935781, "lip": 0.4283464566929134, "top": 0.10236220472440945, "w": 0.32794117647058824}, "7": {"cx": 0.41094793685526243, "lip": 0.37597503900156004, "top": 0.0998439937597504, "w": 0.3803863298662704}, "8": {"cx": 0.5695676757685122, "lip": 0.38557993730407525, "top": 0.10031347962382445, "w": 0.3699851411589896}, "9": {"cx": 0.40930085923284626, "lip": 0.46841294298921415, "top": 0.09553158705701079, "w": 0.29148629148629146}, "10": {"cx": 0.7121317840337652, "lip": 0.5241477272727273, "top": 0.09375, "w": 0.34257975034674065}, "11": {"cx": 0.6386059020923806, "lip": 0.38439306358381503, "top": 0.09248554913294797, "w": 0.48823529411764705}, "12": {"cx": 0.4910106519226497, "lip": 0.2687224669603524, "top": 0.11894273127753303, "w": 0.5209840810419681}, "13": {"cx": 0.47895876500945933, "lip": 0.2867647058823529, "top": 0.12205882352941176, "w": 0.5151079136690647}, "14": {"cx": 0.31235600879290726, "lip": 0.4703389830508475, "top": 0.09180790960451977, "w": 0.4056338028169014}, "0": {"cx": 0.515, "lip": 0.393, "top": 0.11, "w": 0.28}, "1": {"cx": 0.515, "lip": 0.393, "top": 0.11, "w": 0.28}, "2": {"cx": 0.515, "lip": 0.393, "top": 0.11, "w": 0.28}}, SRC_KEYS = { phones: ['5', '6', '7', '8', '9'], other: ['0', '1', '2'] };
// the days you have baskets for, newest first; in each, only the recordings you have not gathered
const days = ls('baskets3', []).filter(b => !b.patch && b.day).sort((a, b) => a.day < b.day ? 1 : -1).slice(0, 21).map(b => ({ key: b.key, day: b.day, src: b.src || 'phones', pal: palOfB(b),
  sounds: b.ids.filter(id => !(b.gathered || []).includes(id)).map(id => ({ id, priv: !!privates[id], type: typeOfLen((soundOf(id) || {}).dur || 0) })) }));
const empty = !days.length;
if (empty) { const d = iso(today); days.push({ key: d + '|phones', day: d, src: 'phones', pal: PAL[monthOrder(d.slice(0, 7))[(+d.slice(8, 10) - 1) % PAL.length]], sounds: [] }); }
const TODAY_P = PAL[monthOrder(iso(today).slice(0, 7))[(today.getDate() - 1) % PAL.length]];
const P0 = TODAY_P, night = mix(P0[1], '#000000', .82), dayTop = col('#5fa8e6'), dayLow = col('#bfe3fb');
// how light it is now where you are: the sun's height worked out from the time, the date, your time zone (for longitude) and a latitude near the Pacific Northwest
function daylight(t = new Date()){ const lat = 46 * Math.PI / 180, lon = -t.getTimezoneOffset() / 60 * 15, doy = Math.floor((t - new Date(t.getFullYear(), 0, 0)) / 864e5);
  const decl = -23.44 * Math.PI / 180 * Math.cos(2 * Math.PI / 365 * (doy + 10)), utcH = t.getUTCHours() + t.getUTCMinutes() / 60, solar = utcH + lon / 15, ha = (solar - 12) * 15 * Math.PI / 180;
  const el = Math.asin(Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(ha)) * 180 / Math.PI;
  return Math.max(0, Math.min(1, (el + 6) / 10)); }   // 0 at night, 1 once the sun is a few degrees up, a blend through dusk and dawn

// scene
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight); document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene(); scene.background = night.clone(); scene.fog = new THREE.Fog(night.clone(), 8, 62);
// the day sky: a gradient dome, lighter at the horizon
const skyDome = (() => { const cv = document.createElement('canvas'); cv.width = 4; cv.height = 256; const g = cv.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#' + dayTop.getHexString()); gr.addColorStop(.5, '#' + dayTop.clone().lerp(dayLow, .5).getHexString()); gr.addColorStop(1, '#' + dayLow.getHexString()); g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
  const m = new THREE.Mesh(new THREE.SphereGeometry(200, 32, 16), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), side: THREE.BackSide, fog: false, transparent: true, depthWrite: false }));
  m.renderOrder = -10; scene.add(m); return m; })();
const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, .05, 300);
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

const loader = new THREE.TextureLoader(), tex = {};
const T = name => tex[name] || (tex[name] = loader.load(ASSETS[name]));
function sprite(name, color, h, opts = {}){
  const m = new THREE.SpriteMaterial({ map: T(name), color, transparent: true, alphaTest: .3, fog: true, depthWrite: true });
  const s = new THREE.Sprite(m); const img = ASSETS[name]; s.center.set(.5, 0); s.userData.h = h;
  const t = T(name); const setScale = () => { const ar = t.image ? t.image.width / t.image.height : 1; s.scale.set(h * ar, h, 1); };
  if (t.image) setScale(); else t.onUpdate = setScale; setTimeout(setScale, 50); setTimeout(setScale, 400);
  return s;
}

// ground: dark soil with crayon scribble on top
const soil = mix(P0[1], '#1a0f08', .55), soilLight = mix(soil.getStyle(), '#ffffff', .08);   // today's colour, deepened toward soil
// the speckle used in the 2D garden: crayon tooth smeared on a slant
const TOOTH = (() => { const N = 256, v = new Float32Array(N * N); let s = 7; for (let i = 0; i < v.length; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; v[i] = s / 4294967296; }
  const o = new Uint8Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let t = 0; for (let k = -2; k <= 2; k++) t += v[((y + k) & 255) * N + ((x + k * 2) & 255)]; o[y * N + x] = t / 5 + v[y * N + x] * .45 < .5 ? 1 : 0; } return o; })();
const lum = c => .3 * c.r + .59 * c.g + .11 * c.b, speckOf = c => lum(c) < .3 ? c.clone().lerp(col('#ffffff'), .45) : c.clone().lerp(col('#1a0f08'), .6);
const speckTex = (c, a) => { const N = 256, cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d'), im = g.createImageData(N, N), sp = speckOf(c), al = a ?? (lum(c) < .3 ? .75 : .55);
  for (let i = 0; i < N * N; i++) { const q = TOOTH[i] ? al : 0, cc = { r: c.r * (1 - q) + sp.r * q, g: c.g * (1 - q) + sp.g * q, b: c.b * (1 - q) + sp.b * q }; im.data[i * 4] = cc.r * 255; im.data[i * 4 + 1] = cc.g * 255; im.data[i * 4 + 2] = cc.b * 255; im.data[i * 4 + 3] = 255; }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
const gtx = speckTex(soil); gtx.repeat.set(600 / 2.2, 600 / 2.2);
const g0 = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshBasicMaterial({ map: gtx, fog: true }));
g0.rotation.x = -Math.PI / 2; g0.renderOrder = -3; scene.add(g0);
const gt = T('ground'); gt.wrapS = gt.wrapT = THREE.RepeatWrapping; gt.repeat.set(160, 160);
const g1 = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshBasicMaterial({ color: soilLight, alphaMap: gt, transparent: true, opacity: .45, depthWrite: false, fog: true }));
g1.rotation.x = -Math.PI / 2; g1.position.y = .005; g1.renderOrder = -2;   // (the old ground scribble is replaced by the one even layer of strokes)

// stars
{ const r = rng('stars'), pos = [];
  for (let i = 0; i < 900; i++) { const a = r() * Math.PI * 2, e = .08 + r() * 1.3, R = 160; pos.push(Math.cos(a) * Math.cos(e) * R, Math.sin(e) * R, Math.sin(a) * Math.cos(e) * R - 40); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  scene.add(window.__stars = new THREE.Points(g, new THREE.PointsMaterial({ color: mix(P0[2], '#ffffff', .6), size: 1.6, sizeAttenuation: false, fog: false, transparent: true }))); }

// stems are green while a sound is alive and turn brown as it dies (not played for a long time); dead ones droop and their heads brown too
const GREEN = col('#00973f'), DRY = col('#94562e'), DEAD = col('#5a3a1e');
function stemColor(age){ return age < .85 ? GREEN.clone().lerp(DRY, age / .85) : DRY.clone().lerp(DEAD, (age - .85) / .15); }
function flowerAt(t, x, y, z, h, head, ctr, age = 0, side = 1){
  const wilt = age > .6 ? (age - .6) / .4 : 0;
  const hc = head.clone().lerp(DRY, wilt * .85), cc = ctr.clone().lerp(DEAD, wilt * .8);
  const st = sprite('stem_' + t, stemColor(age), h), hd = sprite('head_' + t, hc, h), ct = sprite('ctr_' + t, cc, h);
  const lean = side * wilt * .55;
  [st, hd, ct].forEach((o, i) => { o.material.rotation = lean; o.position.set(x, y, z + i * .001); });
  scene.add(st, hd, ct); [st, hd, ct].forEach(o => o.userData.full = o.scale.clone()); return [st, hd, ct];
}

// the basket in the round: its outline turned on a lathe, wrapped in a crayon weave in the day's colours; you can see inside
const PROFILE = [[0, 0], [.36, 0], [.40, .04], [.44, .09], [.47, .13], [.49, .17], [.515, .22], [.533, .26], [.545, .30], [.551, .35], [.554, .39], [.553, .43], [.55, .48], [.544, .52], [.533, .565], [.523, .61], [.508, .65], [.489, .70], [.463, .74], [.435, .78], [.405, .82], [.375, .86], [.36, .885], [.345, .9], [.33, .885]];
const WIMG = { weave3d: new Image(), scrib3d: new Image() }; WIMG.weave3d.src = ASSETS.weave3d; WIMG.scrib3d.src = ASSETS.scrib3d;
function basketTexture(ink, acc, seed){
  const c = document.createElement('canvas'); c.width = 1024; c.height = 384; const g = c.getContext('2d');
  const tx = new THREE.CanvasTexture(c); tx.wrapS = THREE.RepeatWrapping; tx.repeat.set(2, 1);
  const tintImg = (img, color) => { const t = document.createElement('canvas'); t.width = 1024; t.height = 384; const tg = t.getContext('2d'); tg.drawImage(img, 0, 0, 1024, 384); tg.globalCompositeOperation = 'source-in'; tg.fillStyle = color; tg.fillRect(0, 0, 1024, 384); return t; };
  const paint = () => { if (!WIMG.weave3d.complete || !WIMG.scrib3d.complete) return;
    g.fillStyle = mix(ink, '#000000', .45).getStyle(); g.fillRect(0, 0, 1024, 384);
    g.drawImage(tintImg(WIMG.scrib3d, col(acc).getStyle()), 0, 0); g.drawImage(tintImg(WIMG.weave3d, col(ink).getStyle()), 0, 0); tx.needsUpdate = true; };
  paint(); WIMG.weave3d.addEventListener('load', paint); WIMG.scrib3d.addEventListener('load', paint);
  return tx;
}
function makeBasket3D(ink, acc, BH, seed){
  const R = BH * .5, sph = new THREE.SphereGeometry(R, 160, 110), pos = sph.attributes.position, idx = sph.index.array, keep = [];
  // the opening is the ball cut by a plane facing out and a little up; a band across the top stays as the handle
  const D = new THREE.Vector3(0, .62, .78).normalize(), C = -.18, BAND = .7, BANDW = .14;
  const inBand = (nx, ny, nz) => Math.abs(nz - (-.05)) < BANDW && ny > 0;   // a strip running over the top from left to right
  const open = (x, y, z) => { const nx = x / R, ny = y / R, nz = z / R; return nx * D.x + ny * D.y + nz * D.z > C && !inBand(nx, ny, nz); };
  for (let t = 0; t < idx.length; t += 3) { let o = 0; for (let k = 0; k < 3; k++) { const v = idx[t + k]; if (open(pos.getX(v), pos.getY(v), pos.getZ(v))) o++; } if (!o) keep.push(idx[t], idx[t + 1], idx[t + 2]); }
  sph.setIndex(keep);
  const tx = basketTexture(ink, acc, seed); tx.repeat.set(3, 1.6);
  const outer = new THREE.Mesh(sph, new THREE.MeshBasicMaterial({ map: tx, side: THREE.FrontSide, fog: true }));
  const inner = new THREE.Mesh(sph, new THREE.MeshBasicMaterial({ map: tx, color: 0x777777, side: THREE.BackSide, fog: true }));
  const grp = new THREE.Group(); grp.add(outer, inner);
  // a thick woven rim around the opening and along both edges of the handle, so the cut edges read as the basket's lip
  const rimMat = new THREE.MeshBasicMaterial({ map: tx, color: 0xdddddd, fog: true }), rimR = BH * .03;
  const u = new THREE.Vector3(1, 0, 0), v = new THREE.Vector3().crossVectors(D, u).normalize(), rc = Math.sqrt(1 - C * C) * R;
  const ring = []; for (let k = 0; k <= 160; k++) { const a = k / 160 * Math.PI * 2; ring.push(new THREE.Vector3().addScaledVector(D, C * R).addScaledVector(u, Math.cos(a) * rc).addScaledVector(v, Math.sin(a) * rc)); }
  const pieces = []; let curP = [];
  ring.forEach(p => { if (inBand(p.x / R, p.y / R, p.z / R)) { if (curP.length > 1) pieces.push(curP); curP = []; } else curP.push(p); }); if (curP.length > 1) pieces.push(curP);
  if (pieces.length > 1 && pieces[0][0].distanceTo(pieces[pieces.length - 1].slice(-1)[0]) < .05) { pieces[0] = pieces.pop().concat(pieces[0]); }
  for (const side of [-1, 1]) { const band = []; for (let k = 0; k <= 60; k++) { const a = k / 60 * Math.PI, z = (-.05 + side * BANDW) * R, rr = Math.sqrt(R * R - z * z); const p = new THREE.Vector3(Math.cos(a) * rr, Math.sin(a) * rr, z);
      if (p.x * D.x / R + p.y * D.y / R + p.z * D.z / R > C - .02) band.push(p); } if (band.length > 1) pieces.push(band); }
  pieces.forEach(pts => grp.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 2, rimR, 8, false), rimMat)));
  grp.children.forEach(m => { m.position.y = R; });
  return grp;
}

// one recording in the soil: a closed bud until it has been heard all the way through, then its flower, drying as it goes unplayed
const flowerHits = [];
function grow(snd, d){
  (snd.objs || []).forEach(o => { scene.remove(o); const k = flowerHits.indexOf(o); if (k >= 0) flowerHits.splice(k, 1); });
  const tc = TYPE_COL[snd.type], t = TYPES[snd.type], pl = st.plays[snd.id] || 0;
  if (!st.heard[snd.id]) { const s1 = sprite('stem_' + t, col('#00973f'), .5), bd = sprite('head_' + t, col(tc[2]).clone().lerp(col('#00973f'), .45), .16);
    s1.position.set(snd.x, 0, snd.z); bd.position.set(snd.x, .37, snd.z + .001); scene.add(s1, bd); snd.objs = [s1, bd]; snd.top = .4; }
  else { const h = .8 + .25 * Math.sqrt(pl), age = st.revive[snd.id] === 1 ? 1 : ageOf(snd.id, d.day); snd.objs = flowerAt(t, snd.x, 0, snd.z, h, col(tc[2]), col(tc[3] || tc[1]), age, snd.side); snd.top = h * .78; }
  snd.objs.forEach(o => { o.userData.snd = snd; flowerHits.push(o); });
  if (snd.priv) { const sc = scribSprite(snd, d); sc.position.set(snd.x - (st.heard[snd.id] ? .19 : .02), Math.max(.3, snd.top) - (st.heard[snd.id] ? .18 : .06), snd.z + .02); scene.add(sc); snd.objs.push(sc); snd.scrib = sc; sc.userData.snd = snd; flowerHits.push(sc); }
}
// a private recording: scribbled over in the day's colour, as in the 2D view (23 Dec)
function scribSprite(snd, d){ const c = document.createElement('canvas'); c.width = c.height = 180; const g = c.getContext('2d'); g.scale(2, 2); const r = rng('scrib' + snd.id), p = [];   // tight black crayon loops, as in 2D
  for (let t = 0; t < 10 * 6.3; t += .32) { const rr = 14 + r() * 10; p.push([45 + Math.cos(t) * rr + (t - 31.5) * .2, 39 + Math.sin(t) * rr * .85 + (t / 63) * 14]); }
  const gr = d.pal[1]; CR.line(g, p, 2.4, mix(gr, '#000000', .38).getStyle(), 'sc' + snd.id); CR.line(g, p.map(([a, b]) => [a + 2, b + 2]), 1.6, mix(gr, '#000000', .25).getStyle(), 'sd' + snd.id);
  const m = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, fog: true }), s = new THREE.Sprite(m); s.scale.set(.6, .6, 1); return s; }
// each day: a patch of soil, the basket, and the recordings you have not gathered growing around it
const stops = [], clickables = [], blooms = [];
days.forEach((d, i) => {
  const [, bg, ink, acc0] = d.pal, acc = acc0 || mix(ink, bg, .35).getStyle(), r = rng('place' + d.day);
  const x = (i % 2 ? 1 : -1) * (2.6 + r() * 2.2), z = -i * 11 - 4;
  // the basket: a solid body, colored in with crayon in the third color, the weave drawn over it in the main color
  const ks = SRC_KEYS[d.src], bk = ks[hash(d.key) % ks.length], BH = 1.0, mo = BMOUTH[bk], ar = (() => { const i = new Image(); i.src = ASSETS['basket' + bk]; return i.width && i.height ? i.width / i.height : 1; })(), BW = BH * ar, mx = x + (mo.cx - .5) * BW;
  const bf = sprite('bfill' + bk, mix(ink, '#000000', .7), BH); bf.position.set(x, -.07, z + .01);
  const b = sprite('basket' + bk, col(ink), BH); b.position.set(x, -.07, z + .02); scene.add(bf, b); b.userData.stop = i; clickables.push(b);
  // its shadow on the soil
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(1.5, .7), new THREE.MeshBasicMaterial({ map: T('shadow'), transparent: true, opacity: 1, depthWrite: false, fog: true }));
  sh.rotation.x = -Math.PI / 2; sh.position.set(x, .015, z + .02); sh.renderOrder = 0; scene.add(sh);
  const rimY = BH * (1 - mo.lip) + .05, tones = [col(ink), col(acc), mix(ink, '#ffffff', .4), mix(acc, '#ffffff', .4), mix(ink, acc, .5)];
  // ungathered sounds grow from the soil of the patch, around the basket
  d.sounds.forEach((snd, j) => {
    const n = d.sounds.length, ang = -2.6 + j * (5.2 / Math.max(1, n - 1)) * (n > 1 ? 1 : 0) + (r() - .5) * .4, rad = 1.0 + r() * 1.1;
    snd.x = x + Math.cos(ang) * rad * 1.3; snd.z = z + Math.sin(ang) * rad * .9 + .9; snd.stop = i; snd.side = j < n / 2 ? -1 : 1; grow(snd, d);
  });
  stops.push({ x, z, d });
});


// the patches fit together like puzzle pieces: one ground texture, each day's piece around its basket, seams of soil between
(function quilt(){
  const PX = 12, X0 = -15, X1 = 15, Z0 = 4, Z1 = -stops.length * 11 - 6, W = (X1 - X0) * PX, H = (Z0 - Z1) * PX;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), im = g.createImageData(W, H), D = im.data;
  const sites = stops.map(s => ({ x: (s.x - X0) * PX, y: (s.z - Z1) * PX, c: s.d.pal }));
  const C = sites.map(s0 => { const [, bg, ink] = s0.c, b = col(bg), e = mix(bg, ink, .5); return { b, e }; });
  const wob = (x, y) => 9 * Math.sin(x * .021 + y * .013) + 7 * Math.sin(x * .009 - y * .027 + 1.7) + 4 * Math.sin(x * .05 + y * .04 + 4.1);
  const noise = (x, y) => { let h = Math.imul(x * 374761393 + y * 668265263, 1274126177); h ^= h >>> 13; return ((h >>> 0) % 1000) / 1000; };
  const own = new Int16Array(W * H), gap = new Float32Array(W * H), maxR = 6.2 * PX;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let b1 = 1e9, b2 = 1e9, bi = -1; const w = wob(x, y);
    for (let i = 0; i < sites.length; i++) { const d = Math.hypot(x - sites[i].x, (y - sites[i].y) * .8) + w * (i % 2 ? 1 : -1) * .4 + w * .6; if (d < b1) { b2 = b1; b1 = d; bi = i; } else if (d < b2) b2 = d; }
    const k = y * W + x; own[k] = (b2 - b1 < 7 || b1 > maxR + w * 1.4) ? -1 : bi;
  }
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const k = y * W + x, i = own[k], p = k * 4; if (i < 0) { D[p + 3] = 0; continue; }
    let edge = false; for (let dy = -3; dy <= 3 && !edge; dy += 3) for (let dx = -3; dx <= 3; dx += 3) if (own[(y + dy) * W + x + dx] !== i) { edge = true; break; }
    const n = noise(x, y), stripe = Math.sin((x * .9 + y * .55) + n * 2.4) * .5 + .5;   // diagonal crayon strokes with paper tooth showing
    if (edge && ((x + y * 2) % 3 === 0 || n < .2)) { D[p + 3] = 0; continue; }   // gaps between the crayon strokes: the soil shows through, as in the 2D view
    const c = edge ? C[i].e : C[i].b;
    // crayon on the ground: fine diagonal zigzag strokes, slightly lighter, with paper tooth showing through. fine grain only, so nothing reads as a shadow
    const f = 1;
    D[p] = Math.min(255, c.r * 255 * f); D[p + 1] = Math.min(255, c.g * 255 * f); D[p + 2] = Math.min(255, c.b * 255 * f); D[p + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, Z0 - Z1), new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: .5, depthWrite: false, fog: true }));
  m.rotation.x = -Math.PI / 2; m.position.set((X0 + X1) / 2, .01, (Z0 + Z1) / 2); m.renderOrder = -1; scene.add(m);
  // the same fine speckle over every patch, at the ground's scale
  { const N = 256, cv2 = document.createElement('canvas'); cv2.width = cv2.height = N; const g2 = cv2.getContext('2d'), im2 = g2.createImageData(N, N);
    for (let i = 0; i < N * N; i++) { im2.data[i * 4] = im2.data[i * 4 + 1] = im2.data[i * 4 + 2] = 255; im2.data[i * 4 + 3] = TOOTH[i] ? 255 : 0; } g2.putImageData(im2, 0, 0);
    const st = new THREE.CanvasTexture(cv2); st.wrapS = st.wrapT = THREE.RepeatWrapping; st.repeat.set((X1 - X0) / 2.2, (Z0 - Z1) / 2.2); st.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const ov = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, Z0 - Z1), new THREE.MeshBasicMaterial({ color: '#1a0f08', map: st, transparent: true, opacity: .4, depthWrite: false, fog: true }));
    ov.rotation.x = -Math.PI / 2; ov.position.set((X0 + X1) / 2, .011, (Z0 + Z1) / 2); ov.renderOrder = -0.9; ov.material.onBeforeCompile = () => {}; scene.add(ov); }


})();
// flowers grow only in the baskets

// the bee
const bee = sprite('bee', col('#ffffff'), .3); bee.material.fog = false; bee.center.set(.5, .5); scene.add(bee); bee.position.set(0, 1.6, 0);
const beeShadow = new THREE.Mesh(new THREE.PlaneGeometry(.34, .17), new THREE.MeshBasicMaterial({ map: T('shadow'), transparent: true, depthWrite: false, fog: true }));
beeShadow.rotation.x = -Math.PI / 2; beeShadow.renderOrder = 0; scene.add(beeShadow);
const beeVel = new THREE.Vector3(), beePrev = new THREE.Vector3(), beeScale = bee.scale.clone(); let flap = 0;


// listening: click a flower or bud; the bee flies to it and plays the recording. a full listen opens a bud, as in the 2D view
const audio = new Audio(); let playing = null, idb = null;
const openDB = () => new Promise(res => { try { const r = indexedDB.open('carrierbag', 1); r.onupgradeneeded = () => r.result.createObjectStore('blobs'); r.onsuccess = () => { idb = r.result; res(); }; r.onerror = () => res(); } catch (e) { res(); } });
const fromFolder = id => new Promise(res => { if (!idb) return res(null); try { const q = idb.transaction('blobs', 'readonly').objectStore('blobs').get('folder'); q.onerror = () => res(null);
  q.onsuccess = async () => { try { const root = q.result; if (!root || !root.getDirectoryHandle || (await root.queryPermission({ mode: 'read' })) !== 'granted') return res(null);
    const parts = id.split('/'); if (parts[0] === root.name) parts.shift(); let d = root; for (const p of parts.slice(0, -1)) d = await d.getDirectoryHandle(p); res(await (await d.getFileHandle(parts[parts.length - 1])).getFile()); } catch (e) { res(null); } }; } catch (e) { res(null); } });
const blobOfCopy = id => new Promise(res => { if (!idb) return res(null); try { const q = idb.transaction('blobs', 'readonly').objectStore('blobs').get('a:' + id); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); } catch (e) { res(null); } });
async function listen(snd){
  if (playing && playing.snd === snd) { audio.pause(); playing = null; return; }
  if (!idb) await openDB(); const blob = (await fromFolder(snd.id)) || (await blobOfCopy(snd.id)); if (!blob) { label.textContent = 'this recording is not on this computer yet'; return; }
  const d = stops[snd.stop].d; playing = { snd, dead: ageOf(snd.id, d.day) >= 1 || st.revive[snd.id] === 1 };
  if (audio.src) URL.revokeObjectURL(audio.src); audio.src = URL.createObjectURL(blob); audio.play().catch(() => { playing = null; });
}
audio.onended = () => { if (!playing) return; const { snd, dead } = playing, id = snd.id; st = fresh();   // read again first: the 2D view may have changed things
  st.heard[id] = (st.heard[id] || 0) + 1; st.plays[id] = (st.plays[id] || 0) + 1; st.last[id] = Date.now();
  if (st.revive[id] === 1) delete st.revive[id]; else if (dead) st.revive[id] = 1;
  lset('heard', st.heard); lset('plays', st.plays); lset('last', st.last); lset('revive', st.revive);
  playing = null; grow(snd, stops[snd.stop].d); };
const pretty = s => { const v = soundOf(s.id); return v && v.date ? new Date(v.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : ''; };
// walking: by default you stroll with the bee from today backwards; drag to look, keys or scroll to walk yourself
let yaw = 0, pitch = -.06, auto = true, lastTouch = 0, stop = 0, stopT = 0;
camera.position.set(0, 1.45, 4.5);
const keys = {};
addEventListener('keydown', e => { keys[e.key.toLowerCase()] = true; touched(); });
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
function touched(){ auto = false; lastTouch = performance.now(); }
let drag = null;
renderer.domElement.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, yaw, pitch, moved: false }; });
let lit = null, litT = 0, torchOn = false;
// the torch, as in Carrier Baskets: the only light. it shows only on scribbled flowers, and resting it on one brings the bee to play it (23 Dec)
function torchDraw(g, w, h, L, filled){ const cx = w / 2 + 1, cy = h / 2 + 1, a = Math.PI / 4, T = p => p.map(([u, v]) => [cx + u * Math.cos(a) - v * Math.sin(a), cy + u * Math.sin(a) + v * Math.cos(a)]);
  const body = T([[-2, -4.5], [12, -4.5], [12, 4.5], [-2, 4.5]]), head = T([[-8, -8.5], [-2, -4.5], [-2, 4.5], [-8, 8.5]]);
  if (filled) { g.fillStyle = '#ffd700'; [body, head].forEach(p => { g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); }); }
  L([...body, body[0]], 2); L([...head, head[0]], 2); L(T([[-11, -9], [-13.5, -11.5]]), 1.6); L(T([[-12, 0], [-15, 0]]), 1.6); L(T([[-11, 9], [-13.5, 11.5]]), 1.6); }
const torchBtn = document.getElementById('torch');
function drawTorchBtn(){ const c = torchBtn.querySelector('canvas'); torchBtn.title = torchOn ? 'put the torch down' : 'pick up the torch'; torchBtn.setAttribute('aria-label', torchBtn.title); CR.icon(c, '#ffd700', (g, w, h, L) => { g.strokeStyle = '#ffd700'; torchDraw(g, w, h, L, torchOn); }, 77); }
torchBtn.onclick = e => { e.stopPropagation(); torchOn = !torchOn; drawTorchBtn(); if (!torchOn && lit) { lit.scrib.material.opacity = 1; glow.visible = false; if (playing && playing.snd === lit) { audio.pause(); playing = null; } lit = null; } renderer.domElement.style.cursor = ''; };
drawTorchBtn();
const glow = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 4, 64, 64, 62); gr.addColorStop(0, 'rgba(255,240,190,.55)'); gr.addColorStop(1, 'rgba(255,240,190,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.scale.set(.8, .8, 1); s.visible = false; scene.add(s); return s; })();
const torchCursor = (() => { const c = document.createElement('canvas'); c.width = c.height = 44; const g = c.getContext('2d'), cx = 23, cy = 23, a = Math.PI / 4, T2 = p => p.map(([u, v]) => [cx + u * Math.cos(a) - v * Math.sin(a), cy + u * Math.sin(a) + v * Math.cos(a)]);
  const L = (p, w) => CR.line(g, p, w, '#ffd700', 'tw' + p.length, 2, .7); const body = T2([[-2, -4.5], [12, -4.5], [12, 4.5], [-2, 4.5]]), head = T2([[-8, -8.5], [-2, -4.5], [-2, 4.5], [-8, 8.5]]);
  L([...body, body[0]], 2); L([...head, head[0]], 2); L(T2([[-11, -9], [-13.5, -11.5]]), 1.6); L(T2([[-12, 0], [-15, 0]]), 1.6); L(T2([[-11, 9], [-13.5, 11.5]]), 1.6); return 'url(' + c.toDataURL() + ') 6 6, auto'; })();
addEventListener('pointermove', e => { if (!drag || !e.buttons) { const ray = new THREE.Raycaster(), m = new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(m, camera);
    const h = torchOn ? ray.intersectObjects(flowerHits)[0] : null, snd = h && h.object.userData.snd && h.object.userData.snd.priv ? h.object.userData.snd : null;
    if (snd !== lit) { if (lit && lit.scrib) { lit.scrib.material.opacity = 1; lit.started = false; } if (lit && playing && playing.snd === lit) { audio.pause(); playing = null; } lit = snd; litT = performance.now(); if (lit) { lit.scrib.material.opacity = .3; glow.position.copy(lit.scrib.position); glow.position.z += .01; } glow.visible = !!lit; }
    renderer.domElement.style.cursor = torchOn ? torchCursor : ''; if (!drag) return; }
  if (!drag || !e.buttons) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (Math.abs(dx) + Math.abs(dy) > 4) { drag.moved = true; touched(); }
  yaw = drag.yaw - dx * .004; pitch = Math.max(-.6, Math.min(.5, drag.pitch - dy * .003)); });
addEventListener('pointerup', e => {
  if (drag && !drag.moved) {   // click a basket: walk to it
    const ray = new THREE.Raycaster(), m = new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    ray.setFromCamera(m, camera); const fh = ray.intersectObjects(flowerHits)[0], hit = ray.intersectObjects(clickables)[0];
    if (fh && (!hit || fh.distance <= hit.distance + .3)) { const snd = fh.object.userData.snd; if (snd.priv) { drag = null; return; } stop = snd.stop; auto = true; listen(snd); }
    else if (hit) { stop = hit.object.userData.stop; stopT = 0; auto = true; }
  }
  drag = null; });
renderer.domElement.addEventListener('wheel', e => { touched(); walk(-e.deltaY * .004, 0); }, { passive: true });
function walk(f, s){ camera.position.x += -Math.sin(yaw) * f + Math.cos(yaw) * s; camera.position.z += -Math.cos(yaw) * f - Math.sin(yaw) * s; }

const label = document.getElementById('label'); label.style.color = mix(P0[2], '#ffffff', .2).getStyle();
let t0 = performance.now();
function frame(now){
  const dt = Math.min(.05, (now - t0) / 1000); t0 = now;
  const sp = 4.2 * dt;
  if (keys['w'] || keys['arrowup']) walk(sp, 0); if (keys['s'] || keys['arrowdown']) walk(-sp, 0);
  if (keys['a'] || keys['arrowleft']) walk(0, -sp); if (keys['d'] || keys['arrowright']) walk(0, sp);
  if (!auto && now - lastTouch > 9000) auto = true;   // left alone, you start strolling with the bee again
  const S = stops[stop];
  // the bee: goes to the basket, hovers over its flowers
  // a looping figure-eight around the basket: passes in front of the flowers, then behind them, dipping and rising
  const ph = now / 1400, bt = playing ? new THREE.Vector3(playing.snd.x + Math.sin(now / 500) * .06, playing.snd.top + .18 + Math.sin(now / 180) * .03, playing.snd.z + .05)
    : new THREE.Vector3(S.x + Math.sin(ph) * .75, 1.05 + Math.sin(ph * 2) * .22 + Math.sin(now / 180) * .03, S.z + Math.sin(ph * 2) * .55);
  beePrev.copy(bee.position); bee.position.lerp(bt, 1 - Math.pow(.05, dt));
  beeVel.subVectors(bee.position, beePrev).divideScalar(Math.max(dt, 1e-3));
  flap += dt * 26; const up = Math.sin(flap) > 0; if (bee.userData.up !== up) { bee.material.map = T(up ? 'bee' : 'bee2'); bee.userData.up = up; }
  const sv = beeVel.clone().applyQuaternion(camera.quaternion.clone().invert());   // velocity as seen from where you stand
  const ar = bee.material.map.image ? bee.material.map.image.width / bee.material.map.image.height : 1.25;
  bee.scale.set((sv.x < -.05 ? -1 : 1) * .3 * ar, .3, 1);   // faces the way it flies
  bee.material.rotation += ((Math.max(-.5, Math.min(.5, sv.y * .35 - Math.abs(sv.x) * .02 * Math.sign(sv.x)))) - bee.material.rotation) * .1;   // tilts up and down, banks
  beeShadow.position.set(bee.position.x, .02, bee.position.z); const hgt = bee.position.y; beeShadow.scale.setScalar(.7 + hgt * .3); beeShadow.material.opacity = Math.max(.15, .8 - hgt * .35);
  if (auto) {
    const target = new THREE.Vector3(S.x * .7, 1.25, S.z + 3.3);
    camera.position.lerp(target, 1 - Math.pow(.25, dt));
    const want = Math.atan2(-(S.x - camera.position.x), -(S.z - .3 - camera.position.z));
    yaw += (((want - yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * (1 - Math.pow(.2, dt)); pitch += (-.1 - pitch) * (1 - Math.pow(.2, dt));
    if (camera.position.distanceTo(target) < .4 && !playing) { stopT += dt; if (stopT > 7) { stop = (stop + 1) % stops.length; stopT = 0; } }
  }
  if (false) blooms.forEach(q => { const here = q.stop === stop && auto ? Math.max(0, Math.min(1, (stopT - q.k * 1.4) / 2.2)) : 0; if (here > (q.done || 0)) q.done = here;   // the bee is here: its seeds grow
    const g = q.done || 0; q.seed.material.opacity = 1 - g; q.parts.forEach(o => { const f = o.userData.full; if (f) o.scale.set(f.x * Math.max(.001, g), f.y * Math.max(.001, g), 1); }); });
  if (lit && !lit.started && now - litT > 300) { lit.started = true; listen(lit); }
  camera.rotation.set(pitch, yaw, 0, 'YXZ');
  // label: the day you're nearest
  let near = stops[0], nd = 1e9; stops.forEach(s => { const q = Math.hypot(s.x - camera.position.x, s.z - camera.position.z); if (q < nd) { nd = q; near = s; } });
  label.textContent = empty ? 'no recordings yet: choose your sonic ecosystem folder in the 2D view' : (near.d.day === iso(today) ? 'today' : new Date(near.d.day + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })) + (playing && !playing.snd.priv ? ', recorded ' + pretty(playing.snd) : '');
  if (!frame.k || now - frame.k > 30000) { frame.k = now; const L = params.get('light') != null ? +params.get('light') : daylight();   // checked every half minute
    skyDome.material.opacity = L; window.__stars.material.opacity = 1 - L; const c = night.clone().lerp(dayLow, L); scene.background.copy(c); scene.fog.color.copy(c); label.style.color = (L > .5 ? mix(P0[2], '#000000', .35) : mix(P0[2], '#ffffff', .2)).getStyle(); }
  renderer.render(scene, camera); requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__walk = { daylight, camera, stops, listen, get playing(){ return playing; }, flowerHits, look(px, py, pz, tx, ty, tz){ auto = false; lastTouch = performance.now() + 1e9; camera.position.set(px, py, pz); yaw = Math.atan2(-(tx - px), -(tz - pz)); pitch = Math.atan2(ty - py, Math.hypot(tx - px, tz - pz)); }, get stop(){ return stop }, set stop(v){ stop = v; stopT = 0 } };
})();
