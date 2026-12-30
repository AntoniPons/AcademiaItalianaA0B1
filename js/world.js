// world.js — Mapa de cada mundo: casetas (módulos), palestra, examen, piedra de contraseñas y el personaje.
import { T, THEMES, heroFrame, npcFrame, isSideAnimal, shadowSprite, drawGround, drawPath, drawWater, drawDeco, drawObstacle, drawHut, drawGym, drawExam, drawStone, drawSign, rng } from './pixel.js';

const STEP_MS = 150, NPC_STEP_MS = 280, NPC_RANGE = 3;
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right' };
const ACTION_KEYS = new Set(['Enter', 'Space', 'KeyZ', 'KeyE']);
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Disposición del mapa ---------- */
// mods: [{id, type}] en orden de la ruta. Devuelve rejilla, edificios, puntos de interacción y posición inicial.
export function buildLayout(level, mods) {
  const items = [{ kind: 'gym', w: 3, h: 3 }].concat(mods.map(m => (m.type === 'exam' ? { kind: 'exam', w: 3, h: 3, id: m.id } : { kind: 'hut', w: 2, h: 2, id: m.id })));
  const W = 30, maxLen = W - 6, rows = [];
  let row = [], used = 0;
  for (const it of items) {
    const need = it.w + (row.length ? 2 : 0);
    if (row.length && used + need > maxLen) { rows.push(row); row = []; used = 0; }
    used += it.w + (row.length ? 2 : 0); row.push(it);
  }
  rows.push(row);
  const H = Math.max(6 * rows.length + 3, 30), N = W * H, id = (x, y) => y * W + x;
  const L = { level, W, H, path: new Uint8Array(N), solid: new Uint8Array(N), water: new Uint8Array(N), border: new Uint8Array(N), deco: [], obst: [], buildings: [], fronts: new Map(), btile: new Map() };
  const rowY = k => H - 3 - 6 * k;
  for (let k = 0; k < rows.length; k++) {
    const y = rowY(k);
    for (let x = 2; x <= W - 3; x++) L.path[id(x, y)] = 1;
    if (k < rows.length - 1) { const cx = k % 2 === 0 ? W - 3 : 2; for (let yy = rowY(k + 1); yy <= y; yy++) L.path[id(cx, yy)] = 1; }
  }
  rows.forEach((rw, k) => {
    const y = rowY(k), ltr = k % 2 === 0;
    let cur = ltr ? 3 : W - 4;
    for (const it of rw) {
      const x = ltr ? cur : cur - it.w + 1;
      cur = ltr ? cur + it.w + 2 : cur - it.w - 2;
      const b = { ...it, x, y: y - it.h, fx: x + Math.floor(it.w / 2), fy: y };
      L.buildings.push(b);
      for (let yy = b.y; yy < y; yy++) for (let xx = x; xx < x + it.w; xx++) { L.solid[id(xx, yy)] = 1; L.btile.set(id(xx, yy), b); }
      L.fronts.set(id(b.fx, b.fy), { b, face: 'up' });
    }
  });
  const y0 = rowY(0);
  L.start = { x: 2, y: y0 };
  L.stone = { kind: 'stone', x: 2, y: y0 + 1, fx: 2, fy: y0 };
  L.sign = { kind: 'sign', x: 3, y: y0 + 1, fx: 3, fy: y0 };
  for (const s of [L.stone, L.sign]) { L.solid[id(s.x, s.y)] = 1; L.fronts.set(id(s.fx, s.fy), { b: s, face: 'down' }); L.btile.set(id(s.x, s.y), s); }
  for (let x = 0; x < W; x++) { L.border[id(x, 0)] = L.border[id(x, H - 1)] = 1; }
  for (let y = 0; y < H; y++) { L.border[id(0, y)] = L.border[id(W - 1, y)] = 1; }
  for (let i = 0; i < N; i++) if (L.border[i]) L.solid[i] = 1;
  const rnd = rng(level.charCodeAt(0) * 131 + level.charCodeAt(1) * 7 + 99);
  const busy = (x, y) => x <= 0 || y <= 0 || x >= W - 1 || y >= H - 1 || L.path[id(x, y)] || L.solid[id(x, y)] || L.fronts.has(id(x, y));
  const near = (x, y) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (busy(x + dx, y + dy) && !L.border[id(x + dx, y + dy)]) return true; return false; };
  let ponds = 0;
  for (let t = 0; t < 60 && ponds < 3; t++) {
    const pw = 3 + Math.floor(rnd() * 2), ph = 2, px = 2 + Math.floor(rnd() * (W - pw - 4)), py = 2 + Math.floor(rnd() * (H - ph - 4));
    let ok = true;
    for (let y = py; y < py + ph && ok; y++) for (let x = px; x < px + pw && ok; x++) if (busy(x, y) || near(x, y) || L.water[id(x, y)]) ok = false;
    if (!ok) continue;
    for (let y = py; y < py + ph; y++) for (let x = px; x < px + pw; x++) { L.water[id(x, y)] = 1; L.solid[id(x, y)] = 1; }
    ponds++;
  }
  const th = THEMES[level];
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    if (busy(x, y) || L.water[id(x, y)]) continue;
    const r = rnd();
    if (r < 0.07 && !near(x, y)) { L.obst.push({ x, y }); L.solid[id(x, y)] = 1; }
    else if (r < 0.24) L.deco.push({ x, y, kind: th.deco[Math.floor(rnd() * th.deco.length)] });
  }
  return L;
}

