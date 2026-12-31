// Pruebas del combate: el 80 % para derribar sin «inmunidad», daño creciente por nivel y tabla de duración.
import { readFileSync } from 'node:fs';
import * as R from '../js/rpg.js';

const data = JSON.parse(readFileSync(new URL('../data/rpg.json', import.meta.url)));
const gear = data.gear, fails = [], ok = (c, m) => { if (!c) fails.push(m); };
const LV = ['A0', 'A1', 'A2', 'B1'], RK = ['common', 'elite', 'boss'];

// Datos
for (const lv of LV) {
  const g = gear.filter(x => x.lv === lv);
  ok(g.length === 6, `${lv}: 6 piezas`);
  for (const s of R.SLOTS) ok(g.filter(x => x.slot === s).length === 2, `${lv}: 2 piezas de ${s}`);
  for (const rank of RK) { const e = data.enemies[lv]?.[rank]; ok(e && e.name && e.es && e.taunts?.length >= 2, `${lv}: enemigo ${rank}`); }
}
ok(new Set(gear.map(g => g.id)).size === gear.length, 'ids de equipo únicos');

const kit = (lv, k) => { const g = gear.filter(x => x.lv === lv), rpg = { wins: { [lv]: k === 'none' ? 0 : 6 }, eq: {} }; if (k !== 'none') for (const s of R.SLOTS) rpg.eq[s] = g.filter(x => x.slot === s)[k === 'mid' ? 0 : 1].id; return rpg; };
const P = s => [...s].map(c => ({ R: 'ok', W: 'wrong', N: 'near', U: 'unknown' }[c]));

// 1. El daño de los enemigos sube con el nivel (mundo) y con el rango.
const dmg = {};
for (const rank of RK) {
  dmg[rank] = LV.map(lv => R.enemyAttack(rank, lv));
  for (let i = 1; i < 4; i++) ok(dmg[rank][i] > dmg[rank][i - 1], `${rank}: el daño no sube de ${LV[i - 1]} a ${LV[i]} (${dmg[rank]})`);
}
for (let i = 0; i < 4; i++) ok(dmg.common[i] <= dmg.elite[i] && dmg.elite[i] <= dmg.boss[i], `${LV[i]}: común ≤ élite ≤ jefe`);
console.log('Daño por fallo sin defensa (A0, A1, A2, B1):', dmg);

// 2. Reglas de victoria y derrota, en todos los mundos y rangos, con y sin equipo.
const table = [];
for (const lv of LV) for (const rank of [...RK, 'review']) {
  const row = { lv, rank };
  for (const k of ['none', 'best']) {
    const ps = R.stats(kit(lv, k), gear, lv);
    const perfect = R.simulate(rank, lv, ps, P('R'));
    ok(perfect.result === 'win', `${lv} ${rank} ${k}: acertarlo todo gana`);
    const p80 = R.simulate(rank, lv, ps, P('RRRRW'));
    ok(p80.result === 'win', `${lv} ${rank} ${k}: un 80 % constante gana (${p80.result})`);
    const p75 = R.simulate(rank, lv, ps, P('WRRR'));
    ok(p75.result === 'dead', `${lv} ${rank} ${k}: un 75 % constante no gana (${p75.result})`);
    const p80w = R.simulate(rank, lv, ps, P('RRRRW'));
    let misses = 0; while (misses < 40 && R.simulate(rank, lv, ps, [...Array(misses + 1).fill('wrong'), ...Array(400).fill('ok')]).result !== 'dead') misses++;
    row[k] = `${perfect.turn + 1} turnos sin fallos (${p80w.turn + 1} con un 80 %) · cae al ${misses + 1}.º fallo seguido`;
  }
  table.push(row);
}
console.log('Duración con todo bien y fallos que te tumban (sin equipo / con lo mejor):'); console.table(table);

// 3. Fallos hasta caer sin equipo = tabla «die».
for (const lv of LV) for (const rank of RK) {
  const ps = R.stats(kit(lv, 'none'), gear, lv), b = R.newBattle({ rank, lv, stats: ps });
  let f = 0; while (!b.over && f < 40) { R.resolve(b, ps, 'wrong'); f++; }
  ok(f === R.RANKS[rank].die[R.tierOf(lv)], `${lv} ${rank}: cae en ${f} fallos (esperado ${R.RANKS[rank].die[R.tierOf(lv)]})`);
}

