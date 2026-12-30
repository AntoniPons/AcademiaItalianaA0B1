import { encodeProgress, decodeProgress, MODULE_ORDER_V1, GEAR_ORDER_V2 } from '../js/code.js';
import fs from 'fs';
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } };
const cur = JSON.parse(fs.readFileSync(new URL('../data/curriculum.json', import.meta.url)));
ok(JSON.stringify(cur.modules.map(m => m.id).slice(0, MODULE_ORDER_V1.length)) === JSON.stringify(MODULE_ORDER_V1), 'el orden congelado coincide con el currículo');
// ida y vuelta
let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31;
const lens = new Set();
for (let t = 0; t < 2000; t++) {
  const done = MODULE_ORDER_V1.filter(() => rnd() < rnd());
  const p = { startDate: `2027-0${1 + Math.floor(rnd() * 9)}-1${Math.floor(rnd() * 9)}`, diag: [null, 'A0', 'A1', 'A2', 'B1'][Math.floor(rnd() * 5)], done, current: rnd() < .5 ? { id: MODULE_ORDER_V1[Math.floor(rnd() * 43)], phase: Math.floor(rnd() * 8) } : null, minutes: Math.floor(rnd() * 4000) * 15 };
  const pick = slot => (rnd() < 0.3 ? null : GEAR_ORDER_V2[slot][Math.floor(rnd() * 8)]);
  p.rpg = { wins: Object.fromEntries(['A0', 'A1', 'A2', 'B1'].map(lv => [lv, Math.floor(rnd() * 8)]).filter(([, w]) => w)), eq: { arma: pick('arma'), casco: pick('casco'), armadura: pick('armadura') }, nobar: rnd() < 0.5, fast: rnd() < 0.5 };
  const code = encodeProgress(p), d = decodeProgress(code); lens.add(code.length);
  ok(d.ok && d.version === 2 && d.startDate === p.startDate && d.diag === p.diag && JSON.stringify(d.done) === JSON.stringify(done) && d.minutes === p.minutes && JSON.stringify(d.current) === JSON.stringify(p.current), 'roundtrip ' + code + ' ' + JSON.stringify(d));
  ok(JSON.stringify(d.rpg) === JSON.stringify(p.rpg), 'roundtrip rpg ' + JSON.stringify(d.rpg) + ' vs ' + JSON.stringify(p.rpg));
  // los códigos de la versión 1 siguen funcionando
  const c1 = encodeProgress(p, 1), d1 = decodeProgress(c1);
  ok(d1.ok && d1.version === 1 && d1.rpg === null && JSON.stringify(d1.done) === JSON.stringify(done), 'v1 sigue leyéndose ' + c1);
}
ok(decodeProgress('22TR-0000-0FBW').ok, 'un código v1 real de la versión anterior se lee');
// longitudes
const beg = encodeProgress({ startDate: '2026-12-30', diag: 'A0', done: ['a0-pron'], current: { id: 'a0-saluti', phase: 2 }, minutes: 90 });
const all = encodeProgress({ startDate: '2026-12-30', diag: 'A1', done: MODULE_ORDER_V1, current: null, minutes: 15000 });
console.log('principiante:', beg, '· todo superado:', all, '· longitudes:', [...lens].sort());
// tolerancia a escritura
ok(decodeProgress(beg.toLowerCase().replace(/-/g, ' ')).ok, 'minúsculas y espacios');
ok(decodeProgress(beg.replace(/0/g, 'O')).ok, 'O por 0');
// detección de errores: un carácter cambiado
let caught = 0, total = 0; const A = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
for (let i = 0; i < all.length; i++) { if (all[i] === '-') continue; for (const ch of A) { if (ch === all[i]) continue; total++; if (!decodeProgress(all.slice(0, i) + ch + all.slice(i + 1)).ok) caught++; } }
console.log(`errores de un carácter detectados: ${caught}/${total} (${(caught / total * 100).toFixed(1)} %)`);
ok(caught / total > 0.99, 'detección');
ok(!decodeProgress(all.slice(0, -2)).ok, 'código cortado');
ok(!decodeProgress('HOLA-MUNDO').ok && !decodeProgress('').ok && !decodeProgress('UUUU').ok, 'basura');
console.log(fails ? fails + ' FAILURES' : 'ALL CODE TESTS PASSED');
