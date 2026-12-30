// rpg.js — Reglas del combate por turnos, del equipo y del botín. Sin DOM: se prueba con Node.
//
// Principios (acordados con el estudiante y el consejo de revisión):
// 1. Cada respuesta se registra en los repasos y puntos débiles ANTES de calcular el daño (lo hace app.js).
// 2. Acertar el porcentaje nominal (r) gana siempre, aunque no pulses la barra: el golpe mínimo es ×1,0.
// 3. Ni el equipo ni los reflejos permiten ganar por debajo del suelo (floor): el enemigo resiste con 1 PV
//    hasta que llegas a ese número de aciertos.
// 4. Un fallo hace un daño fijo, reducido por tu defensa (sin barra de bloqueo). «No lo sé» hace la mitad.
// 5. «Casi» (tildes o apóstrofos) es medio golpe, no cuenta como acierto y no te hace daño.

export const RANKS = {
  common: { label: 'Enemigo común', r: 0.6, floor: 0.5, dmg: 1 / 6 },
  elite: { label: 'Enemigo élite', r: 0.7, floor: 0.6, dmg: 1 / 5 },
  boss: { label: 'Jefe del mundo', r: 0.8, floor: 0.7, dmg: 1 / 4 },
  review: { label: 'Guardián del repaso', r: 0.8, floor: 0.8, dmg: 1 / 5 } // repasos: mismo 80 % de siempre
};
export const TIMING = { perfect: 1.25, good: 1.1, poor: 1.0, none: 1.0, half: 0.5 };
export const BAR_PERIOD = 1400; // ms de ida y vuelta del cursor
export const BAR_ZONES = { perfect: 0.07, good: 0.22 }; // distancia al centro (0..0,5)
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
// Daño efectivo de un golpe: nunca por debajo del ataque base del mundo (principio 2).
export const hitDamage = (st, mult) => Math.round(Math.max(st.base, st.rawAtk) * mult);
export const enemyAttack = (rank, lv) => Math.round(baseHp(lv) * RANKS[rank].dmg);
// Cada punto de defensa quita un 5 % del daño, con un máximo del 40 %.
export const defCut = def => Math.min(0.4, 0.05 * (def || 0));

export function newBattle({ n, rank, lv, stats: ps }) {
  const R = RANKS[rank];
  const ehp = Math.max(1, Math.round(R.r * n * baseAtk(lv)));
  return {
    n, rank, lv, idx: 0, hits: 0, near: 0, wrong: 0, unknown: 0, dmg: 0,
    ehp, php: ps.hp, phpMax: ps.hp, atkE: enemyAttack(rank, lv),
    floorHits: Math.ceil(R.floor * n - 1e-9), needHits: Math.ceil(R.r * n - 1e-9),
    ko: false, dead: false, over: false, result: null
  };
}
export const enemyLeft = b => (b.dmg >= b.ehp ? (b.hits >= b.floorHits ? 0 : 1) : b.ehp - b.dmg);

// kind: 'ok' | 'near' | 'wrong' | 'unknown'. mult: multiplicador de la barra (solo en 'ok').
// Devuelve el evento para animarlo. No avanza el turno: eso lo hace next().
export function resolve(b, ps, kind, mult = TIMING.good) {
  const ev = { kind, dmg: 0, hurt: 0, ko: false, dead: false };
  if (kind === 'ok' || kind === 'near') {
    if (kind === 'ok') b.hits++; else b.near++;
    ev.dmg = hitDamage(ps, kind === 'ok' ? mult : TIMING.half);
    b.dmg += ev.dmg;
    if (!b.ko && enemyLeft(b) === 0) { b.ko = true; ev.ko = true; }
  } else {
    if (kind === 'unknown') b.unknown++; else b.wrong++;
    if (!b.ko) { // un enemigo KO ya no ataca: los ejercicios restantes son «remate»
      const raw = kind === 'unknown' ? Math.ceil(b.atkE / 2) : b.atkE;
      ev.hurt = Math.max(1, Math.round(raw * (1 - defCut(ps.def))));
      b.php = Math.max(0, b.php - ev.hurt);
      if (b.php === 0) { b.dead = true; ev.dead = true; }
    }
  }
  return ev;
}
// Deshace el daño recibido si la IA valida después una traducción que parecía mal.
export function overturn(b, ps, ev, mult = TIMING.good) {
  if (ev.kind !== 'wrong') return null;
  b.wrong--; b.php = Math.min(b.phpMax, b.php + ev.hurt); b.dead = b.php === 0;
  return resolve(b, ps, 'ok', mult);
}
export function next(b) { b.idx++; if (b.idx >= b.n || b.dead) finish(b); return b; }
export function finish(b) {
  b.over = true;
  b.result = b.dead ? 'dead' : b.ko ? 'win' : b.rank === 'boss' || b.rank === 'review' ? 'resist' : 'flee';
  return b.result;
}

// Barra de tiempo: posición 0..1 en función del tiempo (onda triangular) y su calificación.
export const barPos = (ms, period = BAR_PERIOD) => { const t = ((ms % period) + period) % period / period; return t < 0.5 ? t * 2 : 2 - t * 2; };
export function grade(pos) {
  const d = Math.abs(pos - 0.5);
  return d <= BAR_ZONES.perfect ? 'perfect' : d <= BAR_ZONES.good ? 'good' : 'poor';
}

// Colores del personaje con el equipo puesto (casco → pelo, armadura → camiseta y mochila).
export function heroPal(rpg, gear) {
  const have = new Set(owned(rpg, gear).map(g => g.id)), pal = {};
  const h = gear.find(g => g.id === rpg?.eq?.casco && have.has(g.id)), a = gear.find(g => g.id === rpg?.eq?.armadura && have.has(g.id));
  if (h) pal.H = h.pal.A || h.pal.M || h.pal.Y;
  if (a) { pal.W = a.pal.M; pal.P = a.pal.m; }
  return Object.keys(pal).length ? pal : null;
}

// Mínimo de aciertos (en %) con el que se puede ganar, según equipo y reflejos: para el informe y las pruebas.
export function minAccuracy(n, rank, lv, ps, mult) {
  for (let h = 0; h <= n; h++) {
    const b = newBattle({ n, rank, lv, stats: ps });
    for (let i = 0; i < h; i++) resolve(b, ps, 'ok', mult);
    if (b.ko) return h / n;
  }
  return null;
}