/* ---------- Vecinos ---------- */
// Casa de cada vecino: hierba cerca del camino, nunca en el camino ni delante de una puerta,
// así nunca cortan el paso a una caseta. Determinista por mundo.
const npcTile = (L, x, y) => x > 0 && y > 0 && x < L.W - 1 && y < L.H - 1 && !L.solid[y * L.W + x] && !L.path[y * L.W + x] && !L.fronts.has(y * L.W + x);
export function placeNPCs(L, defs, avoid) {
  const near = (x, y) => { for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < L.W && ny < L.H && L.path[ny * L.W + nx]) return true; } return false; };
  const cand = [];
  for (let y = 1; y < L.H - 1; y++) for (let x = 1; x < L.W - 1; x++) if (npcTile(L, x, y) && near(x, y) && Math.abs(x - L.start.x) + Math.abs(y - L.start.y) >= 3 && !(avoid && avoid.x === x && avoid.y === y)) cand.push({ x, y });
  const rnd = rng(L.level.charCodeAt(1) * 977 + L.level.charCodeAt(0) * 31 + 13);
  for (let i = cand.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [cand[i], cand[j]] = [cand[j], cand[i]]; }
  const out = [];
  for (const def of defs) {
    const far = d => cand.find(c => out.every(o => Math.abs(o.hx - c.x) + Math.abs(o.hy - c.y) >= d));
    const c = far(6) || far(4) || far(2) || cand[out.length];
    if (!c) break;
    out.push({ def, hx: c.x, hy: c.y });
  }
  return out;
}

/* ---------- Capa estática ---------- */
function renderLayer(L) {
  const th = THEMES[L.level], c = document.createElement('canvas');
  c.width = L.W * T; c.height = L.H * T;
  const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
  const at = (arr, tx, ty) => tx >= 0 && ty >= 0 && tx < L.W && ty < L.H && arr[ty * L.W + tx];
  const isPath = (tx, ty) => at(L.path, tx, ty), isWater = (tx, ty) => at(L.water, tx, ty);
  for (let ty = 0; ty < L.H; ty++) for (let tx = 0; tx < L.W; tx++) {
    if (isWater(tx, ty)) drawWater(x, th, tx, ty, isWater);
    else if (isPath(tx, ty)) drawPath(x, th, tx, ty, isPath);
    else drawGround(x, th, tx, ty);
  }
  for (const d of L.deco) drawDeco(x, th, d.kind, d.x, d.y);
  // Los objetos van en una capa aparte para meter las sombras suaves entre el suelo y ellos.
  const o = document.createElement('canvas'); o.width = c.width; o.height = c.height;
  const base = x; { const xo = o.getContext('2d'); xo.imageSmoothingEnabled = false; var oc = xo; }
  const things = [];
  for (let ty = 0; ty < L.H; ty++) for (let tx = 0; tx < L.W; tx++) if (L.border[ty * L.W + tx]) things.push({ y: ty, draw: () => drawObstacle(oc, th, tx, ty) });
  for (const ob of L.obst) things.push({ y: ob.y, draw: () => drawObstacle(oc, th, ob.x, ob.y) });
  for (const b of L.buildings) things.push({ y: b.y + b.h, draw: () => (b.kind === 'gym' ? drawGym : b.kind === 'exam' ? drawExam : drawHut)(oc, th, b.x * T, b.y * T) });
  things.push({ y: L.stone.y, draw: () => drawStone(oc, L.stone.x * T, L.stone.y * T - 8) });
  things.push({ y: L.sign.y, draw: () => drawSign(oc, L.sign.x * T, L.sign.y * T) });
  things.sort((a, b) => a.y - b.y).forEach(t => t.draw());
  void base;
  return { base: c, objs: o };
}

/* ---------- Luces del mundo (fuentes fijas) ---------- */
function buildLights(L, fx) {
  const out = [], at = (arr, x, y) => arr[y * L.W + x];
  for (const b of L.buildings) out.push({ x: b.fx * T + 8, y: (b.y + b.h) * T - 7, r: b.kind === 'hut' ? 34 : 50, c: fx.warm, a: 0.5, hole: 0.95, f: 1 });
  for (let y = 0; y < L.H; y++) for (let x = 0; x < L.W; x++) if (at(L.water, x, y)) {
    if (fx.lava) out.push({ x: x * T + 8, y: y * T + 8, r: 34, c: fx.lava, a: 0.5, hole: 0.95, f: 2 });
    else if (fx.cold) out.push({ x: x * T + 8, y: y * T + 8, r: 16, c: fx.cold, a: 0.12, hole: 0.4 });
  }
  for (const d of L.deco) {
    if (d.kind === 'crystal' && fx.cold) out.push({ x: d.x * T + 8, y: d.y * T + 8, r: 14, c: fx.cold, a: 0.45, hole: 0.7, f: 3 });
    if ((d.kind === 'ember' || d.kind === 'crack') && fx.lava) out.push({ x: d.x * T + 8, y: d.y * T + 9, r: d.kind === 'crack' ? 18 : 12, c: fx.lava, a: 0.45, hole: 0.75, f: 3 });
  }
  out.push({ x: L.stone.x * T + 8, y: L.stone.y * T - 2, r: 22, c: '190,170,255', a: 0.42, hole: 0.75, pulse: 1 });
  return out;
}

