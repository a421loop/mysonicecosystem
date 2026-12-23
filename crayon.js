/* crayon drawing helpers: everything on the page is drawn as if with wax crayon on paper */
const CR = (() => {
  function hash(s){ let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed){ let s = hash(seed) || 1; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }
  const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const toHex = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => { const A = hex(a), B = hex(b); return toHex(A.map((v, i) => v + (B[i] - v) * t)); };
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };

  // the tooth of the paper: little gaps the wax skips over, streaky on a diagonal
  let tooth = null;
  function toothPattern(ctx){
    if (!tooth) {
      const N = 256; tooth = mk(N, N); const g = tooth.getContext('2d'), im = g.createImageData(N, N), r = rng('tooth');
      const v = new Float32Array(N * N); for (let i = 0; i < v.length; i++) v[i] = r();
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        let s = 0; for (let k = -2; k <= 2; k++) s += v[((y + k) & 255) * N + ((x + k * 2) & 255)];   // smear along a slant
        const p = (y * N + x) * 4, hole = s / 5 + v[y * N + x] * .45 < .5;
        im.data[p + 3] = hole ? 255 : 0;
      }
      g.putImageData(im, 0, 0);
    }
    return ctx.createPattern(tooth, 'repeat');
  }
  // knock wax out of whatever was just drawn on this canvas
  function wax(ctx, w, h, strength = 1){
    ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.globalAlpha = strength; ctx.fillStyle = toothPattern(ctx); ctx.fillRect(0, 0, w, h); ctx.restore();
  }
  // a wobbly line, gone over twice like a child does
  function line(ctx, pts, width, color, seed, times = 2, wob = 1.4){
    const r = rng(seed); ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let t = 0; t < times; t++) { ctx.beginPath(); pts.forEach(([x, y], i) => { const X = x + (r() - .5) * 2 * wob, Y = y + (r() - .5) * 2 * wob; i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); }); ctx.stroke(); }
    ctx.restore();
  }
  // colour a region in: zigzag strokes back and forth, clipped by a mask canvas the same size as ctx
  function colorIn(ctx, mask, color, seed, spacing = 7, width = 6, angle = -.6, under = null){
    const w = ctx.canvas.width, h = ctx.canvas.height, L = mk(w, h), g = L.getContext('2d'), r = rng(seed);
    if (under) { g.fillStyle = under; g.fillRect(0, 0, w, h); }
    g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.lineJoin = 'round';
    const D = Math.hypot(w, h), ca = Math.cos(angle), sa = Math.sin(angle);
    for (let k = -D; k < D; k += spacing) {
      g.beginPath();
      for (let u = -D, i = 0; u < D; u += 14, i++) {
        const off = k + (r() - .5) * spacing * .5 + (i % 2 ? 1 : -1) * spacing * .45;
        const x = w / 2 + u * ca - off * sa, y = h / 2 + u * sa + off * ca; i ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.stroke();
    }
    wax(g, w, h, .5);
    g.globalCompositeOperation = 'destination-in'; g.drawImage(mask, 0, 0, w, h);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(L, 0, 0); ctx.restore();
  }
  // a white crayon picture recoloured
  const tints = new Map();
  function tint(img, color){
    const k = img.src.length + ':' + img.src.slice(-40) + color; if (tints.has(k)) return tints.get(k);
    const c = mk(img.naturalWidth || img.width, img.naturalHeight || img.height), g = c.getContext('2d');
    g.drawImage(img, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
    tints.set(k, c); return c;
  }
  // a closed irregular blob, as points
  function blob(cx, cy, rx, ry, seed, n = 90, amt = 1){
    const r = rng(seed), ph = [r() * 6.3, r() * 6.3, r() * 6.3, r() * 6.3];
    return Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2;
      const k = 1 + amt * (.1 * Math.sin(2 * a + ph[0]) + .07 * Math.sin(3 * a + ph[1]) + .05 * Math.sin(5 * a + ph[2]) + .03 * Math.sin(9 * a + ph[3]));
      return [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]; });
  }
  function polyMask(w, h, pts){ const c = mk(w, h), g = c.getContext('2d'); g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fillStyle = '#fff'; g.fill(); return c; }
  // a crayon icon drawn into a small canvas
  function icon(canvas, color, draw, seed = 1){
    const dpr = Math.min(devicePixelRatio || 1, 2), w = canvas.clientWidth || 36, h = canvas.clientHeight || 36;
    canvas.width = w * dpr; canvas.height = h * dpr; const g = canvas.getContext('2d'); g.scale(dpr, dpr); g.clearRect(0, 0, w, h);
    draw(g, w, h, (pts, wd = 3) => line(g, pts, wd, color, seed++, 2, .8));
    g.setTransform(1, 0, 0, 1, 0, 0); wax(g, canvas.width, canvas.height, .5);
  }
  // soil: clumps of short crayon strokes, each clump its own direction, with crumbs; nothing lines up in rows
  function soil(ctx, mask, color, seed, density = 1){
    const w = ctx.canvas.width, h = ctx.canvas.height, L = mk(w, h), g = L.getContext('2d'), r = rng(seed);
    g.strokeStyle = color; g.fillStyle = color; g.lineCap = 'round';
    const clumps = Math.round(w * h / 2600 * density);
    for (let c = 0; c < clumps; c++) { const cx = r() * w, cy = r() * h, a = r() * Math.PI, n = 3 + (r() * 8 | 0), ln = 8 + r() * 22;
      for (let k = 0; k < n; k++) { const ox = cx + (r() - .5) * 26, oy = cy + (r() - .5) * 26, aa = a + (r() - .5) * .5; g.lineWidth = 2 + r() * 3.5;
        g.beginPath(); g.moveTo(ox - Math.cos(aa) * ln / 2, oy - Math.sin(aa) * ln / 2); g.lineTo(ox + Math.cos(aa) * ln / 2 + (r() - .5) * 3, oy + Math.sin(aa) * ln / 2 + (r() - .5) * 3); g.stroke(); } }
    for (let i = 0; i < clumps * 4; i++) { const x = r() * w, y = r() * h, s = .8 + r() * 2.2; g.beginPath(); g.arc(x, y, s, 0, Math.PI * 2); g.fill(); }
    wax(g, w, h, .55); if (mask) { g.globalCompositeOperation = 'destination-in'; g.drawImage(mask, 0, 0, w, h); } ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(L, 0, 0); ctx.restore();
  }
  // the pink-patch look, for every colour: flat colour with fine speckles of crayon tooth running on a slant
  function speckle(ctx, mask, color, speck, alpha = .65){
    const w = ctx.canvas.width, h = ctx.canvas.height, L = mk(w, h), g = L.getContext('2d'), S = mk(w, h), sg = S.getContext('2d');
    g.fillStyle = color; g.fillRect(0, 0, w, h);
    sg.fillStyle = toothPattern(sg); sg.fillRect(0, 0, w, h); sg.globalCompositeOperation = 'source-in'; sg.fillStyle = speck; sg.fillRect(0, 0, w, h);
    g.globalAlpha = alpha; g.drawImage(S, 0, 0); g.globalAlpha = 1;
    if (mask) { g.globalCompositeOperation = 'destination-in'; g.drawImage(mask, 0, 0, w, h); } ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(L, 0, 0); ctx.restore();
  }
  return { speckle, soil, hash, rng, mix, mk, wax, line, colorIn, tint, blob, polyMask, icon, toothPattern };
})();
