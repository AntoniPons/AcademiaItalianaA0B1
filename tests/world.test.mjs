// Comprueba el arte y los mapas sin navegador: sprites de 16 px y mapas en los que se llega a todo.
import { readFileSync } from 'node:fs';
import { SPRITE_ROWS, THEMES, LEVELS } from '../js/pixel.js';
import { buildLayout } from '../js/world.js';

const fails = [];
const ok = (c, m) => { if (!c) fails.push(m); };

// 1. Sprites: 16 columnas por fila y como mucho 16 filas.
for (const [name, rows] of Object.entries(SPRITE_ROWS)) {
  ok(rows.length <= 16, `${name}: ${rows.length} filas`);
  rows.forEach((r, i) => ok(r.length === 16, `${name} fila ${i}: ${r.length} columnas`));
}

// 2. Mapas: con los módulos reales de cada nivel, todo edificio está dentro, no se solapa y se puede alcanzar.
const cur = JSON.parse(readFileSync(new URL('../data/curriculum.json', import.meta.url)));
ok(LEVELS.length === 4 && LEVELS.every(l => THEMES[l]), 'cuatro mundos con tema');
for (const lv of LEVELS) {
  const mods = cur.modules.filter(m => m.level === lv).map(m => ({ id: m.id, type: m.type }));
  const L = buildLayout(lv, mods), id = (x, y) => y * L.W + x;
  const huts = L.buildings.filter(b => b.kind !== 'gym');
  ok(huts.length === mods.length, `${lv}: ${huts.length} casetas para ${mods.length} módulos`);
  ok(L.buildings.filter(b => b.kind === 'gym').length === 1, `${lv}: una palestra`);
  const seen = new Set();
  for (const b of L.buildings) {
    ok(b.x >= 1 && b.y >= 1 && b.x + b.w <= L.W - 1 && b.y + b.h <= L.H - 1, `${lv}: ${b.kind} ${b.id || ''} fuera del mapa`);
    for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) { ok(!seen.has(id(x, y)), `${lv}: solape en ${x},${y}`); seen.add(id(x, y)); }
  }
  // BFS desde el inicio por casillas no sólidas
  const reach = new Uint8Array(L.W * L.H), q = [[L.start.x, L.start.y]];
  reach[id(L.start.x, L.start.y)] = 1;
  while (q.length) {
    const [x, y] = q.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, k = id(nx, ny);
      if (nx < 0 || ny < 0 || nx >= L.W || ny >= L.H || reach[k] || L.solid[k]) continue;
      reach[k] = 1; q.push([nx, ny]);
    }
  }
  for (const [k, f] of L.fronts) ok(reach[k] && !L.solid[k], `${lv}: no se llega a la puerta de ${f.b.kind} ${f.b.id || ''}`);
  for (const b of L.buildings) ok(L.fronts.has(id(b.fx, b.fy)), `${lv}: ${b.kind} ${b.id || ''} sin puerta`);
  ok(L.fronts.has(id(L.stone.fx, L.stone.fy)), `${lv}: la piedra no tiene casilla de lectura`);
  // determinista: el mismo nivel da el mismo mapa
  const L2 = buildLayout(lv, mods);
  ok(L2.obst.length === L.obst.length && L2.deco.length === L.deco.length, `${lv}: el mapa no es determinista`);
  console.log(lv, THEMES[lv].name, `${L.W}x${L.H}`, 'casetas', huts.length, 'obstáculos', L.obst.length);
}
fails.forEach(f => console.log(' -', f));
console.log(fails.length ? `${fails.length} FALLOS` : 'ALL WORLD TESTS PASSED');
process.exit(fails.length ? 1 : 0);
