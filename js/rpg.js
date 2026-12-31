// rpg.js — Reglas del combate por turnos, del equipo y del botín. Sin DOM: se prueba con Node.
//
// Reglas (decididas por el estudiante, con salvaguardas del consejo de revisión):
// 1. El combate dura hasta que cae uno de los dos. Si derribas al enemigo, el combate termina y pasas al siguiente.
// 2. Para derribarlo hace falta llevar al menos un 80 % de aciertos en ese combate. La barra de vida lo muestra
//    sin trampas: le quedan los PV que faltan por daño o los golpes que te faltan para el 80 %, lo que sea mayor.
//    Así cada acierto le quita vida siempre (nunca se queda «inmune» con 1 PV) y, si un fallo te baja del 80 %,
//    el enemigo se cura justo lo que tendrás que recuperar.
// 3. Cada fallo te quita vida; los enemigos pegan más fuerte cuanto más alto es el mundo y su rango.
//    En las lecciones, quedarte sin vida devuelve al mundo con la lección a 0; en la palestra no se pierde nada.
// 4. Cada respuesta se registra en los repasos y puntos débiles ANTES de calcular el daño (lo hace app.js).
// 5. «Casi» (tildes o apóstrofos) es medio golpe y cuenta como acierto; «No lo sé» es un fallo con medio daño.

export const FLOOR = 0.8;
// hits: golpes normales (ataque base, sin crítico) que aguanta. die: fallos que te derriban sin equipo, por mundo A0, A1, A2, B1.
export const RANKS = {
  common: { label: 'Enemigo común', hits: 5, die: [5, 4, 4, 3] },
  elite: { label: 'Enemigo élite', hits: 6, die: [4, 4, 3, 3] },
  boss: { label: 'Jefe del mundo', hits: 8, die: [4, 3, 3, 3] },
  review: { label: 'Guardián del repaso', hits: 4, die: [4, 4, 3, 3] }
};
export const HALF = 0.5; // «casi» (tildes o apóstrofos): medio golpe
export const PER_MISS = FLOOR / (1 - FLOOR); // aciertos que exige cada fallo para mantener el 80 % (4)
export const SLOTS = ['arma', 'casco', 'armadura'];
export const SLOT_LABEL = { arma: 'Arma', casco: 'Casco', armadura: 'Armadura' };
const LV = ['A0', 'A1', 'A2', 'B1'];

export const tierOf = lv => Math.max(0, LV.indexOf(lv));
export const baseAtk = lv => 10 + 4 * tierOf(lv);
export const baseHp = lv => Math.round(30 * (1 + 0.3 * tierOf(lv)));
export const emptyRpg = () => ({ wins: {}, eq: { arma: null, casco: null, armadura: null }, nobar: false, fast: false });

// Piezas que tienes: las primeras min(6, victorias) del recorrido de cada mundo (botín fijo, sin azar).
export function owned(rpg, gear) {
  const out = [];
  for (const lv of LV) { const list = gear.filter(g => g.lv === lv); out.push(...list.slice(0, Math.min(list.length, rpg?.wins?.[lv] || 0))); }
  return out;
}
// Pieza que da la próxima victoria en ese mundo (o null si ya las tienes todas).
export const nextLoot = (rpg, gear, lv) => gear.filter(g => g.lv === lv)[rpg?.wins?.[lv] || 0] || null;

// Estadísticas para combatir en el mundo lv con el equipo puesto.
export function stats(rpg, gear, lv) {
  const have = new Set(owned(rpg, gear).map(g => g.id)), by = id => (have.has(id) ? gear.find(g => g.id === id) : null);
  const eq = SLOTS.map(s => by(rpg?.eq?.[s])).filter(Boolean);
  const sum = k => eq.reduce((a, g) => a + (g[k] || 0), 0);
  // El personaje «sube de nivel» con el mundo (vida y ataque base); el arma solo ayuda si supera ese ataque base.
  const rawAtk = 10 + sum('atk'), base = baseAtk(lv);
  return { lv, hp: baseHp(lv) + sum('hp'), atk: Math.max(base, rawAtk), def: sum('def'), base, rawAtk, eq };
}
export const hitDamage = (ps, mult = 1) => Math.round(Math.max(ps.base, ps.rawAtk) * mult);
// Daño de un fallo sin defensa: el que derriba en «die» fallos a un personaje sin equipo de ese mundo.
export const enemyAttack = (rank, lv) => Math.ceil(baseHp(lv) / RANKS[rank].die[tierOf(lv)]);
// Cada punto de defensa quita un 5 % del daño, con un máximo del 40 %.
export const defCut = def => Math.min(0.4, 0.05 * (def || 0));

