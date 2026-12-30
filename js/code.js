// code.js — Códigos de progreso al estilo de las «contraseñas» de los videojuegos clásicos.
// El código guarda lo esencial del avance (módulos superados, módulo y paso en curso, nivel de partida,
// fecha de inicio, horas estudiadas y, desde la v2, victorias, equipo y ajustes del combate)
// con una suma de control para detectar errores al copiarlo.
// No guarda el calendario de cada tarjeta ni el historial de errores: al restaurar se reprograman repasos.
import { addDays, diffDays } from './engine.js';

// ORDEN CONGELADO para la versión 1: no reordenar ni borrar. Los módulos nuevos se añaden al final
// (hasta 63 caben en el formato actual; más exigiría una versión 2 del código).
export const MODULE_ORDER_V1 = ['a0-pron', 'a0-saluti', 'a1-essere', 'a1-avere', 'a1-artdet', 'a1-artind', 'a1-are', 'a1-ere-ire', 'a1-irregolari', 'a1-aggettivi', 'a1-riflessivi', 'a1-modali', 'a1-prep', 'a1-prepart', 'a1-domande', 'a1-esame', 'a2-pp', 'a2-pp-essere', 'a2-imperfetto', 'a2-pp-imp', 'a2-futuro', 'a2-condizionale', 'a2-pron-dir', 'a2-pron-ind', 'a2-ci-ne', 'a2-comparativi', 'a2-imperativo', 'a2-connettivi', 'a2-esame', 'b1-trapassato', 'b1-futuro-ant', 'b1-cond-passato', 'b1-cong-pres', 'b1-cong-pass', 'b1-ipotetico', 'b1-combinati', 'b1-relativi', 'b1-passiva', 'b1-gerundio', 'b1-indiretto', 'b1-impersonali', 'b1-argomentare', 'b1-esame'];

// Base 32 de Crockford: sin I, L, O ni U para evitar confusiones al escribirlo a mano.
const ALPHA = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const EPOCH = '2026-01-01';
const LEVELS = [null, 'A0', 'A1', 'A2', 'B1'];
const VERSION = 2; // v2 = v1 + victorias por mundo, equipo puesto y ajustes del combate. Se siguen leyendo los v1.
// ORDEN CONGELADO del equipo para la versión 2 (índice + 1; 0 = nada puesto).
export const GEAR_ORDER_V2 = {
  arma: ['a0-bastone', 'a0-spada', 'a1-scimitarra', 'a1-lancia', 'a2-spada', 'a2-martello', 'b1-spada', 'b1-martello'],
  casco: ['a0-cappello', 'a0-elmo', 'a1-turbante', 'a1-elmo', 'a2-berretto', 'a2-elmo', 'b1-elmo', 'b1-corona'],
  armadura: ['a0-gilet', 'a0-corazza', 'a1-tunica', 'a1-corazza', 'a2-mantello', 'a2-armatura', 'b1-cotta', 'b1-armatura']
};
const WORLDS = ['A0', 'A1', 'A2', 'B1'];
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(v || 0)));

function put(bits, v, n) { return bits + clamp(v, 0, 2 ** n - 1).toString(2).padStart(n, '0'); }
function checksum(bits) { // 10 bits (FNV-1a sobre los bits)
  let h = 2166136261;
  for (const c of bits) h = Math.imul(h ^ (c === '1' ? 0x9e : 0x3c), 16777619);
  return (h >>> 0) % 1024;
}

// p: {startDate, diag, done: [moduleId], current: {id, phase} | null, minutes, rpg?: {wins, eq, nobar, fast}}
// version: 2 por defecto; 1 solo para pruebas de compatibilidad.
export function encodeProgress(p, version = VERSION) {
  const done = new Set(p.done || []);
  let b = '';
  b = put(b, version, 4);
  b = put(b, diffDays(EPOCH, p.startDate || EPOCH), 13);
  b = put(b, Math.max(0, LEVELS.indexOf(p.diag ?? null)), 3);
  const ci = p.current ? MODULE_ORDER_V1.indexOf(p.current.id) + 1 : 0;
  b = put(b, ci, 6);
  b = put(b, ci ? p.current.phase : 0, 3);
  b = put(b, (p.minutes || 0) / 15, 12);
  const mask = MODULE_ORDER_V1.map(id => (done.has(id) ? '1' : '0')).join('');
  const n = mask.lastIndexOf('1') + 1;
  b = put(b, n, 6) + mask.slice(0, n);
  if (version >= 2) {
    const r = p.rpg || {};
    for (const lv of WORLDS) b = put(b, Math.min(7, r.wins?.[lv] || 0), 3);
    for (const slot of ['arma', 'casco', 'armadura']) b = put(b, GEAR_ORDER_V2[slot].indexOf(r.eq?.[slot] ?? '') + 1, 4);
    b = put(b, r.nobar ? 1 : 0, 1); b = put(b, r.fast ? 1 : 0, 1);
  }
  b = put(b, checksum(b), 10);
  while (b.length % 5) b += '0';
  let s = '';
  for (let i = 0; i < b.length; i += 5) s += ALPHA[parseInt(b.slice(i, i + 5), 2)];
  return s.match(/.{1,4}/g).join('-');
}

export const normalizeCode = raw => String(raw ?? '').toUpperCase().replace(/[\s\-_.]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');

export function decodeProgress(raw) {
  const c = normalizeCode(raw);
  if (!c) return { ok: false, error: 'Escribe tu código de progreso.' };
  if (/[^0-9A-HJKMNP-TV-Z]/.test(c)) return { ok: false, error: 'El código tiene caracteres que no existen en ningún código (por ejemplo, la U).' };
  const b = [...c].map(ch => ALPHA.indexOf(ch).toString(2).padStart(5, '0')).join('');
  let i = 0;
  const take = n => { if (i + n > b.length) throw new Error('short'); const v = parseInt(b.slice(i, i + n), 2); i += n; return v; };
  try {
    const ver = take(4);
    if (ver !== 1 && ver !== 2) return { ok: false, error: 'El código no es válido: comprueba que lo has copiado bien.' };
    const days = take(13), lv = take(3), ci = take(6), ph = take(3), q = take(12), n = take(6);
    if (n > MODULE_ORDER_V1.length || i + n > b.length) throw new Error('mask');
    const mask = b.slice(i, i + n); i += n;
    let rpg = null;
    if (ver === 2) {
      const wins = {}; for (const lv of WORLDS) { const w = take(3); if (w) wins[lv] = w; }
      const eq = {}; for (const slot of ['arma', 'casco', 'armadura']) { const k = take(4); if (k > GEAR_ORDER_V2[slot].length) throw new Error('eq'); eq[slot] = k ? GEAR_ORDER_V2[slot][k - 1] : null; }
      rpg = { wins, eq, nobar: !!take(1), fast: !!take(1) };
    }
    const payload = b.slice(0, i), sum = take(10), rest = b.slice(i);
    if (sum !== checksum(payload) || rest.length >= 5 || rest.includes('1') || lv >= LEVELS.length || ci > MODULE_ORDER_V1.length) return { ok: false, error: 'El código no es válido: comprueba que lo has copiado bien.' };
    return {
      ok: true,
      startDate: addDays(EPOCH, days),
      diag: LEVELS[lv],
      current: ci ? { id: MODULE_ORDER_V1[ci - 1], phase: ph } : null,
      minutes: q * 15,
      done: MODULE_ORDER_V1.filter((_, k) => mask[k] === '1'),
      rpg, version: ver
    };
  } catch { return { ok: false, error: 'El código está incompleto: falta algún carácter.' }; }
}