// 4. Turnos sueltos
{
  const ps = R.stats(R.emptyRpg(), gear, 'A0'), b = R.newBattle({ rank: 'boss', lv: 'A0', stats: ps });
  ok(b.ehp === 80 && b.php === 30 && b.atkE === 8, `jefe A0: 80 PV, te quita 8 (${b.ehp}, ${b.atkE})`);
  const e1 = R.resolve(b, ps, 'near'); ok(e1.dmg === 5 && b.php === 30 && R.accuracy(b) === 1, '«casi» = medio golpe, sin daño recibido, cuenta como acierto');
  const e2 = R.resolve(b, ps, 'unknown'); ok(e2.hurt === 4, '«No lo sé» = medio daño');
  const e3 = R.resolve(b, ps, 'wrong'); const back = R.overturn(b, ps, e3); ok(back && b.wrong === 0 && b.hits === 1 && b.php === 26, 'la IA puede deshacer un fallo');
  // Sin «inmunidad»: dos fallos al principio curan al enemigo (+30) y luego cada acierto le quita vida hasta caer.
  const h = R.newBattle({ rank: 'common', lv: 'A0', stats: ps });
  const m1 = R.resolve(h, ps, 'wrong'); ok(m1.heal === 0 && R.enemyLeft(h) === 50, `un fallo dentro del margen no cura (${m1.heal})`);
  const m2 = R.resolve(h, ps, 'wrong'); ok(m2.heal === 30 && R.enemyLeft(h) === 80 && R.enemyMax(h) === 80, `bajar del 80 % cura al enemigo lo que tendrás que recuperar (+${m2.heal}, ${R.enemyLeft(h)}/${R.enemyMax(h)})`);
  let last = R.enemyLeft(h), steady = true, n = 0;
  while (!h.over && n < 20) { const e = R.resolve(h, ps, 'ok'); n++; const now = R.enemyLeft(h); if (!(now < last) || e.dmg !== last - now) steady = false; last = now; }
  ok(steady && h.result === 'win' && n === 8 && R.accuracy(h) >= 0.8, `cada acierto le quita vida y cae justo al llegar al 80 % (${n} aciertos, ${R.accuracy(h).toFixed(2)})`);
  // Nunca cae por debajo del 80 %, y ningún acierto deja la barra igual (secuencias al azar)
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let floorOk = true, noFreeze = true;
  for (let t = 0; t < 3000; t++) {
    const lv = LV[t % 4], rank = [...RK, 'review'][t % 4], kp = R.stats(kit(lv, ['none', 'mid', 'best'][t % 3]), gear, lv), b = R.newBattle({ rank, lv, stats: kp, lethal: t % 2 === 0 });
    const pr = 0.55 + rnd() * 0.45;
    for (let i = 0; i < 200 && !b.over; i++) { const k = rnd() < pr ? (rnd() < 0.1 ? 'near' : 'ok') : (rnd() < 0.2 ? 'unknown' : 'wrong'); const before = R.enemyLeft(b); R.resolve(b, kp, k); if ((k === 'ok' || k === 'near') && R.enemyLeft(b) >= before) noFreeze = false; R.next(b); }
    if (b.result === 'win' && R.accuracy(b) < 0.8 - 1e-9) floorOk = false;
  }
  ok(floorOk, 'en 3000 combates al azar, nadie derriba al enemigo por debajo del 80 %');
  ok(noFreeze, 'en 3000 combates al azar, todos los aciertos bajan la vida del enemigo');
  const f = R.simulate('common', 'A0', ps, P('W'), false); ok(f.result === 'faint' && !f.dead, 'en la palestra no se muere: se desmaya sin perder nada');
  ok(R.resolve(f, ps, 'ok').dmg === 0, 'un combate terminado no cambia');
  const w = R.simulate('common', 'A0', ps, P('R')); ok(w.result === 'win' && w.turn + 1 === 5, `sin fallos, el común A0 cae en 5 turnos y el combate termina (${w.turn + 1})`);
}
// 5. Botín fijo, equipo y paleta del personaje
{
  const rpg = R.emptyRpg();
  ok(R.nextLoot(rpg, gear, 'A0').id === 'a0-bastone', 'primera victoria en A0: el bastón');
  rpg.wins.A0 = 6; ok(R.nextLoot(rpg, gear, 'A0') === null && R.owned(rpg, gear).length === 6, 'seis victorias: todo el equipo de A0');
  rpg.eq = { arma: 'a0-spada', casco: 'a0-elmo', armadura: 'a0-corazza' };
  const ps = R.stats(rpg, gear, 'A0'); ok(ps.atk === 13 && ps.hp === 37 && ps.def === 2, `stats A0 con lo mejor: ${JSON.stringify(ps)}`);
  ok(R.stats(rpg, gear, 'A1').atk === 14, 'el equipo de A0 no ayuda a atacar en A1');
  ok(R.heroPal(rpg, gear)?.H, 'el equipo cambia los colores del personaje');
  rpg.eq.arma = 'b1-martello'; ok(R.stats(rpg, gear, 'A0').atk === 10, 'no se puede usar lo que no tienes');
}
// 6. Minidiálogos: cada enemigo tiene sus frases para cada momento del combate
for (const lv of LV) for (const rank of RK) {
  const t = data.enemies[lv][rank].talk || {};
  for (const ev of ['half', 'streak', 'heal', 'low', 'last', 'ko']) ok(t[ev]?.it && t[ev]?.es, `${lv} ${rank}: frase «${ev}»`);
}
for (const lv of LV) for (const ev of ['half', 'streak', 'heal', 'low', 'last']) ok(data.hero?.[lv]?.[ev]?.it, `${lv}: respuesta del estudiante «${ev}»`);

fails.forEach(f => console.log(' -', f));
console.log(fails.length ? `${fails.length} FALLOS` : 'ALL RPG TESTS PASSED');
process.exit(fails.length ? 1 : 0);
