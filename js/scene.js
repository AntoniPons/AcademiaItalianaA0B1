// scene.js — Dioramas iluminados para los combates y para las explicaciones del profesor.
// Mismo arte pixel que el mundo, con profundidad: cielo y colinas lejanas desenfocadas, una fila de fondo
// desenfocada (profundidad de campo), el suelo nítido donde ocurre la acción, luces cálidas o frías que
// parpadean, rayos de sol, viñeta y partículas.
//
// Combate: el fondo es un lienzo; los luchadores siguen siendo elementos de la página (con sus animaciones),
// y encima van tres capas transparentes: oscuridad + brillo (mezcla «screen») + partículas. Así la luz
// también cae sobre los personajes.
// Profesor: todo en un lienzo (fondo, pizarra, profesor, estudiante, luces y partículas).
import { T, THEMES, obstacleSprite, drawGround, drawPath, drawDeco, drawWater, drawHut, sprite, heroFrame, npcFrame, ENEMY_ART, shadowSprite } from './pixel.js';
import { createLight } from './light.js';

const O = '#2e2019';
const canv = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const reduce = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const hash = (a, b, k = 0) => { let h = Math.imul(a * 374761393 + b * 668265263 + k * 1013904223, 1274126177); h ^= h >>> 13; return (Math.imul(h, 1103515245) >>> 0) / 4294967296; };

/* ---------- Paleta del decorado ---------- */
const SKY = { A0: ['#8fcbe9', '#f7e7b2'], A1: ['#8fcbee', '#fbe2b2'], A2: ['#22406f', '#a9cbe6'], B1: ['#14040a', '#7c2a1b'] };
const HILLS = { A0: ['#b9d9a2', '#8ec476'], A1: ['#f0d29c', '#e2b878'], A2: ['#7493bd', '#a6c2df'], B1: ['#2c1216', '#45191c'] };

/* ---------- Objetos que dan luz (arte original) ---------- */
const LAMP = (() => {
  const head = ['..oooo..', '.oLLLLo.', 'oLYYYYLo', 'oLYyyYLo', 'oLYYYYLo', '.oLLLLo.', '..oPPo..'];
  return { rows: [...head, ...Array(13).fill('..oPPo..'), '.oooooo.', 'oPPPPPPo', '.oooooo.'], pal: { o: O, L: '#3b3b46', Y: '#ffe9a6', y: '#ffc65a', P: '#4a4a55' }, light: [4, 3.5] };
})();
const TORCH = { rows: ['..f...', '..fF..', '.fFYf.', '.fYYFf', '.oFFo.', 'oKKKKo', '.oKKo.', ...Array(12).fill('..oTo.'), '.oooo.'], pal: { o: O, f: '#ff7a1a', F: '#ffb347', Y: '#fff1a8', K: '#3a2a22', T: '#7a4a2c' }, light: [3, 2.5] };
const BRAZIER = { rows: ['.....ff.....', '...f.fFf.f..', '..fFfFYFfF..', '..fFYYYYFf..', 'oKKKKKKKKKKo', '.oKkKKKKkKo.', '..oKKKKKKo..', '...oKKKKo...', '....oKKo....', '...oKKKKo...', '..oooooooo..'], pal: { o: '#120607', f: '#ff7a1a', F: '#ffb347', Y: '#fff1a8', K: '#3d2b31', k: '#ff8a2a' }, light: [6, 2] };
const propSprite = (name, p) => sprite('scene-' + name, p.rows, p.pal);

