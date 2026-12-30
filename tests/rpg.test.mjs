// Pruebas del combate: garantías de equilibrio y tabla de «aciertos mínimos para ganar».
import { readFileSync } from 'node:fs';
import * as R from '../js/rpg.js';

const data = JSON.parse(readFileSync(new URL('../data/rpg.json', import.meta.url)));
const gear = data.gear, fails = [], ok = (c, m) => { if (!c) fails.push(m); };
const LV = ['A0', 'A1', 'A2', 'B1'];

// Datos
for (const lv of LV) {
  const g = gear.filter(x => x.lv === lv);
  ok(g.length === 6, `${lv}: 6 piezas`);
  for (const s of R.SLOTS) ok(g.filter(x => x.slot === s).length === 2, `${lv}: 2 piezas de ${s}`);
  for (const rank of ['common', 'elite', 'boss']) { const e = data.enemies[lv]?.[rank]; ok(e && e.name && e.es && e.taunts?.length >= 2, `${lv}: enemigo ${rank}`); }
}
ok(new Set(gear.map(g => g.id)).size === gear.length, 'ids de equipo únicos');

// Equipos de prueba por mundo: sin nada, la mitad (piezas comunes) y todo (piezas raras).
const kit = (lv, k) => { const g = gear.filter(x => x.lv === lv), rpg = { wins: { [lv]: k === 'none' ? 0 : 6 }, eq: {} }; if (k !== 'none') for (const s of R.SLOTS) rpg.eq[s] = g.filter(x => x.slot === s)[k === 'mid' ? 0 : 1].id; return rpg; };
const table = [];
for (const lv of LV) for (const rank of ['common', 'elite', 'boss', 'review']) for (const n of rank === 'review' ? [5] : rank === 'boss' ? [10] : [6, 8]) {
  const row = { lv, rank, n };
  for (const k of ['none', 'mid', 'best']) {
    const ps = R.stats(kit(lv, k), gear, lv);
    const bar = R.minAccuracy(n, rank, lv, ps, R.TIMING.none), perf = R.minAccuracy(n, rank, lv, ps, R.TIMING.perfect);
    row[k] = `${Math.round(bar * 100)}%/${Math.round(perf * 100)}%`;
    // Garantía 2: el porcentaje nominal gana siempre, sin barra y sin equipo.
    ok(bar <= Math.ceil(R.RANKS[rank].r * n - 1e-9) / n + 1e-9, `${lv} ${rank} n=${n} ${k}: el nominal no basta (${bar})`);
    // Garantía 3: nunca se gana por debajo del suelo.
    ok(perf >= Math.ceil(R.RANKS[rank].floor * n - 1e-9) / n - 1e-9, `${lv} ${rank} n=${n} ${k}: se gana por debajo del suelo (${perf})`);
  }
  table.push(row);
}
console.table(table);

// Supervivencia: fallos seguidos hasta caer, sin equipo y con el mejor equipo.
const surv = [];
for (const lv of LV) for (const rank of ['common', 'elite', 'boss']) {
  const row = { lv, rank };
  for (const k of ['none', 'best']) {
    const ps = R.stats(kit(lv, k), gear, lv), b = R.newBattle({ n: 30, rank, lv, stats: ps });
    let f = 0; while (!b.dead && f < 30) { R.resolve(b, ps, 'wrong'); f++; }
    row[k] = f;
    if (k === 'none') ok(f >= (rank === 'boss' ? 4 : rank === 'elite' ? 5 : 6), `${lv} ${rank}: se cae demasiado pronto (${f} fallos)`);
  }
  surv.push(row);
}
console.log('Fallos hasta caer (sin equipo / mejor equipo):'); console.table(surv);

// Reglas de turno
{
  const ps = R.stats(R.emptyRpg(), gear, 'A0'), b = R.newBattle({ n: 10, rank: 'boss', lv: 'A0', stats: ps });
  ok(b.ehp === 80 && b.floorHits === 7 && b.needHits === 8, 'jefe A0 de 10 ítems: 80 PV, suelo 7, nominal 8');
  const e1 = R.resolve(b, ps, 'near'); ok(e1.dmg === 5 && b.hits === 0 && b.php === b.phpMax, '«casi» = medio golpe sin daño recibido');
  const e2 = R.resolve(b, ps, 'unknown'); ok(e2.hurt === Math.ceil(b.atkE / 2), '«No lo sé» = medio daño');
  const e3 = R.resolve(b, ps, 'wrong'); const back = R.overturn(b, ps, e3); ok(back && b.wrong === 0 && b.hits === 1 && b.php === b.phpMax - e2.hurt, 'la IA puede deshacer un fallo');
  for (let i = 0; i < 6; i++) R.resolve(b, ps, 'ok', R.TIMING.perfect);
  ok(b.hits === 7 && b.ko, 'KO al llegar al suelo con golpes perfectos');
  const hpBefore = b.php; R.resolve(b, ps, 'wrong'); ok(b.php === hpBefore, 'un enemigo KO ya no ataca (remate)');
  b.idx = 9; R.next(b); ok(b.over && b.result === 'win', 'victoria al terminar');
  const c = R.newBattle({ n: 6, rank: 'common', lv: 'A0', stats: ps }); for (let i = 0; i < 6; i++) { R.resolve(c, ps, 'wrong'); R.next(c); if (c.over) break; }
  ok(c.result === 'dead', 'seis fallos contra un común sin equipo: caes');
  const d = R.newBattle({ n: 6, rank: 'common', lv: 'A0', stats: ps }); for (let i = 0; i < 6; i++) { R.resolve(d, ps, i < 2 ? 'ok' : 'wrong'); R.next(d); }
  ok(d.result === 'flee' || d.result === 'dead', 'un común que sobrevive huye');
}
// Botín fijo y paleta del personaje
{
  const rpg = R.emptyRpg();
  ok(R.nextLoot(rpg, gear, 'A0').id === 'a0-bastone', 'primera victoria en A0: el bastón');
  rpg.wins.A0 = 6; ok(R.nextLoot(rpg, gear, 'A0') === null && R.owned(rpg, gear).length === 6, 'seis victorias: todo el equipo de A0');
  rpg.eq = { arma: 'a0-spada', casco: 'a0-elmo', armadura: 'a0-corazza' };
  const ps = R.stats(rpg, gear, 'A0'); ok(ps.atk === 13 && ps.hp === 37 && ps.def === 2, `stats A0 con lo mejor: ${JSON.stringify(ps)}`);
  ok(R.stats(rpg, gear, 'A1').atk === 14, 'el equipo de A0 no ayuda a atacar en A1');
  const pal = R.heroPal(rpg, gear); ok(pal && pal.H && pal.W, 'el equipo cambia los colores del personaje');
  rpg.eq.arma = 'b1-martello'; ok(R.stats(rpg, gear, 'A0').atk === 10, 'no se puede usar lo que no tienes');
}
// Barra
ok(R.grade(R.barPos(R.BAR_PERIOD / 4)) === 'perfect', 'centro de la barra = perfecto');
ok(R.grade(R.barPos(0)) === 'poor', 'extremo de la barra = flojo');

fails.forEach(f => console.log(' -', f));
console.log(fails.length ? `${fails.length} FALLOS` : 'ALL RPG TESTS PASSED');
process.exit(fails.length ? 1 : 0);