/* ---------- Montaje ---------- */
// model: {level, mods: [{id, type, num, title, status}], quest}; cb: {enter(target), moved(pos), describe(target)}
export function mountWorld(root, model, cb, startPos) {
  let M = model;
  const L = buildLayout(model.level, model.mods), th = THEMES[model.level], FX = th.fx;
  const layer = renderLayer(L), lights = buildLights(L, FX);
  let fxOn = model.fx !== false;
  // capas de luz a baja resolución (las luces son suaves: así cuestan poco en el móvil)
  const lc = document.createElement('canvas'), lx = lc.getContext('2d'), gc = document.createElement('canvas'), gx = gc.getContext('2d'), LS = 0.25;
  const parts = [];
  const cv = root.querySelector('canvas'), ctx = cv.getContext('2d');
  const dlg = root.querySelector('.wdialog');
  const id = (x, y) => y * L.W + x;
  const walk = (x, y) => x >= 0 && y >= 0 && x < L.W && y < L.H && !L.solid[id(x, y)];
  const free = (x, y) => walk(x, y) && !npcAt(x, y);
  const start = startPos && walk(startPos.x, startPos.y) ? startPos : model.questId ? frontOf(model.questId) || L.start : L.start;
  const P = { x: start.x, y: start.y, dir: start.dir || 'down', moving: false, fromX: start.x, fromY: start.y, t: 0, steps: 0 };
  let held = [], queue = [], pending = null, raf = 0, last = performance.now(), S = 2, alive = true, dlgKey = '', goal = null, blockT = 0, talking = null;
  const npcs = placeNPCs(L, model.npcs || [], start).map(n => ({ ...n, x: n.hx, y: n.hy, fromX: n.hx, fromY: n.hy, t: 1, moving: false, dir: 'down', hdir: 'left', steps: 0, li: 0, nextAt: performance.now() + 600 + Math.random() * 1500, pauseUntil: 0 }));
  const npcAt = (x, y, self) => npcs.find(n => n !== self && ((n.x === x && n.y === y) || (n.moving && n.fromX === x && n.fromY === y)));
  const heroOn = (x, y) => (P.x === x && P.y === y) || (P.moving && P.fromX === x && P.fromY === y) || (queue[0] && queue[0].x === x && queue[0].y === y);
  function frontOf(modId) { const b = L.buildings.find(bb => bb.id === modId); return b ? { x: b.fx, y: b.fy, dir: 'up' } : null; }
  const modOf = b => (b.id ? M.mods.find(m => m.id === b.id) : null);

  function resize() {
    const r = root.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1); // con 2× el pixel art ya es nítido y se ahorra mucho trabajo
    cv.width = Math.max(1, Math.round(r.width * dpr)); cv.height = Math.max(1, Math.round(r.height * dpr));
    cv.style.width = r.width + 'px'; cv.style.height = r.height + 'px';
    S = Math.max(2, Math.min(4, Math.round(r.width / (T * 13)))) * dpr;
  }
  const ro = new ResizeObserver(resize); ro.observe(root); resize();

  function bfs(tx, ty) {
    const sx = P.x, sy = P.y;
    if (!free(tx, ty)) return null;
    const prev = new Int32Array(L.W * L.H).fill(-1), q = [id(sx, sy)]; prev[id(sx, sy)] = id(sx, sy);
    while (q.length) {
      const cur = q.shift(), cx = cur % L.W, cy = (cur / L.W) | 0;
      if (cx === tx && cy === ty) break;
      for (const [dx, dy] of Object.values(DIRS)) { const nx = cx + dx, ny = cy + dy; if (free(nx, ny) && prev[id(nx, ny)] < 0) { prev[id(nx, ny)] = cur; q.push(id(nx, ny)); } }
    }
    if (prev[id(tx, ty)] < 0) return null;
    const out = []; let c = id(tx, ty);
    while (c !== id(sx, sy)) { out.unshift({ x: c % L.W, y: (c / L.W) | 0 }); c = prev[c]; }
    return out;
  }
  function goTo(tx, ty, then) { const p = bfs(tx, ty); if (!p) return false; queue = p; pending = then || null; goal = { x: tx, y: ty }; blockT = 0; if (!p.length && then) arrive(); return true; }
  function walkToTarget(b) { const f = L.fronts.get(id(b.fx, b.fy)); goTo(b.fx, b.fy, { b, face: f?.face || 'up' }); }

  function tryStep(dir) {
    P.dir = dir;
    const [dx, dy] = DIRS[dir], nx = P.x + dx, ny = P.y + dy;
    if (walk(nx, ny) && npcAt(nx, ny)) return 'npc';
    if (!walk(nx, ny)) { queue = []; return false; }
    P.fromX = P.x; P.fromY = P.y; P.x = nx; P.y = ny; P.t = 0; P.moving = true; P.steps++;
    return true;
  }
  function arrive() {
    cb.moved?.({ x: P.x, y: P.y, dir: P.dir });
    if (!queue.length && pending) { const p = pending; pending = null; if (p.npc) { faceTo(p.npc); talk(p.npc); return; } P.dir = p.face; updateDialog(); interact(); return; }
    updateDialog();
  }
  function here() { const f = L.fronts.get(id(P.x, P.y)); return f || null; }
  const faceTo = n => { P.dir = n.x > P.x ? 'right' : n.x < P.x ? 'left' : n.y > P.y ? 'down' : 'up'; };
  function facingNPC() { const [dx, dy] = DIRS[P.dir]; return npcs.find(n => n.x === P.x + dx && n.y === P.y + dy) || null; }
  function talk(n) {
    const lines = n.def.lines || []; if (!lines.length) return;
    talking = n;
    const dx = P.x - n.x, dy = P.y - n.y;
    n.dir = dx > 0 ? 'right' : dx < 0 ? 'left' : dy > 0 ? 'down' : 'up'; if (dx) n.hdir = n.dir;
    n.pauseUntil = performance.now() + 6000;
    const i = n.li % lines.length; n.li++;
    const d = cb.describe({ kind: 'npc', npc: n.def, line: lines[i], idx: i, total: lines.length, level: M.level });
    dlgKey = `npc:${n.def.id}:${n.li}`; dlg.innerHTML = d.html; dlg.hidden = false;
  }
  function approach(n) {
    n.pauseUntil = performance.now() + 9000;
    if (!P.moving && Math.abs(P.x - n.x) + Math.abs(P.y - n.y) === 1) { faceTo(n); talk(n); return true; }
    let best = null;
    for (const [dx, dy] of Object.values(DIRS)) {
      const ax = n.x + dx, ay = n.y + dy, mine = ax === P.x && ay === P.y;
      if (!mine && !free(ax, ay)) continue;
      const p = mine ? [] : bfs(ax, ay);
      if (p && (!best || p.length < best.p.length)) best = { p, ax, ay };
    }
    if (!best) return false;
    queue = best.p; pending = { npc: n }; goal = { x: best.ax, y: best.ay }; blockT = 0;
    if (!queue.length && !P.moving) arrive();
    return true;
  }
  function interact() {
    if (P.moving) return;
    const fn = facingNPC(); if (fn) { talk(fn); return; }
    const f = here(); if (!f) return;
    P.dir = f.face;
    const b = f.b, mod = modOf(b);
    cb.enter({ kind: b.kind, id: b.id, mod, level: M.level });
  }
  function updateDialog() {
    const f = P.moving ? null : here();
    const key = f ? `${f.b.kind}:${f.b.id || ''}:${modOf(f.b)?.status || ''}` : '';
    if (key === dlgKey) return; dlgKey = key;
    if (!f) { dlg.hidden = true; dlg.innerHTML = ''; return; }
    const d = cb.describe({ kind: f.b.kind, id: f.b.id, mod: modOf(f.b), level: M.level });
    dlg.innerHTML = d.html; dlg.hidden = false;
  }

  function update(dt) {
    if (P.moving) {
      P.t += dt / STEP_MS;
      if (P.t >= 1) { P.moving = false; P.t = 1; arrive(); }
    }
    if (!P.moving) {
      const hd = held[held.length - 1];
      if (hd) { queue = []; pending = null; tryStep(hd); }
      else if (queue.length) {
        const n = queue[0], dir = n.x > P.x ? 'right' : n.x < P.x ? 'left' : n.y > P.y ? 'down' : 'up';
        const r = tryStep(dir);
        if (r === true) { queue.shift(); blockT = 0; }
        else if (r === 'npc') { // un vecino se ha cruzado: esperar un poco y buscar otro camino
          blockT += dt;
          if (blockT > 450 && goal) { const p = bfs(goal.x, goal.y); if (p && p.length) { queue = p; blockT = 0; } else if (blockT > 5000) { queue = []; pending = null; } }
        } else { queue = []; pending = null; }
      }
      if (P.moving) { dlg.hidden = true; dlgKey = ''; talking = null; }
    }
  }
  function updateNPCs(dt, now) {
    for (const n of npcs) {
      if (n.moving) { n.t += dt / NPC_STEP_MS; if (n.t >= 1) { n.t = 1; n.moving = false; } continue; }
      if (reduce() || now < n.pauseUntil || now < n.nextAt) continue;
      n.nextAt = now + 900 + Math.random() * 2400;
      const keys = Object.keys(DIRS), d = keys[Math.floor(Math.random() * 4)];
      n.dir = d; if (d === 'left' || d === 'right') n.hdir = d;
      if (Math.random() < 0.3) continue; // a veces solo se gira
      const [dx, dy] = DIRS[d], nx = n.x + dx, ny = n.y + dy;
      if (Math.abs(nx - n.hx) + Math.abs(ny - n.hy) > NPC_RANGE || !npcTile(L, nx, ny) || npcAt(nx, ny, n) || heroOn(nx, ny)) continue;
      n.fromX = n.x; n.fromY = n.y; n.x = nx; n.y = ny; n.t = 0; n.moving = true; n.steps++;
    }
  }

  const font = px => `${Math.round(px)}px "Pixelify Sans", "Courier New", monospace`;
  function label(text, wx, wy, cam, opt = {}) {
    const s = S, fs = Math.max(11, s * (opt.size || 5.5));
    ctx.font = font(fs);
    const w = ctx.measureText(text).width + fs * 0.9, h = fs * 1.45;
    const x = Math.round((wx - cam.x) * s - w / 2), y = Math.round((wy - cam.y) * s - h);
    ctx.fillStyle = '#2e2019'; ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = opt.bg || '#fff3d6'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = opt.fg || '#2e2019'; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
    ctx.fillText(text, x + w / 2, y + h / 2 + 1);
  }
  function drawStatus(b, st, time, cam) {
    const s = S, X = b.x * T, Y = b.y * T, Wd = b.w * T, sx = wx => Math.round((wx - cam.x) * s), sy = wy => Math.round((wy - cam.y) * s);
    const rect = (wx, wy, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(sx(wx), sy(wy), Math.ceil(w * s), Math.ceil(h * s)); };
    const dx = b.fx * T - 4, doorY = (b.y + b.h) * T - 11;
    if (st === 'done') { rect(X + Wd - 5, Y - 8, 1, 12, '#2e2019'); rect(X + Wd - 4, Y - 8, 7, 5, '#2e2019'); rect(X + Wd - 4, Y - 7, 6, 3, '#2fa84f'); rect(X + Wd - 4, Y - 6, 6, 1, '#ffffff'); }
    if (st === 'progress') { for (let i = 0; i < 3; i++) { const k = reduce() ? i * 6 : (time / 45 + i * 6) % 18; ctx.globalAlpha = Math.max(0, 0.75 - k / 24); rect(X + Wd - 8 + (k / 6), Y - 2 - k, 4, 3, '#f4f1e8'); } ctx.globalAlpha = 1; }
    if (st === 'locked') { rect(dx - 1, doorY + 2, 10, 2, '#8a5a3b'); rect(dx - 1, doorY + 6, 10, 2, '#8a5a3b'); rect(dx - 1, doorY + 2, 10, 1, '#2e2019'); rect(dx + 2, doorY + 3, 4, 4, '#2e2019'); rect(dx + 3, doorY + 4, 2, 3, '#f2c94c'); }
    if (st === 'soon') { rect(dx - 4, doorY + 6, 16, 4, '#2e2019'); for (let i = 0; i < 4; i++) rect(dx - 3 + i * 4, doorY + 7, 2, 2, '#f2c94c'); rect(dx + 13, doorY + 4, 3, 6, '#ff7a1a'); rect(dx + 13, doorY + 6, 3, 1, '#ffffff'); }
    if (st === 'review') { const bob = reduce() ? 0 : Math.sin(time / 220) * 1.5; rect(X + Wd / 2 - 4, Y - 14 + bob, 8, 9, '#2e2019'); rect(X + Wd / 2 - 3, Y - 13 + bob, 6, 7, '#f2c94c'); rect(X + Wd / 2 - 1, Y - 12 + bob, 2, 3, '#2e2019'); rect(X + Wd / 2 - 1, Y - 8 + bob, 2, 1, '#2e2019'); }
    if (st === 'available' && !reduce() && Math.floor(time / 400) % 2) { rect(dx + 9, doorY - 2, 1, 3, '#ffffff'); rect(dx + 8, doorY - 1, 3, 1, '#ffffff'); }
  }
  // Cámara centrada en el personaje, con margen abajo para que la cruceta o el cuadro de diálogo no lo tapen.
  const pad0 = root.querySelector('.wpad');
  function camFor(wx, wy) {
    const vw = cv.width / S, vh = cv.height / S, mw = L.W * T, mh = L.H * T;
    const dpr = cv.width / Math.max(1, cv.getBoundingClientRect().width);
    const extra = ((pad0 && getComputedStyle(pad0).display !== 'none' ? 190 : 150) * dpr) / S; // cruceta o cuadro de diálogo abajo
    const cam = { x: mw > vw ? Math.max(0, Math.min(mw - vw, wx + 8 - vw / 2)) : (mw - vw) / 2, y: mh + extra > vh ? Math.max(0, Math.min(mh - vh + extra, wy + 8 - vh / 2)) : (mh - vh) / 2 };
    cam.x = Math.round(cam.x * S) / S; cam.y = Math.round(cam.y * S) / S;
    return cam;
  }
  function draw(time) {
    const vw = cv.width / S, vh = cv.height / S, mw = L.W * T, mh = L.H * T;
    const prog = P.moving ? Math.min(1, P.t) : 1;
    const wx = (P.fromX + (P.x - P.fromX) * prog) * T, wy = (P.fromY + (P.y - P.fromY) * prog) * T;
    const cam = camFor(wx, wy);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = th.ui.band; ctx.fillRect(0, 0, cv.width, cv.height);
    const sx0 = Math.max(0, Math.floor(cam.x)), sy0 = Math.max(0, Math.floor(cam.y)), sw = Math.min(mw - sx0, Math.ceil(vw) + 2), sh = Math.min(mh - sy0, Math.ceil(vh) + 2);
    const dx0 = Math.round((sx0 - cam.x) * S), dy0 = Math.round((sy0 - cam.y) * S);
    ctx.drawImage(layer.base, sx0, sy0, sw, sh, dx0, dy0, sw * S, sh * S);
    if (fxOn) objShadows(cam, vw, vh);
    ctx.drawImage(layer.objs, sx0, sy0, sw, sh, dx0, dy0, sw * S, sh * S);
    for (const b of L.buildings) { const m = modOf(b); if (m) drawStatus(b, m.status, time, cam); }
    // personaje y vecinos, ordenados por profundidad
    const qb0 = M.questId && L.buildings.find(b => b.id === M.questId);
    const ents = npcs.map(n => { const pr = n.moving ? Math.min(1, n.t) : 1; return { n, x: (n.fromX + (n.x - n.fromX) * pr) * T, y: (n.fromY + (n.y - n.fromY) * pr) * T }; });
    ents.push({ hero: true, x: wx, y: wy });
    ents.sort((a, b) => a.y - b.y);
    const shadow = (x, y) => { if (fxOn) softShadow(x + 8, y + 15, 7, cam, 0.85); else { ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.fillRect(Math.round((x + 3 - cam.x) * S), Math.round((y + 14 - cam.y) * S), 10 * S, 2 * S); } };
    const bubbles = [], dyn = [{ x: wx + 8, y: wy + 7, r: 58, c: '255,238,205', a: 0.16, hole: 0.9 }];
    for (const e of ents) {
      if (e.hero) {
        const frame = P.moving ? (P.steps % 2 ? 1 : 3) : 0;
        shadow(wx, wy);
        ctx.drawImage(heroFrame(P.dir, frame, M.heroPal), Math.round((wx - cam.x) * S), Math.round((wy - 1 - cam.y) * S), T * S, T * S);
        continue;
      }
      const n = e.n, look = n.def.look, animal = look.type !== 'person';
      const fr = look.type === 'flame' ? (reduce() ? 0 : Math.floor(time / 260) % 2) : n.moving ? (animal ? n.steps % 2 : n.steps % 2 ? 1 : 3) : 0;
      const dir = animal && isSideAnimal(look) ? n.hdir : n.dir;
      const bob = look.type === 'flame' && !reduce() ? Math.round(Math.sin(time / 300) * 1.5) - 2 : 0;
      shadow(e.x, e.y);
      ctx.drawImage(npcFrame(look, n.def.id, dir, fr), Math.round((e.x - cam.x) * S), Math.round((e.y - 1 + bob - cam.y) * S), T * S, T * S);
      if (look.type === 'flame') dyn.push({ x: e.x + 8, y: e.y + 8 + bob, r: 36, c: '255,150,60', a: 0.5, hole: 0.95, f: 2 });
      // bocadillo «…» cuando estás cerca: se puede hablar (se dibuja encima de la luz)
      if (talking !== n && !P.moving && Math.abs(n.x - P.x) + Math.abs(n.y - P.y) <= 2) bubbles.push({ e, bob });
    }
    if (fxOn) { if (qb0) dyn.push({ x: qb0.x * T + qb0.w * T / 2, y: qb0.y * T - 12, r: 18, c: '255,220,90', a: 0.4, hole: 0.6 }); lightPass(time, cam, dyn); particles(time, cam, vw, vh); }
    // rótulos
    for (const b of L.buildings) {
      if (b.kind === 'gym') label('PALESTRA', b.x * T + 24, b.y * T + 9, cam, { size: 4.6, bg: '#fff3d6' });
      else if (b.kind === 'exam') label('ESAME ' + M.level, b.x * T + 24, b.y * T - 2, cam, { size: 4.6, bg: th.ui.soft });
      else { const m = modOf(b); if (m) label(String(m.num), b.x * T + 6, b.y * T + 4, cam, { size: 4.4, bg: m.status === 'done' ? '#d8f0cf' : '#fff3d6' }); }
    }
    // marcador de la caseta que toca
    const qb = qb0;
    if (qb) { const bob = reduce() ? 0 : Math.sin(time / 260) * 2.5, cx = (qb.x * T + qb.w * T / 2 - cam.x) * S, cy = (qb.y * T - 14 + bob - cam.y) * S, u = S; ctx.fillStyle = '#2e2019'; ctx.beginPath(); ctx.moveTo(cx - 5 * u, cy - 4 * u); ctx.lineTo(cx + 5 * u, cy - 4 * u); ctx.lineTo(cx, cy + 3 * u); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#f2c94c'; ctx.beginPath(); ctx.moveTo(cx - 3.5 * u, cy - 3.2 * u); ctx.lineTo(cx + 3.5 * u, cy - 3.2 * u); ctx.lineTo(cx, cy + 1.6 * u); ctx.closePath(); ctx.fill(); }
    for (const { e, bob } of bubbles) {
      {
        const bx = Math.round((e.x + 9 - cam.x) * S), by = Math.round((e.y - 7 + bob - cam.y) * S), u = S;
        ctx.fillStyle = '#2e2019'; ctx.fillRect(bx - u, by - u, 11 * u, 7 * u); ctx.fillRect(bx + u, by + 5 * u, 2 * u, 2 * u);
        ctx.fillStyle = '#fffaf0'; ctx.fillRect(bx, by, 9 * u, 5 * u);
        ctx.fillStyle = '#2e2019'; for (let i = 0; i < 3; i++) ctx.fillRect(bx + (2 + i * 2) * u, by + 2 * u, u, u);
      }
    }
  }
  /* ---------- Iluminación ---------- */
  function softShadow(wx2, wy2, rx, cam, a = 1) {
    const w = rx * 2 * S, h = rx * 0.9 * S;
    ctx.globalAlpha = a; ctx.drawImage(shadowSprite(), Math.round((wx2 - cam.x) * S - w / 2), Math.round((wy2 - cam.y) * S - h / 2), w, h); ctx.globalAlpha = 1;
  }
  function objShadows(cam, vw, vh) { // luz desde arriba a la izquierda: las sombras caen abajo a la derecha
    ctx.imageSmoothingEnabled = true;
    const vis = (x, y) => x > cam.x - 64 && x < cam.x + vw + 64 && y > cam.y - 64 && y < cam.y + vh + 64;
    for (const b of L.buildings) { const cx = b.x * T + b.w * T / 2 + 5, cy = (b.y + b.h) * T - 1; if (vis(cx, cy)) softShadow(cx, cy, b.w * T * 0.58, cam, 0.8); }
    const tree = (tx, ty) => { const cx = tx * T + 10, cy = ty * T + 15; if (vis(cx, cy)) softShadow(cx, cy, 8, cam, 0.7); };
    for (const o of L.obst) tree(o.x, o.y);
    for (let x = 0; x < L.W; x++) { tree(x, 0); tree(x, L.H - 1); }
    for (let y = 1; y < L.H - 1; y++) { tree(0, y); tree(L.W - 1, y); }
    softShadow(L.stone.x * T + 9, L.stone.y * T + 15, 7, cam, 0.7); softShadow(L.sign.x * T + 9, L.sign.y * T + 15, 6, cam, 0.6);
    ctx.imageSmoothingEnabled = false;
  }
  function lightPass(time, cam, dyn) {
    const W = Math.max(1, Math.ceil(cv.width * LS)), H = Math.max(1, Math.ceil(cv.height * LS));
    if (lc.width !== W || lc.height !== H) { lc.width = gc.width = W; lc.height = gc.height = H; }
    const k = S * LS, still = reduce();
    lx.globalCompositeOperation = 'source-over'; lx.clearRect(0, 0, W, H);
    lx.fillStyle = `rgba(${FX.amb[0]},${FX.amb[1]},${FX.amb[2]},${FX.amb[3]})`; lx.fillRect(0, 0, W, H);
    lx.globalCompositeOperation = 'destination-out';
    gx.globalCompositeOperation = 'source-over'; gx.clearRect(0, 0, W, H); gx.globalCompositeOperation = 'lighter';
    const draw1 = l => {
      const x = (l.x - cam.x) * k, y = (l.y - cam.y) * k;
      const fl = still ? 1 : l.f ? 1 + 0.07 * Math.sin(time / (80 + l.f * 41) + l.x) + 0.05 * Math.sin(time / 47 + l.y) : l.pulse ? 1 + 0.12 * Math.sin(time / 600) : 1;
      const r = l.r * k * fl;
      if (x < -r || y < -r || x > W + r || y > H + r) return;
      let g = lx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(0,0,0,${l.hole})`); g.addColorStop(1, 'rgba(0,0,0,0)');
      lx.fillStyle = g; lx.fillRect(x - r, y - r, 2 * r, 2 * r);
      g = gx.createRadialGradient(x, y, 0, x, y, r * 0.85); g.addColorStop(0, `rgba(${l.c},${Math.min(1, l.a * fl)})`); g.addColorStop(1, `rgba(${l.c},0)`);
      gx.fillStyle = g; gx.fillRect(x - r, y - r, 2 * r, 2 * r);
    };
    lights.forEach(draw1); dyn.forEach(draw1);
    rays(time, gx, W, H);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(lc, 0, 0, W, H, 0, 0, W / LS, H / LS);
    ctx.globalCompositeOperation = 'screen'; ctx.drawImage(gc, 0, 0, W, H, 0, 0, W / LS, H / LS);
    ctx.globalCompositeOperation = 'source-over'; ctx.imageSmoothingEnabled = false;
  }
  function rays(time, ctx, W, H) { // haces de luz diagonales (tarde y mediodía), en la capa de brillo
    if (!FX.rays) return;
    const still = reduce();
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
      const a = FX.rays * (still ? 0.8 : 0.6 + 0.4 * Math.sin(time / 2700 + i * 2.1)), x0 = W * (-0.05 + i * 0.34), bw = W * (0.1 + 0.05 * i);
      const g = ctx.createLinearGradient(0, 0, 0, H * 0.9); g.addColorStop(0, `rgba(${FX.ray},${a})`); g.addColorStop(1, `rgba(${FX.ray},0)`);
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x0, 0); ctx.lineTo(x0 + bw, 0); ctx.lineTo(x0 + bw + H * 0.45, H); ctx.lineTo(x0 + H * 0.45, H); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  function particles(time, cam, vw, vh) { // polen, arena, nieve o brasas, en coordenadas del mundo
    if (reduce()) return;
    const kind = FX.part, N = kind === 'snow' ? 70 : kind === 'sand' ? 40 : 34;
    // solo dentro del mapa visible (no sobre la franja vacía de los bordes)
    const x0 = Math.max(cam.x, 0), x1 = Math.min(cam.x + vw, L.W * T), y0 = Math.max(cam.y, 0), y1 = Math.min(cam.y + vh, L.H * T);
    const spawn = (p, edge) => {
      p.x = x0 + Math.random() * (x1 - x0); p.y = y0 + Math.random() * (y1 - y0);
      if (edge && kind === 'snow') p.y = y0 - 2; if (edge && kind === 'embers') p.y = y1 + 2; if (edge && kind === 'sand') p.x = x0 - 2;
      p.s = Math.random(); p.ph = Math.random() * 6.3;
    };
    while (parts.length < N) { const p = {}; spawn(p, false); parts.push(p); }
    const dt = Math.min(64, time - (parts.t || time)); parts.t = time;
    ctx.save();
    for (const p of parts) {
      if (kind === 'snow') { p.y += (6 + 10 * p.s) * dt / 1000; p.x += Math.sin(time / 900 + p.ph) * 4 * dt / 1000; }
      if (kind === 'embers') { p.y -= (8 + 14 * p.s) * dt / 1000; p.x += Math.sin(time / 500 + p.ph) * 6 * dt / 1000; }
      if (kind === 'sand') { p.x += (18 + 26 * p.s) * dt / 1000; p.y += Math.sin(time / 300 + p.ph) * 3 * dt / 1000; }
      if (kind === 'pollen') { p.x += Math.sin(time / 1800 + p.ph) * 4 * dt / 1000; p.y += Math.cos(time / 2100 + p.ph) * 3 * dt / 1000 - 1.5 * dt / 1000; }
      if (p.x < x0 - 6 || p.x > x1 + 6 || p.y < y0 - 6 || p.y > y1 + 6) spawn(p, true);
      const x = (p.x - cam.x) * S, y = (p.y - cam.y) * S, z = S * (0.5 + p.s * 0.8);
      if (kind === 'snow') { ctx.globalAlpha = 0.55 + 0.4 * p.s; ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y, z * 1.4, z * 1.4); }
      else if (kind === 'sand') { ctx.globalAlpha = 0.35 + 0.3 * p.s; ctx.fillStyle = '#f3d9a0'; ctx.fillRect(x, y, z * 2.2, z * 0.8); }
      else {
        const tw = 0.55 + 0.45 * Math.sin(time / (kind === 'pollen' ? 700 : 250) + p.ph * 3), col = kind === 'pollen' ? '255,240,160' : '255,150,50';
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.22 * tw; ctx.fillStyle = `rgb(${col})`; ctx.beginPath(); ctx.arc(x + z / 2, y + z / 2, z * 2.2, 0, Math.PI * 2); ctx.fill(); // halo redondo (bokeh)
        ctx.globalAlpha = 0.9 * tw; ctx.fillRect(x, y, z, z);
        ctx.globalCompositeOperation = 'source-over';
      }
    }
    ctx.restore();
  }
  let perfN = 0, perfT = 0;
  function loop(now) {
    if (!alive) return;
    const raw = now - last, dt = Math.min(64, raw); last = now;
    // si el dispositivo no puede con la iluminación (menos de ~22 fps), se apaga sola en esta sesión
    if (fxOn && perfN < 90 && !document.hidden) { perfN++; if (perfN > 15) perfT += raw; if (perfN === 90 && perfT / 75 > 45) { fxOn = false; cb.slow?.(); } }
    update(dt); updateNPCs(dt, now); draw(now);
    raf = requestAnimationFrame(loop);
  }
  raf = requestAnimationFrame(loop);

  /* ---------- Controles ---------- */
  const typing = e => /INPUT|TEXTAREA|SELECT/.test(e.target?.tagName || '') || document.querySelector('#layer .modal') || document.querySelector('.menu-pop:not([hidden])');
  const kd = e => {
    if (typing(e)) return;
    const d = KEYS[e.code];
    if (d) { e.preventDefault(); if (!held.includes(d)) held.push(d); return; }
    if (ACTION_KEYS.has(e.code) && !e.repeat) { if (e.target?.tagName === 'BUTTON' || e.target?.tagName === 'A') return; e.preventDefault(); interact(); }
  };
  const ku = e => { const d = KEYS[e.code]; if (d) held = held.filter(x => x !== d); };
  const blur = () => { held = []; };
  addEventListener('keydown', kd); addEventListener('keyup', ku); addEventListener('blur', blur);
  const pad = root.querySelector('.wpad');
  const pd = e => { const b = e.target.closest('[data-dir],[data-a]'); if (!b) return; e.preventDefault(); if (b.dataset.a) { interact(); return; } const d = b.dataset.dir; if (!held.includes(d)) held.push(d); b.setPointerCapture?.(e.pointerId); };
  const pu = e => { const b = e.target.closest('[data-dir]'); if (b) held = held.filter(x => x !== b.dataset.dir); };
  pad?.addEventListener('pointerdown', pd); pad?.addEventListener('pointerup', pu); pad?.addEventListener('pointercancel', pu); pad?.addEventListener('lostpointercapture', pu);
  const tap = e => {
    const r = cv.getBoundingClientRect(), dpr = cv.width / r.width;
    const cam = camFor(P.x * T, P.y * T);
    const tx = Math.floor(((e.clientX - r.left) * dpr / S + cam.x) / T), ty = Math.floor(((e.clientY - r.top) * dpr / S + cam.y) / T);
    const n = npcs.find(k => k.x === tx && k.y === ty) || npcs.find(k => k.moving && k.fromX === tx && k.fromY === ty) || npcs.find(k => k.x === tx && k.y === ty + 1);
    if (n) { approach(n); return; }
    const b = L.btile.get(id(tx, ty));
    if (b) { walkToTarget(b); return; }
    goTo(tx, ty);
  };
  cv.addEventListener('pointerdown', tap);
  dlg.addEventListener('click', e => { if (e.target.closest('[data-wact="enter"]')) interact(); else if (e.target.closest('[data-wact="talk"]') && talking) talk(talking); });

  updateDialog();
  const api = {
    level: model.level,
    update(m) { M = m; fxOn = m.fx !== false; dlgKey = ''; updateDialog(); },
    state: () => ({ x: P.x, y: P.y, dir: P.dir, level: M.level, moving: P.moving, at: here()?.b.id || here()?.b.kind || null, talking: talking?.def.id || null, npcs: npcs.map(n => ({ id: n.def.id, x: n.x, y: n.y, hx: n.hx, hy: n.hy, moving: n.moving })) }),
    talkTo(npcId) { const n = npcs.find(k => k.def.id === npcId); return n ? approach(n) : false; },
    walkTo(target) { const b = target === 'gym' || target === 'stone' || target === 'sign' ? (target === 'gym' ? L.buildings.find(x => x.kind === 'gym') : L[target]) : L.buildings.find(x => x.id === target); if (b) walkToTarget(b); return !!b; },
    layout: L,
    destroy() { alive = false; cancelAnimationFrame(raf); ro.disconnect(); removeEventListener('keydown', kd); removeEventListener('keyup', ku); removeEventListener('blur', blur); }
  };
  return api;
}