function drawCrystals(c, X, Y) { // racimo de cristales de hielo, 12×14, base en Y
  const sh = [[1, 7, '#8fd3f7', '#d8f2ff'], [4, 13, '#a6defa', '#f0fbff'], [8, 9, '#8fd3f7', '#d8f2ff']];
  for (const [x, h, col, hi] of sh) { c.fillStyle = '#3d6f99'; c.fillRect(X + x - 1, Y - h - 1, 5, h + 1); c.fillStyle = col; c.fillRect(X + x, Y - h, 3, h); c.fillStyle = hi; c.fillRect(X + x + 1, Y - h, 1, h - 1); c.fillStyle = '#ffffff'; c.fillRect(X + x + 1, Y - h - 1, 1, 1); }
}
function drawLavaPool(c, X, Y, w, h) { // charco de lava ovalado, w×h, esquina en X,Y
  for (let y = 0; y < h; y++) {
    const dy = (y + 0.5 - h / 2) / (h / 2), half = Math.round(w / 2 * Math.sqrt(Math.max(0, 1 - dy * dy)));
    if (half <= 0) continue;
    c.fillStyle = '#2e1719'; c.fillRect(X + w / 2 - half - 1, Y + y, half * 2 + 2, 1);
    c.fillStyle = y < 2 || y > h - 3 ? '#c2410c' : '#ff7a1a'; c.fillRect(X + w / 2 - half, Y + y, half * 2, 1);
  }
  for (let i = 0; i < 7; i++) { c.fillStyle = i % 2 ? '#ffc247' : '#ffe08a'; c.fillRect(X + 5 + Math.floor(hash(i, 5) * (w - 12)), Y + 3 + Math.floor(hash(i, 6) * (h - 6)), 3 + (i % 3), 1); }
}
const FONT = { c: ['.##', '#..', '#..', '#..', '.##'], i: ['#', '.', '#', '#', '#'], a: ['.#.', '#.#', '###', '#.#', '#.#'], o: ['.#.', '#.#', '#.#', '#.#', '.#.'], '!': ['#', '#', '#', '.', '#'] };
function drawBoard(c, X, Y) { // pizarra 30×22 (patas incluidas), esquina superior izquierda en X,Y
  const r = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(X + x, Y + y, w, h); };
  r(3, 16, 2, 6, O); r(25, 16, 2, 6, O); r(4, 16, 1, 6, '#8a5a3b'); r(26, 16, 1, 6, '#8a5a3b');
  r(0, 0, 30, 17, O); r(1, 1, 28, 15, '#9a6440'); r(2, 2, 26, 13, '#2f4f3c'); r(2, 2, 26, 1, '#3c6450');
  let x = 4; for (const ch of 'ciao!') { const g = FONT[ch]; g.forEach((row, yy) => [...row].forEach((p, xx) => p === '#' && r(x + xx, 4 + yy, 1, 1, '#eef3ea'))); x += g[0].length + 1; }
  r(4, 11, 13, 1, '#c9d6c6'); r(4, 13, 9, 1, '#9fb39c'); r(19, 11, 6, 1, '#c9d6c6');
  r(21, 4, 2, 4, '#3f9e57'); r(23, 4, 2, 4, '#f3ede0'); r(25, 4, 2, 4, '#d6453d'); // banderita de tiza
  r(1, 15, 28, 2, '#7a4a2c'); r(7, 15, 3, 1, '#f3ede0'); // repisa con tiza
}

