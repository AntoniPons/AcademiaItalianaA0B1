// engine.js — lógica pedagógica pura: sin DOM, sin red, sin almacenamiento.
// Fechas siempre como 'YYYY-MM-DD' en hora local.

/* ---------- Fechas ---------- */
const pad = n => String(n).padStart(2, '0');
export const fmt = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const today = () => fmt(new Date());
export const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return fmt(d); };
export const diffDays = (a, b) => Math.round((parse(b) - parse(a)) / 864e5); // b − a
export function weekStart(s) { const d = parse(s); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return fmt(d); }
export function isoWeek(s) {
  const d = parse(s), th = new Date(d);
  th.setDate(d.getDate() - ((d.getDay() + 6) % 7) + 3);
  const y = th.getFullYear(), j4 = new Date(y, 0, 4);
  const w = 1 + Math.round(((th - j4) / 864e5 - 3 + ((j4.getDay() + 6) % 7)) / 7);
  return `${y}-W${pad(w)}`;
}
export const DAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export const DAYS_SHORT = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export const human = s => { const d = parse(s); return `${d.getDate()} ${MONTHS[d.getMonth()]}`; };
export const humanY = s => { const d = parse(s); return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`; };

/* ---------- Corrección de respuestas ---------- */
const PUNCT = /[.,;:!?¿¡"«»“”()[\]…—–]/g;
export function norm(s) {
  return String(s ?? '').normalize('NFC').toLowerCase()
    .replace(/[’‘`´]/g, "'").replace(PUNCT, ' ')
    .replace(/\s*'\s*/g, "'").replace(/\s+/g, ' ').trim();
}
const loose = s => norm(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/'/g, '').replace(/\s+/g, '');

export function solution(ex) {
  if (ex.type === 'mc') return ex.options[ex.answer];
  if (ex.type === 'error') return `${ex.wrong} → ${ex.fix}`;
  return ex.answer[0];
}

// val: índice (mc, error) o texto. Devuelve {ok, near}
export function check(ex, val) {
  if (ex.type === 'mc' || ex.type === 'error') return { ok: Number(val) === ex.answer, near: false };
  const v = norm(val);
  if (!v) return { ok: false, near: false };
  if (ex.answer.some(a => norm(a) === v)) return { ok: true, near: false };
  const lv = loose(val);
  return { ok: false, near: ex.answer.some(a => loose(a) === lv) };
}

/* ---------- Repetición espaciada (vocabulario) ---------- */
// grade: 0 otra vez · 1 difícil · 2 bien · 3 fácil
export function srsNext(card, grade, day) {
  const c = { reps: 0, ease: 2.5, interval: 0, lapses: 0, ...card };
  if (grade === 0) { c.lapses++; c.reps = 0; c.interval = 0; c.ease = Math.max(1.3, c.ease - 0.2); }
  else {
    if (grade === 1) { c.interval = c.reps === 0 ? 1 : Math.max(1, Math.round(c.interval * 1.2)); c.ease = Math.max(1.3, c.ease - 0.15); }
    if (grade === 2) c.interval = c.reps === 0 ? 1 : c.reps === 1 ? 3 : Math.round(c.interval * c.ease);
    if (grade === 3) { c.interval = c.reps === 0 ? 3 : Math.round(Math.max(c.interval, 1) * c.ease * 1.3); c.ease += 0.15; }
    c.reps++;
  }
  c.due = addDays(day, c.interval);
  c.state = c.interval >= 21 ? 'mastered' : 'learning';
  c.last = day;
  return c;
}
export const isDue = (card, day) => !!card && card.due <= day;

/* ---------- Repaso espaciado de gramática ---------- */
export const REVIEW_STEPS = [3, 7, 21, 60, 120];
export const reviewAfterPass = (step, day) => ({ step, due: addDays(day, REVIEW_STEPS[Math.min(step, REVIEW_STEPS.length - 1)]) });

/* ---------- Estado de los módulos ---------- */
// C: contenido {modules, lessons}; P: progreso {[moduleId]: doc}
export function moduleStatuses(C, P) {
  const st = {};
  for (const m of C.modules) {
    const p = P[m.id];
    const ready = m.lessons.length > 0 && m.lessons.every(id => C.lessons[id]);
    let s;
    if (p?.needsReview) s = 'review';
    else if (p?.waived || p?.doneAt) s = 'done';
    else if (p && Object.keys(p.lessons || {}).length) s = 'progress';
    else {
      const ok = m.prereq.every(id => st[id] === 'done');
      s = !ok ? 'locked' : ready ? 'available' : 'soon';
    }
    st[m.id] = s;
  }
  return st;
}
export const STATUS_LABEL = { locked: 'Pendiente', available: 'Disponible', progress: 'En curso', done: 'Completado', review: 'Necesita repaso', soon: 'En preparación' };

export function currentModule(C, P) {
  const st = moduleStatuses(C, P);
  const ready = m => m.lessons.length && m.lessons.every(id => C.lessons[id]);
  return C.modules.find(m => st[m.id] === 'progress' && ready(m))
    || C.modules.find(m => st[m.id] === 'review' && ready(m))
    || C.modules.find(m => st[m.id] === 'available' && ready(m))
    || null;
}

// Fase de la lección: 0 intro … 6 consolidación, 7 terminada
export const PHASES = ['Introducción', 'Teoría', 'Ejemplos', 'Vocabulario', 'Práctica guiada', 'Práctica autónoma', 'Consolidación'];
export function lessonState(p, lid) { return p?.lessons?.[lid] || { phase: 0, guided: {}, autonomous: {} }; }
export const ratio = obj => { const v = Object.values(obj || {}); return v.length ? v.filter(Boolean).length / v.length : null; };

export function dueReviews(C, P, day) {
  return C.modules.filter(m => {
    const p = P[m.id];
    return p && m.lessons.length && m.lessons.every(id => C.lessons[id]) && (p.needsReview || (p.review && p.review.due <= day));
  });
}

/* ---------- Errores y puntos débiles ---------- */
export function weakTags(E, day, n = 3) {
  return Object.entries(E || {})
    .filter(([t, e]) => t !== 'otro' && !e.resolved && e.n >= 2 && diffDays(e.last, day) <= 28)
    .concat(Object.entries(E || {}).filter(([t, e]) => t !== 'otro' && e.resolved && e.due && e.due <= day))
    .sort((a, b) => b[1].n - a[1].n).slice(0, n).map(([t]) => t);
}

/* ---------- Estadísticas ---------- */
export function sumWeeks(W, fromDay, toDay) {
  const out = { minutes: 0, ex: {}, sc: {} };
  for (const [k, w] of Object.entries(W)) {
    if (fromDay && w.start < weekStart(fromDay)) continue;
    if (toDay && w.start > toDay) continue;
    out.minutes += Object.values(w.min || {}).reduce((a, b) => a + b, 0);
    for (const [c, [ok, n]] of Object.entries(w.ex || {})) { const t = out.ex[c] || [0, 0]; out.ex[c] = [t[0] + ok, t[1] + n]; }
    for (const [c, [s, n]] of Object.entries(w.sc || {})) { const t = out.sc[c] || [0, 0]; out.sc[c] = [t[0] + s, t[1] + n]; }
  }
  return out;
}
// Competencias: % de aciertos (o nota media ×10) en las últimas `days` jornadas. null = sin datos.
export function competences(W, day, days = 28) {
  const s = sumWeeks(W, addDays(day, -days), null);
  const acc = c => { const t = s.ex[c]; return t && t[1] >= 3 ? t[0] / t[1] : null; };
  const sc = c => { const t = s.sc[c]; return t && t[1] ? t[0] / t[1] / 10 : null; };
  return { grammar: acc('grammar'), vocab: acc('vocab'), listening: acc('listening'), reading: acc('reading'), speaking: sc('speaking'), writing: sc('writing') };
}
export const weekMinutes = w => Object.values(w?.min || {}).reduce((a, b) => a + b, 0);

/* ---------- Planificador semanal ---------- */
const SESSION_DEF = [
  { key: 's1', type: 'grammar', title: 'Gramática y práctica' },
  { key: 's2', type: 'vocab', title: 'Vocabulario y comprensión' },
  { key: 's3', type: 'listening', title: 'Conversación y escucha' },
  { key: 's4', type: 'review', title: 'Consolidación y evaluación' }
];

// Reparto de los minutos semanales entre las 4 sesiones. Las sesiones reforzadas toman tiempo de las demás
// (mínimo 15 min cada una); el total nunca cambia.
export function sessionMinutes(weekly, comp, vocabDue) {
  const keys = ['s1', 's2', 's3', 's4'];
  const base = Math.max(15, Math.floor(weekly / 4 / 5) * 5);
  const m = Object.fromEntries(keys.map(k => [k, base]));
  let rest = weekly - base * 4;
  for (let i = 0; rest >= 5; i = (i + 1) % 4) { m[keys[i]] += 5; rest -= 5; }
  const boost = { s1: 0, s2: 0, s3: 0, s4: 0 }, reasons = [], why = [];
  if (comp.grammar != null && comp.grammar < 0.7) { boost.s1 += 5; boost.s4 += 5; reasons.push(`gramática al ${Math.round(comp.grammar * 100)} % (objetivo 70 %): +5 min en las sesiones 1 y 4`); }
  if (comp.listening != null && comp.listening < 0.7) { boost.s3 += 10; reasons.push(`escucha al ${Math.round(comp.listening * 100)} %: +10 min en la sesión 3`); }
  if (vocabDue > 40) { boost.s2 += 10; reasons.push(`${vocabDue} tarjetas pendientes: +10 min en la sesión 2`); }
  const extra = keys.reduce((a, k) => a + boost[k], 0);
  if (extra) {
    const donors = keys.filter(k => !boost[k]);
    let got = 0; const taken = {};
    for (let g = 0; got < extra && g < 50; g++) {
      const d = donors.filter(k => m[k] - 5 >= 15).sort((a, b) => m[b] - m[a])[0];
      if (!d) break;
      m[d] -= 5; got += 5; taken[d] = (taken[d] || 0) + 5;
    }
    let left = got;
    for (const k of keys) { const add = Math.min(boost[k], left); m[k] += add; left -= add; }
    if (got === extra) why.push(`Refuerzo: ${reasons.join('; ')}. Tiempo tomado de ${Object.entries(taken).map(([k, v]) => `la sesión ${k.slice(1)} (−${v} min)`).join(' y ')}.`);
    else if (got > 0) why.push(`Refuerzo parcial (${reasons.join('; ')}): no hay más margen sin bajar ninguna sesión de 15 min.`);
    else why.push(`Áreas por reforzar: ${reasons.join('; ')}. No hay margen para cambiar el reparto, así que el refuerzo se hace dentro de cada sesión.`);
  }
  if (!why.length) why.push('Reparto equilibrado: tus resultados aún no aconsejan reforzar ninguna área.');
  return { m, why };
}

// S: {profile, progress, vocab, weeks, errors}; C: contenido; day: hoy
export function planWeek(S, C, day, aiOK) {
  const prof = S.profile, wk = isoWeek(day), start = weekStart(day);
  const W = S.weeks[wk] || {};
  const comp = competences(S.weeks, day, 21);
  const dueWords = Object.values(S.vocab).filter(c => isDue(c, day)).length;
  const { m, why } = sessionMinutes(prof.weeklyMin || 120, comp, dueWords);
  const cur = currentModule(C, S.progress);
  const L = cur ? C.lessons[cur.lessons[0]] : null;
  const ls = cur && L ? lessonState(S.progress[cur.id], L.id) : null;
  const reviews = dueReviews(C, S.progress, day);
  const weak = weakTags(S.errors, day);
  const newWords = L ? L.vocab.concat(L.listening.vocab).filter(id => !S.vocab[id]).length : 0;
  const listenMod = C.modules.find(mm => { const l = mm.lessons[0] && C.lessons[mm.lessons[0]]; const p = S.progress[mm.id]; return l && p && Object.keys(p.lessons || {}).length && !p.lessons[l.id]?.listening; }) || cur;
  const scen = C.scenarios.filter(s => ['done', 'progress', 'review'].includes(moduleStatuses(C, S.progress)[s.after])).pop() || C.scenarios[0];

  // Fechas: día elegido, salvo que se haya recolocado. En la primera semana, lo anterior al alta se reparte en los días que quedan.
  const dates = SESSION_DEF.map((d, i) => W.move?.[d.key] || addDays(start, (((prof.days || [1, 3, 5, 0])[i]) + 6) % 7));
  if (prof.startDate && weekStart(prof.startDate) === start) {
    const early = SESSION_DEF.map((d, i) => i).filter(i => !W.move?.[SESSION_DEF[i].key] && !W.sessions?.[SESSION_DEF[i].key]?.done && dates[i] < prof.startDate);
    if (early.length) {
      const avail = []; for (let x = prof.startDate; x <= addDays(start, 6); x = addDays(x, 1)) avail.push(x);
      const busy = new Set(dates.filter((_, i) => !early.includes(i)));
      const free = avail.filter(x => !busy.has(x));
      early.forEach((i, j) => { dates[i] = free[j] || avail[Math.min(avail.length - 1, Math.floor(j * avail.length / early.length))]; });
      dates.sort();
    }
  }
  const sessions = SESSION_DEF.map((d, i) => {
    const date = dates[i];
    const rec = W.sessions?.[d.key];
    const s = { ...d, minutes: m[d.key], date, done: !!rec?.done, spent: rec?.min || 0, acts: [] };
    if (d.type === 'grammar') {
      if (L) {
        const ph = ls.phase >= 6 ? 'repaso de la teoría y la práctica' : `desde «${PHASES[Math.min(ls.phase, 5)]}»`;
        s.objective = L.objectives[0];
        s.contents = L.objectives;
        s.acts.push({ kind: 'lesson', ref: cur.id, label: `${L.title}: ${ph}`, min: m.s1 });
        s.expected = 'Terminar la práctica autónoma con al menos un 70 % de aciertos.';
      } else if (reviews.length) {
        s.objective = 'Consolidar los módulos con repaso pendiente';
        s.contents = reviews.map(r => r.title);
        s.acts.push({ kind: 'reviews', label: 'Repaso espaciado de gramática', min: m.s1 });
        s.expected = 'Superar cada repaso con un 80 %.';
      } else { s.objective = 'No hay lecciones nuevas disponibles todavía'; s.contents = []; s.expected = 'Repasar vocabulario o puntos débiles.'; s.acts.push({ kind: 'srs', label: 'Repaso de vocabulario', min: m.s1 }); }
    }
    if (d.type === 'vocab') {
      s.objective = 'Fijar el vocabulario con recuperación activa';
      s.contents = [`${dueWords} tarjetas para repasar`, `${Math.min(newWords, 15)} palabras nuevas${L ? ' de «' + L.title + '»' : ''}`];
      s.acts.push({ kind: 'srs', label: 'Tarjetas de vocabulario', min: m.s2 });
      s.expected = 'Recordar al menos el 80 % de las tarjetas antes de girarlas.';
    }
    if (d.type === 'listening') {
      const LL = listenMod ? C.lessons[listenMod.lessons[0]] : null;
      s.objective = 'Entender un diálogo y usar lo aprendido en una conversación';
      s.contents = [];
      if (LL) { s.contents.push(`Escucha: «${LL.listening.title}»`); s.acts.push({ kind: 'listening', ref: listenMod.id, label: `Escucha: ${LL.listening.title}`, min: Math.round(m.s3 * 0.4) }); }
      if (aiOK && scen) { s.contents.push(`Conversación: ${scen.title}`); s.acts.push({ kind: 'conversation', ref: scen.id, label: `Conversación: ${scen.title}`, min: Math.round(m.s3 * 0.6) }); }
      s.expected = 'Responder bien las preguntas de comprensión y mantener la conversación sin pasar al español.';
    }
    if (d.type === 'review') {
      s.objective = 'Consolidar antes de avanzar';
      s.contents = [];
      if (L && ls.phase >= 5 && !S.progress[cur.id]?.doneAt) { s.acts.push({ kind: 'consolidation', ref: cur.id, label: `Prueba de consolidación: ${L.title}`, min: 10 }); s.contents.push('Prueba de consolidación'); }
      if (reviews.length) { s.acts.push({ kind: 'reviews', label: `Repaso espaciado (${reviews.length})`, min: 10 }); s.contents.push(`Repaso de ${reviews.map(r => r.title).join(', ')}`); }
      if (weak.length) { s.acts.push({ kind: 'errors', label: 'Puntos débiles', min: 10 }); s.contents.push(`Puntos débiles: ${weak.map(t => C.tags[t]?.label || t).join(', ')}`); }
      const prodMod = L ? cur : null;
      if (aiOK && prodMod && !S.progress[prodMod.id]?.lessons?.[L.id]?.production) { s.acts.push({ kind: 'writing', ref: prodMod.id, label: `Escritura: ${L.title}`, min: 10 }); s.contents.push('Producción escrita corregida'); }
      if (!s.acts.length) s.acts.push({ kind: 'srs', label: 'Repaso de vocabulario', min: m.s4 });
      s.expected = 'Superar la consolidación con un 80 % y corregir tus errores frecuentes.';
    }
    s.status = s.done ? 'done' : date < day ? 'late' : date === day ? 'today' : 'next';
    return s;
  });
  return { week: wk, start, end: addDays(start, 6), sessions, why, comp, dueWords, cur, weak, reviews };
}

// Redistribuye las sesiones no hechas entre los días que quedan de la semana (sin pasar al lunes siguiente).
export function reschedule(plan, day) {
  const pending = plan.sessions.filter(s => !s.done);
  const left = []; for (let d = day; d <= plan.end; d = addDays(d, 1)) left.push(d);
  const move = {};
  pending.forEach((s, i) => { move[s.key] = left[Math.min(left.length - 1, Math.floor(i * left.length / pending.length))]; });
  return move;
}

/* ---------- Progreso y previsión ---------- */
export function progressSummary(C, S, day) {
  const st = moduleStatuses(C, S.progress);
  const total = C.modules.reduce((a, m) => a + m.hours, 0);
  const doneH = C.modules.filter(m => st[m.id] === 'done' || st[m.id] === 'review').reduce((a, m) => a + m.hours, 0);
  const studied = (Object.values(S.weeks).reduce((a, w) => a + weekMinutes(w), 0) + (S.profile?.priorMinutes || 0)) / 60;
  const cur = currentModule(C, S.progress);
  const level = cur?.level || (C.modules.find(m => st[m.id] !== 'done')?.level) || 'B1';
  const lvMods = C.modules.filter(m => m.level === level);
  const lvTotal = lvMods.reduce((a, m) => a + m.hours, 0);
  const lvDone = lvMods.filter(m => st[m.id] === 'done' || st[m.id] === 'review').reduce((a, m) => a + m.hours, 0);
  const passed = ['A1', 'A2', 'B1'].filter(l => st[`${l.toLowerCase()}-esame`] === 'done');
  return { st, total, doneH, pct: doneH / total, studied, level, levelPct: lvTotal ? lvDone / lvTotal : 0, certified: passed.pop() || null, modulesDone: C.modules.filter(m => st[m.id] === 'done').length };
}

// Previsión orientativa por nivel. Ritmo = media real de las últimas 4 semanas (si hay 3 o más con estudio) o el plan.
export function forecast(C, S, day) {
  const sum = progressSummary(C, S, day);
  const weeks = Object.values(S.weeks).filter(w => w.start >= addDays(weekStart(day), -28) && w.start < weekStart(day));
  const active = weeks.filter(w => weekMinutes(w) > 0);
  const planned = (S.profile.weeklyMin || 120) / 60;
  const pace = active.length >= 3 ? weeks.reduce((a, w) => a + weekMinutes(w), 0) / 60 / 4 : planned;
  const studiedMods = C.modules.filter(m => S.progress[m.id]?.doneAt && !S.progress[m.id]?.waived);
  const modelH = studiedMods.reduce((a, m) => a + m.hours, 0);
  const eff = studiedMods.length >= 2 && modelH > 0 ? Math.min(2, Math.max(0.6, sum.studied / modelH)) : 1;
  const out = {};
  let cum = 0;
  for (const lv of ['A0', 'A1', 'A2', 'B1']) {
    const mods = C.modules.filter(m => m.level === lv);
    cum += mods.reduce((a, m) => a + m.hours, 0);
    const left = C.modules.filter(m => ['A0', 'A1', 'A2', 'B1'].indexOf(m.level) <= ['A0', 'A1', 'A2', 'B1'].indexOf(lv) && !['done', 'review'].includes(sum.st[m.id])).reduce((a, m) => a + m.hours, 0) * eff;
    const wks = pace > 0 ? Math.ceil(left / pace) : null;
    out[lv] = { hoursLeft: Math.round(left), weeks: wks, date: wks == null ? null : addDays(day, wks * 7), done: left === 0 };
  }
  return { levels: out, pace, planned, basis: active.length >= 3 ? 'real' : 'plan', eff };
}

/* ---------- Diagnóstico ---------- */
// answers: {itemId: valor | null}
export function scoreDiagnostic(D, answers) {
  const blocks = {}, items = {}, byModule = {};
  for (const b of D.blocks) {
    let ok = 0;
    for (const it of b.items) {
      const v = answers[it.id];
      const r = v == null || v === '' ? false : check(it, v).ok;
      items[it.id] = r ? 1 : 0; ok += r ? 1 : 0;
      if (it.module) (byModule[it.module] = byModule[it.module] || []).push(r);
    }
    blocks[b.id] = ok / b.items.length;
  }
  let start = 'A0';
  if (blocks.A1 >= 0.6) start = 'A1';
  if (blocks.A1 >= 0.85 && blocks.A2 >= 0.6) start = 'A2';
  if (blocks.A1 >= 0.85 && blocks.A2 >= 0.85 && blocks.B1 >= 0.6) start = 'B1';
  const lvBlock = { A0: 'A1', A1: 'A1', A2: 'A2', B1: 'B1' };
  return { blocks, items, byModule, start, lvBlock };
}
// Módulos que se dan por superados: bloque ≥ 70 % y todos los ítems del módulo correctos (A0: bloque ≥ 60 %).
export function waivedModules(C, res) {
  return C.modules.filter(m => {
    const r = res.byModule[m.id];
    if (!r || !r.length || !r.every(Boolean)) return false;
    const blk = res.blocks[m.level === 'A0' ? 'A1' : m.level];
    return m.level === 'A0' ? blk >= 0.6 : blk >= 0.7;
  }).map(m => m.id);
}

/* ---------- Utilidades ---------- */
export function seededShuffle(arr, seed) {
  let h = 2166136261; for (const ch of String(seed)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { h = Math.imul(h ^ (h >>> 15), 2246822507); const j = Math.abs(h) % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export function pickReviewItems(L, n, seed) {
  return seededShuffle(L.autonomous.concat(L.consolidation.items), seed).slice(0, n);
}