export function newBattle({ rank, lv, stats: ps, lethal = true }) {
  return {
    rank, lv, lethal, turn: 0, hits: 0, near: 0, wrong: 0, unknown: 0, dmg: 0,
    ehp: RANKS[rank].hits * baseAtk(lv), unit: hitDamage(ps), php: ps.hp, phpMax: ps.hp, atkE: enemyAttack(rank, lv),
    over: false, result: null, dead: false
  };
}
export const answered = b => b.hits + b.near + b.wrong + b.unknown;
export const accuracy = b => (answered(b) ? (b.hits + b.near) / answered(b) : 1);
// Aciertos que aún faltan para llegar al 80 % (0 si ya llegas).
export const hitsShort = b => Math.max(0, Math.ceil(PER_MISS * (b.wrong + b.unknown) - 1e-9) - (b.hits + b.near));
// Vida del enemigo: lo que falta por daño o, si es más, los golpes que te faltan para el 80 %.
export const enemyLeft = b => (b.result === 'win' ? 0 : Math.max(0, b.ehp - b.dmg, hitsShort(b) * (b.unit || baseAtk(b.lv))));
// Vida máxima que se dibuja: crece si el enemigo se ha curado.
export const enemyMax = b => Math.max(b.ehp, b.dmg + enemyLeft(b));

// kind: 'ok' | 'near' | 'wrong' | 'unknown'.
export function resolve(b, ps, kind) {
  const ev = { kind, dmg: 0, hurt: 0, heal: 0, win: false, dead: false };
  if (b.over) return ev;
  const before = enemyLeft(b);
  if (kind === 'ok' || kind === 'near') {
    if (kind === 'ok') b.hits++; else b.near++;
    ev.dmg = hitDamage(ps, kind === 'ok' ? 1 : HALF);
    b.dmg += ev.dmg;
    ev.dmg = Math.max(0, before - enemyLeft(b)) || ev.dmg; // lo que baja de verdad la barra
  } else {
    if (kind === 'unknown') b.unknown++; else b.wrong++;
    const raw = kind === 'unknown' ? Math.ceil(b.atkE / 2) : b.atkE;
    ev.hurt = Math.max(1, Math.round(raw * (1 - defCut(ps.def))));
    b.php = Math.max(0, b.php - ev.hurt);
    ev.heal = Math.max(0, enemyLeft(b) - before); // te has quedado por debajo del 80 %: el enemigo se cura
  }
  if (enemyLeft(b) === 0) { b.over = true; b.result = 'win'; ev.win = true; }
  else if (b.php === 0) { b.over = true; b.result = b.lethal ? 'dead' : 'faint'; b.dead = b.lethal; ev.dead = true; }
  return ev;
}
// Deshace un fallo si la IA valida después la traducción, y lo convierte en acierto.
export function overturn(b, ps, ev) {
  if (ev.kind !== 'wrong') return null;
  b.wrong--; b.php = Math.min(b.phpMax, b.php + ev.hurt);
  if (b.result === 'dead' || b.result === 'faint') { b.over = false; b.result = null; b.dead = false; }
  return resolve(b, ps, 'ok');
}
export function next(b) { if (!b.over) b.turn++; return b; }

// Colores del personaje con el equipo puesto (casco → pelo, armadura → camiseta y mochila).
export function heroPal(rpg, gear) {
  const have = new Set(owned(rpg, gear).map(g => g.id)), pal = {};
  const h = gear.find(g => g.id === rpg?.eq?.casco && have.has(g.id)), a = gear.find(g => g.id === rpg?.eq?.armadura && have.has(g.id));
  if (h) pal.H = h.pal.A || h.pal.M || h.pal.Y;
  if (a) { pal.W = a.pal.M; pal.P = a.pal.m; }
  return Object.keys(pal).length ? pal : null;
}

// Simula un combate con una secuencia de respuestas repetida hasta que acabe. Para pruebas e informes.
export function simulate(rank, lv, ps, pattern, lethal = true) {
  const b = newBattle({ rank, lv, stats: ps, lethal });
  for (let i = 0; i < 500 && !b.over; i++) { resolve(b, ps, pattern[i % pattern.length]); next(b); }
  return b;
}