/* ---------- Capas del decorado ---------- */
function sky(x, lv, W, yH) {
  const g = x.createLinearGradient(0, 0, 0, yH + 4); g.addColorStop(0, SKY[lv][0]); g.addColorStop(1, SKY[lv][1]);
  x.fillStyle = g; x.fillRect(0, 0, W, yH + 4);
  if (lv === 'A2') for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(255,255,255,${0.35 + 0.5 * hash(i, 3)})`; x.fillRect(hash(i, 1) * W, hash(i, 2) * yH * 0.6, 1.5, 1.5); } // estrellas
}
// Colinas lejanas: se dibujan a muy baja resolución y se amplían con suavizado (quedan desenfocadas).
function hills(x, lv, W, yH, blur) {
  const k = blur ? 6 : 2, w = Math.ceil(W / k) + 2, h = Math.ceil(yH / k) + 2, c = canv(w, h), g = c.getContext('2d');
  const layer = (col, base, amp, f, seed, peaks) => {
    g.fillStyle = col; g.beginPath(); g.moveTo(0, h);
    for (let i = 0; i <= w; i++) {
      const t = i / w * Math.PI * 2;
      let y = peaks ? amp * (1 - Math.abs(((i * f / w + seed) % 1) * 2 - 1)) * (0.65 + 0.35 * Math.sin(t * 3 + seed * 9)) : amp * (0.5 + 0.3 * Math.sin(t * f + seed) + 0.2 * Math.sin(t * f * 2.3 + seed * 3));
      g.lineTo(i, base - y);
    }
    g.lineTo(w, h); g.closePath(); g.fill();
  };
  const peaks = lv === 'A2' || lv === 'B1';
  layer(HILLS[lv][0], h * 0.9, h * (peaks ? 0.62 : 0.34), peaks ? 2.2 : 1.6, 0.13, peaks);
  layer(HILLS[lv][1], h * 1.0, h * (peaks ? 0.42 : 0.24), peaks ? 3.1 : 2.4, 0.57, peaks);
  if (lv === 'A2') { g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#e8f3fb'; g.fillRect(0, 0, w, h * 0.5); g.globalCompositeOperation = 'source-over'; } // nieve en las cumbres
  if (lv === 'B1') { const gl = g.createLinearGradient(0, h * 0.6, 0, h); gl.addColorStop(0, 'rgba(255,110,30,0)'); gl.addColorStop(1, 'rgba(255,110,30,.45)'); g.fillStyle = gl; g.fillRect(0, h * 0.6, w, h * 0.4); }
  x.save(); x.imageSmoothingEnabled = true; x.drawImage(c, 0, 0, w, h, 0, 0, w * k, h * k); x.restore();
}
// Pinta en un lienzo a resolución nativa (1 px = 1 píxel del sprite) y lo amplía; con blur, desenfocado.
function blit(x, src, X, Y, scale, blur) {
  x.save();
  if (blur) {
    const w = Math.max(1, Math.round(src.width * 0.55)), h = Math.max(1, Math.round(src.height * 0.55)), t = canv(w, h), tx = t.getContext('2d');
    tx.imageSmoothingEnabled = true; tx.drawImage(src, 0, 0, w, h);
    x.imageSmoothingEnabled = true; x.drawImage(t, 0, 0, w, h, X, Y, src.width * scale, src.height * scale);
  } else { x.imageSmoothingEnabled = false; x.drawImage(src, X, Y, src.width * scale, src.height * scale); }
  x.restore();
}
// Fila del fondo: obstáculos del mundo (y, si se pide, la caseta del profesor), con neblina de lejanía.
function backRow(x, th, lv, W, yH, scale, blur, seed, hutAt) {
  const w = Math.ceil(W / scale) + 16, h = 34, c = canv(w, h), g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  const ob = obstacleSprite(th.obstacle);
  const items = [];
  for (let px = -8, i = 0; px < w; i++) { items.push({ x: px, y: h - 16 - Math.floor(hash(i, seed) * 4), k: 'o' }); px += 13 + Math.floor(hash(seed, i) * 12); }
  if (hutAt != null) { const hx = Math.round(hutAt / scale) - 16; for (const it of items) if (it.x > hx - 14 && it.x < hx + 32) it.skip = true; items.push({ x: hx, y: h - 32, k: 'h' }); }
  items.sort((a, b) => a.y - b.y);
  for (const it of items) if (!it.skip) { if (it.k === 'h') drawHut(g, th, it.x, it.y); else g.drawImage(ob, it.x, it.y); }
  const Y = yH + 10 - h * scale;
  blit(x, c, -4 * scale, Y, scale, blur);
  const hz = x.createLinearGradient(0, Y, 0, yH + 10); hz.addColorStop(0, hex2rgba(SKY[lv][1], blur ? 0.42 : 0.2)); hz.addColorStop(1, hex2rgba(SKY[lv][1], blur ? 0.18 : 0.06)); // perspectiva aérea
  x.fillStyle = hz; x.fillRect(0, Y, W, yH + 10 - Y);
}
function hex2rgba(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; }
// Suelo nítido: tiles del mundo a escala U, con camino y decoración.
function ground(x, th, W, H, yH, U, isPath, isLava, avoid) {
  const cols = Math.ceil(W / (T * U)) + 1, rows = Math.ceil((H - yH) / (T * U)) + 1, c = canv(cols * T, rows * T), g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  for (let ty = 0; ty < rows; ty++) for (let tx = 0; tx < cols; tx++) {
    if (isLava(tx, ty)) drawWater(g, th, tx, ty, isLava);
    else if (isPath(tx, ty)) drawPath(g, th, tx, ty, isPath);
    else {
      drawGround(g, th, tx, ty);
      const kind = th.deco[Math.floor(hash(tx, ty, 32) * th.deco.length)];
      if (hash(tx, ty, 31) < 0.55 && !avoid(tx, ty) && SMALL_DECO.has(kind)) drawDeco(g, th, kind, tx, ty);
    }
  }
  x.save(); x.imageSmoothingEnabled = false; x.drawImage(c, 0, yH, cols * T * U, rows * T * U); x.restore();
  const sh = x.createLinearGradient(0, yH, 0, yH + 18); sh.addColorStop(0, 'rgba(0,0,0,.22)'); sh.addColorStop(1, 'rgba(0,0,0,0)'); // sombra de la fila del fondo
  x.fillStyle = sh; x.fillRect(0, yH, W, 18);
}
const SMALL_DECO = new Set(['flower', 'tuft', 'pebbles', 'drybush', 'snowpile', 'crystal', 'ember', 'crack']); // a esta escala, las rocas y arbustos parecen cajas
function softShadow(x, cx, cy, rx, a = 1) { // luz desde arriba a la izquierda: la sombra cae un poco a la derecha
  x.save(); x.globalAlpha = 0.85 * a; x.imageSmoothingEnabled = true; x.drawImage(shadowSprite(), cx - rx + rx * 0.18, cy - rx * 0.3, rx * 2, rx * 0.62); x.restore();
}
function drawProp(x, kind, X, baseY, s) { // devuelve la posición de su luz
  if (kind === 'crystals') { const c = canv(12, 15), g = c.getContext('2d'); drawCrystals(g, 0, 14); blit(x, c, X - 6 * s, baseY - 14 * s, s, false); return [X, baseY - 8 * s]; }
  const p = kind === 'lamp' ? LAMP : kind === 'torch' ? TORCH : BRAZIER, img = propSprite(kind, p), w = img.width;
  softShadow(x, X, baseY, w * s * 0.55, 0.8);
  blit(x, img, Math.round(X - w * s / 2), Math.round(baseY - img.height * s), s, false);
  return [X - w * s / 2 + p.light[0] * s, baseY - img.height * s + p.light[1] * s];
}
const PROP_LIGHT = {
  lamp: fx => ({ r: 100, c: fx.warm, a: 0.55, hole: 0.95, f: 1 }),
  torch: fx => ({ r: 86, c: fx.warm, a: 0.55, hole: 0.92, f: 2 }),
  brazier: fx => ({ r: 120, c: fx.lava || fx.warm, a: 0.62, hole: 0.97, f: 2 }),
  crystals: fx => ({ r: 62, c: fx.cold || '160,220,255', a: 0.5, hole: 0.7, f: 3 })
};
// Luz del cielo según el mundo (en píxeles CSS de la escena).
function skyLights(lv, fx, W, H) {
  if (lv === 'A0') return [{ x: W * 0.06, y: -H * 0.1, r: H * 1.2, c: fx.warm, a: 0.26, hole: 0.85 }];
  if (lv === 'A1') return [{ x: W * 0.5, y: -H * 0.25, r: Math.max(W * 0.6, H * 1.3), c: fx.warm, a: 0.18, hole: 0.92 }];
  if (lv === 'A2') return [{ x: W * 0.86, y: H * 0.05, r: H * 0.75, c: fx.cold, a: 0.2, hole: 0.45 }];
  return [{ x: W * 0.6, y: H * 0.42, r: W * 0.45, c: fx.lava, a: 0.22, hole: 0.35 }];
}

/* ---------- Registro y bucle de animación ---------- */
const live = new Set(), bgCache = new Map(), lightCache = new Map();
let raf = 0, last = 0, slow = false, perfN = 0, perfT = 0;
function cached(key, make) {
  if (bgCache.has(key)) return bgCache.get(key);
  if (bgCache.size > 12) bgCache.delete(bgCache.keys().next().value);
  const v = make(); bgCache.set(key, v); return v;
}
function lightFor(key, fx) { if (!lightCache.has(key)) { if (lightCache.size > 8) lightCache.delete(lightCache.keys().next().value); lightCache.set(key, createLight(fx)); } return lightCache.get(key); }
function purge() { for (const s of live) if (!s.el.isConnected) { s.ro?.disconnect(); live.delete(s); } }
function loop(t) {
  raf = 0; purge();
  let any = false;
  if (t - last >= 30) { // ~30 fotogramas por segundo bastan para luces y partículas
    last = t; const t0 = performance.now();
    for (const s of live) if (s.anim && !slow) { s.draw(t, false); any = true; }
    if (any) {
      perfN++; perfT += performance.now() - t0;
      if (perfN === 90) { if (perfT / perfN > 14) { slow = true; for (const s of live) s.draw(t, true); } perfN = 0; perfT = 0; }
    }
  } else any = [...live].some(s => s.anim);
  if (any && !slow) raf = requestAnimationFrame(loop);
}
const kick = () => { if (!raf && !slow && [...live].some(s => s.anim)) raf = requestAnimationFrame(loop); };
export const scenesSlow = () => slow;

/* ---------- Escena de combate ---------- */
function feetRow(art) { const rows = ENEMY_ART[art]?.rows; if (!rows) return 16; for (let i = rows.length - 1; i >= 0; i--) if (/[^.]/.test(rows[i])) return i + 1; return 16; }
function battleScene(cv, env) {
  const arena = cv.parentElement, lv = cv.dataset.lv in THEMES ? cv.dataset.lv : 'A0', th = THEMES[lv], FX = th.fx;
  const fxOn = env.fx !== false, still = reduce();
  const ov = fxOn ? ['dark', 'glow', 'fx'].map(k => { const c = document.createElement('canvas'); c.className = 'scene-ov ' + k; c.setAttribute('aria-hidden', 'true'); arena.appendChild(c); return c; }) : [];
  const [dark, glow, pfx] = ov;
  const light = lightFor('b:' + (cv.dataset.key || lv), FX), t0 = performance.now(), anim = cv.dataset.anim || '', won = cv.dataset.won === '1';
  let W = 0, H = 0, F = null, lights = [], U = 4;
  const fighters = () => {
    const pos = sel => { const c = arena.querySelector(sel); if (!c) return null; const f = c.offsetParent; const x = (f?.offsetLeft || 0) + c.offsetLeft, y = (f?.offsetTop || 0) + c.offsetTop; return { x, y, w: c.offsetWidth, h: c.offsetHeight }; };
    const me = pos('.fighter.me canvas.hero'), foe = pos('.fighter.foe canvas.enemy');
    if (!me || !foe) return null;
    const fr = feetRow(cv.dataset.art);
    return { me: { cx: me.x + me.w / 2, fy: me.y + me.h, my: me.y + me.h * 0.5, w: me.w }, foe: { cx: foe.x + foe.w / 2, fy: foe.y + foe.h * fr / 16, my: foe.y + foe.h * 0.55, w: foe.w } };
  };
  function build() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    W = cv.clientWidth; H = cv.clientHeight; if (!W || !H) return false;
    F = fighters(); if (!F) return false;
    U = W < 520 ? 3 : 4;
    const yH = Math.round(H * 0.4), tile = T * U;
    // Luces: una junto al estudiante (zona visible entre los dos marcadores) y otra al fondo, tras el enemigo.
    const near = H - 6, far = yH + 26;
    const props = lv === 'A0' ? [['lamp', W * 0.3, near]] : lv === 'A1' ? [['torch', W * 0.3, near], ['torch', W * 0.95, far]] : lv === 'A2' ? [['lamp', W * 0.3, near], ['crystals', W * 0.6, yH + 14], ['crystals', W * 0.97, yH + 14]] : [['brazier', W * 0.3, near], ['brazier', W * 0.96, far]];
    const key = ['b', lv, W, H, dpr, fxOn, Math.round(F.me.cx), Math.round(F.foe.cx), Math.round(F.foe.fy), won].join('|');
    const out = cached(key, () => {
      const c = canv(W * dpr, H * dpr), x = c.getContext('2d'); x.scale(dpr, dpr);
      sky(x, lv, W, yH); hills(x, lv, W, yH, fxOn);
      backRow(x, th, lv, W, yH, W < 520 ? 2 : 3, fxOn, lv.charCodeAt(0) * 7 + lv.charCodeAt(1));
      const tx0 = p => Math.floor(p.cx / tile), ty0 = p => Math.floor((p.fy - yH) / tile);
      const a = { x: F.me.cx, y: F.me.fy }, b = { x: F.foe.cx, y: F.foe.fy };
      const isPath = (tx, ty) => { // sendero entre los dos luchadores
        const px = (tx + 0.5) * tile, py = yH + (ty + 0.5) * tile, dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy || 1;
        const t = Math.max(-0.25, Math.min(1.2, ((px - a.x) * dx + (py - a.y) * dy) / L2)), qx = a.x + t * dx - px, qy = a.y + t * dy - py;
        return qx * qx + qy * qy < (tile * 0.62) ** 2;
      };
      const avoid = (tx, ty) => (tx === tx0(F.me) && ty === ty0(F.me)) || (tx === tx0(F.foe) && ty === ty0(F.foe));
      ground(x, th, W, H, yH, U, isPath, () => false, avoid);
      const L = [];
      if (lv === 'B1') { // charco de lava entre los dos luchadores
        const pw = 44, ph = 12, c2 = canv(pw, ph); drawLavaPool(c2.getContext('2d'), 0, 0, pw, ph);
        const cx = W * 0.5, cy = yH + (H - yH) * 0.62; blit(x, c2, cx - pw * U / 2 + U * 6, cy - ph * U / 2, U, false);
        L.push({ x: cx + U * 6, y: cy, r: 110, c: FX.lava, a: 0.55, hole: 0.95, f: 2 });
      }
      for (const [k, px, by] of props) { const s2 = k === 'crystals' ? U : 3, [lx, ly] = drawProp(x, k, px, by, s2); L.push({ x: lx, y: ly, ...PROP_LIGHT[k](FX) }); }
      softShadow(x, F.me.cx, F.me.fy - 2, F.me.w * 0.42);
      if (!won) softShadow(x, F.foe.cx, F.foe.fy - 2, F.foe.w * 0.45);
      return { bg: c, lights: L, sky: skyLights(lv, FX, W, H) };
    });
    cv.width = W * dpr; cv.height = H * dpr;
    const x = cv.getContext('2d'); x.drawImage(out.bg, 0, 0);
    arena.classList.add('scened');
    lights = [...out.sky, ...out.lights,
      { x: F.me.cx, y: F.me.my, r: F.me.w * 0.85, c: '255,250,235', a: 0.06, hole: 0.62 },
      ...(won ? [] : [{ x: F.foe.cx, y: F.foe.my, r: F.foe.w * 0.85, c: '255,250,235', a: 0.06, hole: 0.58 }])];
    if (fxOn) {
      dark.width = glow.width = Math.ceil(W / 4); dark.height = glow.height = Math.ceil(H / 4);
      const pd = Math.min(1.5, dpr); pfx.width = W * pd; pfx.height = H * pd; pfx._d = pd;
    }
    return true;
  }
  const sc = {
    el: cv, anim: fxOn && !still,
    resize() { const w = cv.clientWidth, h = cv.clientHeight; if (w === W && h === H && F) return; if (build()) sc.draw(performance.now(), !sc.anim); },
    draw(t, frozen) {
      if (!fxOn || !F) return;
      const k = Math.max(0, 1 - (t - t0) / 520), L = lights.slice();
      if (k > 0 && anim === 'foe') L.push({ x: F.foe.cx, y: F.foe.my, r: F.foe.w * 1.3, c: '255,244,214', a: 0.95 * k, hole: 0.9 * k });
      if (k > 0 && anim === 'me') L.push({ x: F.me.cx, y: F.me.my, r: F.me.w * 1.3, c: '255,90,70', a: 0.75 * k, hole: 0.7 * k });
      if (won) L.push({ x: F.foe.cx, y: F.foe.my, r: F.foe.w * 1.2, c: '255,214,110', a: 0.45, hole: 0.8, pulse: 1 });
      light.pass(dark.getContext('2d'), { x: 0, y: 0, s: dark.width / W, W: dark.width, H: dark.height }, L, t, frozen || still, { ls: 1, glowCtx: glow.getContext('2d'), vig: 0.42 });
      const p = pfx.getContext('2d'); p.clearRect(0, 0, pfx.width, pfx.height);
      light.particles(p, { x: 0, y: 0, s: U * pfx._d, W: pfx.width, H: pfx.height }, { x0: 0, y0: 0, x1: W / U, y1: H / U }, t, frozen || still, { n: lv === 'A2' ? 46 : 28 });
    }
  };
  return sc;
}

/* ---------- Escena del profesor ---------- */
function teachScene(cv, env) {
  const lv = cv.dataset.lv in THEMES ? cv.dataset.lv : 'A0', th = THEMES[lv], FX = th.fx, n = env.npc?.(cv.dataset.npc);
  const fxOn = env.fx !== false, still = reduce(), light = fxOn ? lightFor('t:' + lv, FX) : null, box = cv.closest('.teacher');
  let W = 0, H = 0, P = null, base = null, dpr = 1;
  function build() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = cv.clientWidth; H = cv.clientHeight; if (!W || !H) return false;
    const K = H >= 140 ? 4 : 3, U = K, yH = Math.round(H * 0.36), tile = T * U, feet = Math.round(H * 0.88);
    const bw = 30 * K, gap = 10 + 5 * K;
    let bx = 0, tx = bx + bw + gap + 8 * K, hx = tx + Math.max(16 * K + 26, Math.min(170, (W - tx) * 0.42)), lx = hx + 13 * K + 22;
    const span = (lx + 6 * K) - bx, off = Math.max(10, (W - span) / 2);
    bx += off; tx += off; hx += off; lx += off;
    const prop = lv === 'A0' || lv === 'A2' ? 'lamp' : lv === 'A1' ? 'torch' : 'brazier';
    P = { K, U, yH, tile, feet, bx, tx, hx, lx: lx < W - 4 * K ? lx : null, prop };
    const key = ['t', lv, W, H, dpr, fxOn].join('|');
    base = cached(key, () => {
      const c = canv(W * dpr, H * dpr), x = c.getContext('2d'); x.scale(dpr, dpr);
      sky(x, lv, W, yH); hills(x, lv, W, yH, fxOn);
      backRow(x, th, lv, W, yH, K >= 4 ? 3 : 2, fxOn, 91 + lv.charCodeAt(1), Math.min(W - 60, hx + 70));
      const frow = Math.floor((feet - 6 - yH) / tile);
      ground(x, th, W, H, yH, U, (a, b) => b === frow, () => false, (a, b) => b === frow);
      const L = [];
      const bY = feet - 22 * K; blit(x, (() => { const c2 = canv(30, 22); drawBoard(c2.getContext('2d'), 0, 0); return c2; })(), bx, bY, K, false);
      softShadow(x, bx + bw / 2, feet - 1, bw * 0.55, 0.7);
      L.push({ x: bx + bw / 2, y: bY + 8 * K, r: bw * 0.8, c: '255,250,230', a: 0.08, hole: 0.75 });
      if (P.lx) { const [qx, qy] = drawProp(x, prop, P.lx, feet - 2, K >= 4 ? 3 : 2.4); L.push({ x: qx, y: qy, ...PROP_LIGHT[prop](FX), r: PROP_LIGHT[prop](FX).r * (K / 4) }); }
      if (lv === 'A2') { const [qx, qy] = drawProp(x, 'crystals', Math.max(8, bx - 4 * K), feet - 4, K * 0.8); L.push({ x: qx, y: qy, ...PROP_LIGHT.crystals(FX) }); }
      return { bg: c, lights: [...skyLights(lv, FX, W, H), ...L] };
    });
    cv.width = W * dpr; cv.height = H * dpr;
    if (box) box.style.setProperty('--tx', Math.round(tx) + 'px');
    return true;
  }
  const sc = {
    el: cv, anim: fxOn && !still,
    resize() { const w = cv.clientWidth, h = cv.clientHeight; if (w === W && h === H && P) return; if (build()) sc.draw(performance.now(), !sc.anim); },
    draw(t, frozen) {
      if (!P) return;
      const x = cv.getContext('2d'), { K, feet, tx, hx } = P, f = frozen || still;
      x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(base.bg, 0, 0); x.setTransform(dpr, 0, 0, dpr, 0, 0);
      const bob = ph => (f ? 0 : Math.floor(t / 620 + ph) % 2) * (K / 2);
      const tImg = n ? npcFrame(n.look, n.id, 'down', 0) : null, hImg = heroFrame('left', 0, env.heroPal);
      softShadow(x, tx, feet - 1, 7 * K); softShadow(x, hx, feet - 1, 7 * K);
      x.imageSmoothingEnabled = false;
      if (tImg) x.drawImage(tImg, Math.round(tx - 8 * K), Math.round(feet - 16 * K - bob(0)), 16 * K, 16 * K);
      x.drawImage(hImg, Math.round(hx - 8 * K), Math.round(feet - 16 * K - bob(0.5)), 16 * K, 16 * K);
      x.setTransform(1, 0, 0, 1, 0, 0);
      if (!fxOn) return;
      const L = [...base.lights, { x: tx, y: feet - 8 * K, r: 20 * K, c: '255,248,230', a: 0.08, hole: 0.8 }, { x: hx, y: feet - 8 * K, r: 16 * K, c: '255,248,230', a: 0.05, hole: 0.7 }];
      const a = FX.amb; // el profesor tiene que verse bien: algo menos de oscuridad que en el mundo
      light.pass(x, { x: 0, y: 0, s: dpr, W: cv.width, H: cv.height }, L, t, f, { vig: 0.38, amb: [a[0], a[1], a[2], a[3] * 0.8] });
      light.particles(x, { x: 0, y: 0, s: K * dpr, W: cv.width, H: cv.height }, { x0: 0, y0: 0, x1: W / K, y1: H / K }, t, f, { n: lv === 'A2' ? 34 : 14, size: 0.6 });
    }
  };
  return sc;
}

/* ---------- Montaje ---------- */
// env: { fx: luces activadas, heroPal: colores del equipo, npc(id) → PNJ }
export function mountScenes(root, env) {
  purge();
  root.querySelectorAll('canvas.scene:not([data-on])').forEach(cv => {
    cv.dataset.on = '1';
    let sc = null;
    try { sc = cv.dataset.scene === 'battle' ? battleScene(cv, env) : teachScene(cv, env); } catch (e) { console.warn('escena', e); }
    if (!sc) return;
    if (slow) sc.anim = false;
    live.add(sc);
    try { sc.resize(); } catch (e) { console.warn('escena', e); }
    if (typeof ResizeObserver === 'function') { sc.ro = new ResizeObserver(() => { try { sc.resize(); } catch (e) { console.warn('escena', e); } }); sc.ro.observe(cv); }
  });
  kick();
}
