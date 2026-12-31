// app.js — interfaz de la academia. Contenido en /data, lógica en engine.js, persistencia en store.js, IA en ai.js.
import * as E from './engine.js';
import { S, status, init, load, save, canSave, onStatus, resetAll, replaceAll } from './store.js';
import * as AI from './ai.js';
import { encodeProgress, decodeProgress } from './code.js';
import { mountWorld } from './world.js';
import { mountScenes } from './scene.js';
import { THEMES, LEVELS, heroFrame, npcFrame, enemySprite, iconSprite, ENEMY_ART } from './pixel.js';
import * as RPG from './rpg.js';

const C = { modules: [], mod: {}, lessons: {}, tags: {}, levels: [], comp: {}, words: {}, cats: {}, diag: null, scenarios: [], byTag: {}, npcs: {}, teachers: {}, enemies: {}, gear: [] };
const ui = { bt: {}, page: {}, world: null, wpos: {}, inClaude: !!window.claude?.use, reg: {}, ex: {}, step: {}, quiz: {}, listen: {}, write: {}, drafts: {}, aiOK: false, ttsOK: false, session: null, chat: null, srs: null, diag: null, dict: { cat: '', q: '' } };
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const md = s => esc(s).replace(/\*\*(?!\*)(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(.+?)\*/g, '<em>$1</em>');
const pct = x => (x == null ? '—' : Math.round(x * 100) + ' %');
const day = () => E.today();
const SPK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/></svg>';
const say = t => (ui.ttsOK ? `<button class="say" data-act="say" data-t="${esc(t)}" aria-label="Escuchar">${SPK}</button>` : '');
const wordTitle = w => (w.art ? (w.art.endsWith("'") ? w.art + w.it : w.art + ' ' + w.it) : w.it);

/* ======================= Registro de actividad ======================= */
function week(d = day()) {
  const k = E.isoWeek(d);
  return S.weeks[k] || (S.weeks[k] = { start: E.weekStart(d), min: {}, ex: {}, sc: {}, sessions: {}, evals: [], move: {} });
}
let wTimer = null;
function saveWeek(now) { clearTimeout(wTimer); wTimer = null; if (now) save('weeks', E.isoWeek(day())); else wTimer = setTimeout(() => { wTimer = null; save('weeks', E.isoWeek(day())); }, 500); }
function flushWeek() { if (wTimer) saveWeek(true); }
function rec(c, ok) { const w = week(); const t = w.ex[c] || [0, 0]; w.ex[c] = [t[0] + (ok ? 1 : 0), t[1] + 1]; saveWeek(); }
function recScore(c, s) { const w = week(); const t = w.sc[c] || [0, 0]; w.sc[c] = [t[0] + s, t[1] + 1]; saveWeek(); }
function recEval(type, ref, score) { const w = week(); w.evals = (w.evals || []).concat({ type, ref, score: Math.round(score * 100) / 100, at: day() }).slice(-30); saveWeek(true); }
function markAct(kind) { if (!ui.session) return; const w = week(); const r = w.sessions[ui.session] || (w.sessions[ui.session] = {}); r.acts = { ...(r.acts || {}), [kind]: true }; saveWeek(); }

function logError(tag, q, a, sol) {
  tag = C.tags[tag] ? tag : 'otro';
  const e = S.errors[tag] || { n: 0, recent: [], streak: 0 };
  e.n++; e.last = day(); e.streak = 0; e.resolved = false; delete e.due;
  e.recent = [{ q: String(q ?? '').slice(0, 160), a: String(a ?? '').slice(0, 160), sol: String(sol ?? '').slice(0, 160), at: day() }, ...(e.recent || [])].slice(0, 5);
  S.errors[tag] = e; save('errors', tag);
}
function logRight(tag) {
  const e = S.errors[tag]; if (!e) return;
  e.streak = (e.streak || 0) + 1;
  if (!e.resolved && e.streak >= 3) { e.resolved = true; e.due = E.addDays(day(), 7); }
  else if (e.resolved && e.due && e.due <= day()) e.due = E.addDays(day(), 21);
  save('errors', tag);
}
function logAIErrors(list) { for (const x of list || []) logError(x.tag, x.original, x.original, x.correct); }

function prog(mid, create) {
  let p = S.progress[mid];
  if (!p && create) p = S.progress[mid] = { lessons: {}, startedAt: day() };
  if (p && !p.lessons) p.lessons = {};
  return p;
}
function lst(mid, lid, create) {
  const p = prog(mid, create); if (!p) return null;
  if (!p.lessons[lid] && create) p.lessons[lid] = { phase: 0, guided: {}, autonomous: {} };
  return p.lessons[lid] || null;
}
const saveP = mid => save('progress', mid);
function addWords(ids) {
  let n = 0;
  for (const id of ids) if (C.words[id] && !S.vocab[id]) { S.vocab[id] = { reps: 0, ease: 2.5, interval: 0, lapses: 0, due: day(), state: 'new', added: day() }; save('vocab', id); n++; }
  return n;
}

/* ======================= Tiempo de estudio real ======================= */
const T = { kind: null, acc: 0, lastAct: Date.now(), lastFlush: Date.now() };
setInterval(() => {
  if (!T.kind || document.hidden || Date.now() - T.lastAct > 300000) return; // 5 min sin actividad: no cuenta
  T.acc += 15;
  if (T.acc >= 60 && Date.now() - T.lastFlush > 180000) flushTime();
}, 15000);
['pointerdown', 'keydown', 'scroll', 'input'].forEach(ev => addEventListener(ev, () => { T.lastAct = Date.now(); }, { passive: true, capture: true }));
document.addEventListener('visibilitychange', () => { if (document.hidden) { flushTime(); flushWeek(); } });
addEventListener('pagehide', () => { flushTime(); flushWeek(); });
function flushTime() {
  const mins = Math.floor(T.acc / 60);
  if (!mins || !T.kind || !S.profile) return;
  T.acc -= mins * 60; T.lastFlush = Date.now();
  const w = week(); w.min[T.kind] = (w.min[T.kind] || 0) + mins;
  if (ui.session) { const r = w.sessions[ui.session] || (w.sessions[ui.session] = {}); r.min = (r.min || 0) + mins; }
  saveWeek();
}
function setTrack(kind) { if (T.kind !== kind) { flushTime(); T.kind = kind; T.acc = 0; } }

/* ======================= Ejercicios ======================= */
const keyId = k => 'x' + k.replace(/[^a-z0-9]/gi, '_');
const promptText = ex => (ex.type === 'error' ? ex.sentence : ex.prompt);
function displayVal(ex, v) {
  if (v == null || v === '') return '(sin respuesta)';
  if (ex.type === 'mc') return ex.options[v] ?? '';
  if (ex.type === 'error') return ex.sentence.split(' ')[v] ?? '';
  return String(v);
}
function exHTML(ex, ctx, o = {}) {
  const k = `${ctx}|${ex.id}${o.rep != null ? '~' + o.rep : ''}`; ui.reg[k] = { ex, ctx, o };
  const st = ui.ex[k] || {}, locked = !!st.done, shown = locked, sel = st.val, K = esc(k);
  let body = '';
  if (ex.type === 'mc' || ex.type === 'error') {
    const items = ex.type === 'mc' ? ex.options : ex.sentence.split(' ');
    const order = ex.type === 'mc' && o.shuffle ? E.seededShuffle(items.map((_, i) => i), k) : items.map((_, i) => i);
    const btn = i => {
      let c = ex.type === 'mc' ? 'opt' : '';
      if (shown) { if (i === ex.answer) c += ' right'; else if (sel != null && i === +sel) c += ' wrong'; }
      else if (sel != null && +sel === i) c += ex.type === 'mc' ? ' sel' : ' right';
      return `<button class="${c}" data-act="pick" data-k="${K}" data-v="${i}" ${locked ? 'disabled' : ''}>${esc(items[i])}</button>`;
    };
    body = `<div class="${ex.type === 'mc' ? 'opts' : 'tok'}">${order.map(btn).join('')}</div>`;
  } else if (ex.type === 'order') {
    const built = st.built || [], pool = E.seededShuffle(ex.words.map((_, i) => i), k);
    body = `<div class="built">${built.map(i => `<span class="chip">${esc(ex.words[i])}</span>`).join('') || '<span class="mut small">Toca las palabras en orden</span>'}</div>
      <div class="chips">${pool.map(i => `<button data-act="chip" data-k="${K}" data-v="${i}" ${locked || built.includes(i) ? 'disabled' : ''}>${esc(ex.words[i])}</button>`).join('')}</div>
      ${locked || o.inb ? '' : `<div class="row"><button class="btn sm" data-act="unchip" data-k="${K}">Borrar</button>${o.deferred ? '' : `<button class="btn sm pri" data-act="submit" data-k="${K}" ${built.length === ex.words.length ? '' : 'disabled'}>Comprobar</button>`}</div>`}`;
  } else {
    const inId = keyId(k) + '_in';
    const input = `<input type="text" id="${inId}" data-k="${K}" value="${esc(st.val ?? '')}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" ${locked ? 'disabled' : ''}${o.inb && !locked ? ' data-focus enterkeyhint="done"' : ''} aria-label="Tu respuesta">`;
    body = ex.type === 'fill' ? (() => { const [a, b] = ex.prompt.split('___'); return `<div class="blankline">${a.trim() ? `<span>${md(a)}</span>` : ''}${input}${(b || '').trim() ? `<span>${md(b)}</span>` : ''}</div>`; })() : input;
    if (!locked) body += `<div class="acc">${['à', 'è', 'é', 'ì', 'ò', 'ù', "'"].map(c => `<button type="button" data-act="accent" data-t="${inId}" data-c="${c}" aria-label="Insertar ${c}">${c}</button>`).join('')}</div>${o.deferred || o.inb ? '' : `<div class="row"><button class="btn sm pri" data-act="submit" data-k="${K}">Comprobar</button></div>`}`;
  }
  if (o.unknown && !locked) body += `<div class="row" style="margin-top:8px"><button class="btn sm ${st.unknown ? 'pri' : ''}" data-act="unknown" data-k="${K}">No lo sé</button></div>`;
  const q = ex.type === 'fill' ? 'Completa:' : ex.type === 'translate' ? `Traduce al italiano: «${md(ex.prompt)}»` : md(ex.prompt);
  const hint = o.hints && ex.hint && !locked ? (st.hint ? `<p class="hint">Pista: ${md(ex.hint)}</p>` : o.inb ? '' : `<button class="btn sm" style="margin-top:8px" data-act="hint" data-k="${K}">Ver pista</button>`) : '';
  return `<div class="ex" id="${keyId(k)}"><p class="q">${o.num ? `<span class="n">${o.num}.</span>` : ''}${q}</p>${body}${hint}${shown && !o.noFb ? fbHTML(ex, st, k) : ''}</div>`;
}
function fbHTML(ex, st, k) {
  const ok = st.ok;
  const ai = ex.type === 'translate' && !ok && ui.aiOK && !st.aiChecked && !st.aiBusy && !st.deferred ? `<button class="btn sm" data-act="aicheck" data-k="${esc(k)}">¿Mi respuesta también vale? Revisar con IA</button>` : st.aiBusy ? '<p class="small mut">Consultando al profesor IA…</p>' : '';
  const tag = ex.tag && ex.tag !== 'otro' && C.tags[ex.tag] ? `<p class="rule">Regla: ${esc(C.tags[ex.tag].label)}</p>` : '';
  return `<div class="fb ${ok ? 'ok' : 'no'}"><b>${ok ? (st.aiOk ? 'Correcto (validado por la IA)' : 'Correcto') : st.unknown || st.val == null || st.val === '' ? 'Sin responder' : 'No es correcto'}${!ok && st.near ? ' · casi: revisa tildes y apóstrofos' : ''}</b>
    ${!ok || ex.type !== 'mc' ? `<p>Solución: <strong>${esc(E.solution(ex))}</strong>${ex.answer && Array.isArray(ex.answer) && ex.answer.length > 1 && ex.type === 'translate' ? ` <span class="mut small">(también: ${esc(ex.answer.slice(1, 3).join(' · '))})</span>` : ''}</p>` : ''}
    <p>${md(ex.explain)}</p>${tag}${st.aiNote ? `<p class="small"><strong>Profesor IA:</strong> ${esc(st.aiNote)}</p>` : ''}${ai}</div>`;
}
function refresh(k) {
  const r = ui.reg[k], el = document.getElementById(keyId(k));
  if (el && r) el.outerHTML = exHTML(r.ex, r.ctx, r.o);
  afterAnswer(r?.ctx);
}
function answer(k, val) {
  const r = ui.reg[k]; if (!r) return;
  const { ex, ctx, o } = r;
  if (o.deferred) { ui.ex[k] = { ...(ui.ex[k] || {}), val, unknown: false }; refresh(k); return; }
  const res = E.check(ex, val);
  ui.ex[k] = { ...(ui.ex[k] || {}), val, ...res, done: true };
  onResult(ctx, ex, val, res); // 1) se registra para repasos y puntos débiles
  if (ui.bt[ctx]?.phase === 'ask') { battleAnswer(ctx, k, res, false); return; } // 2) después, el combate
  refresh(k);
}
function onResult(ctx, ex, val, res) {
  const [kind, ref] = ctx.split(':');
  if (ex.tag !== 'otro') { if (res.ok) logRight(ex.tag); else logError(ex.tag, promptText(ex), displayVal(ex, val), E.solution(ex)); }
  if (kind === 'g' || kind === 'a') {
    const m = C.mod[ref], L = lst(ref, m.lessons[0], true), map = kind === 'g' ? L.guided : L.autonomous;
    if (!(ex.id in map)) { map[ex.id] = res.ok ? 1 : 0; saveP(ref); }
    rec('grammar', res.ok);
  } else if (kind === 'l') rec(ui.ttsOK ? 'listening' : 'reading', res.ok);
  else if (kind === 'e' || kind === 'c' || kind === 'r') rec('grammar', res.ok);
}
function gradeDeferred(ctx, items) {
  let ok = 0;
  for (const ex of items) {
    const k = `${ctx}|${ex.id}`, st = ui.ex[k] || {};
    let val = st.unknown ? null : st.val;
    if (ex.type === 'fill' || ex.type === 'translate') { const el = document.getElementById(keyId(k) + '_in'); val = st.unknown ? null : (el ? el.value : st.val ?? ''); }
    if (ex.type === 'order') val = (st.built || []).length ? st.built.map(i => ex.words[i]).join(' ') : '';
    const res = val == null || val === '' ? { ok: false, near: false } : E.check(ex, val);
    ui.ex[k] = { ...st, val, ...res, done: true, deferred: true };
    if (res.ok) ok++;
    if (ex.tag && ex.tag !== 'otro') { if (res.ok) logRight(ex.tag); else logError(ex.tag, promptText(ex), displayVal(ex, val), E.solution(ex)); }
  }
  return { ok, total: items.length, score: items.length ? ok / items.length : 0 };
}
function afterAnswer(ctx) {
  if (!ctx) return;
  if (ui.bt[ctx]) { renderBattle(ctx); return; }
  const [kind, ref] = ctx.split(':');
  if (kind === 'g' || kind === 'a' || kind === 'l') { const f = $('#lfoot'); if (f) f.outerHTML = (kind === 'l' ? listenFoot(ref) : lessonFoot(ref)); }
  if (kind === 'l') maybeFinishListening(ref);
  if (kind === 'd') { const c = $('#dcount'); if (c) c.textContent = diagCount(); }
}
async function aiCheck(k) {
  const r = ui.reg[k], st = ui.ex[k]; if (!r || !st) return;
  st.aiBusy = true; refresh(k);
  try {
    const v = await AI.checkTranslation({ prompt: r.ex.prompt, expected: r.ex.answer[0], answer: st.val });
    st.aiChecked = true; st.aiNote = String(v?.explanation || '');
    if (v?.valid === true) {
      st.ok = true; st.aiOk = true;
      const [kind, ref] = r.ctx.split(':');
      if (kind === 'g' || kind === 'a') { const L = lst(ref, C.mod[ref].lessons[0], true); (kind === 'g' ? L.guided : L.autonomous)[r.ex.id] = 1; saveP(ref); }
      const w = week(), c = kind === 'l' ? 'listening' : 'grammar'; if (w.ex[c]) { w.ex[c][0]++; saveWeek(); }
      const e = S.errors[r.ex.tag]; if (e && e.n > 0) { e.n--; e.recent = (e.recent || []).slice(1); save('errors', r.ex.tag); }
    }
  } catch (e) { st.aiNote = AI.aiError(e); }
  st.aiBusy = false; refresh(k);
}

/* ======================= Utilidades de vista ======================= */
const meter = x => `<div class="meter"><i style="width:${Math.round(Math.max(0, Math.min(1, x || 0)) * 100)}%"></i></div>`;
const chip = st => `<span class="chip ${st}">${E.STATUS_LABEL[st]}</span>`;
function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg; document.body.append(t); setTimeout(() => t.remove(), 3500); }
function modal(html) { $('#layer').innerHTML = `<div class="modal" data-act="closemodal"><div class="card" role="dialog" aria-modal="true">${html}</div></div>`; paintSprites($('#layer')); }
const closeModal = () => { $('#layer').innerHTML = ''; };
const plan = () => E.planWeek(S, C, day(), ui.aiOK);
const summary = () => E.progressSummary(C, S, day());
const known = () => { const st = E.moduleStatuses(C, S.progress); return C.modules.filter(m => ['done', 'progress', 'review'].includes(st[m.id])).map(m => m.title).join('; ') || 'saludos básicos'; };
const EVAL = { consolidation: 'Consolidación', review: 'Repaso', listening: 'Escucha', writing: 'Escritura', conversation: 'Conversación', vocab: 'Tarjetas', diag: 'Prueba de nivel' };
const evalRef = e => C.mod[e.ref]?.title || C.scenarios.find(s => s.id === e.ref)?.title || '';
const actHref = a => ({ lesson: `#leccion-${a.ref}`, consolidation: `#leccion-${a.ref}`, srs: '#tarjetas', listening: `#escucha-${a.ref}`, conversation: `#conversacion-${a.ref}`, writing: `#escritura-${a.ref}`, reviews: '#repaso', errors: '#errores' }[a.kind] || '#inicio');
const backLink = (href, label) => `<p style="margin:16px 0 0"><a href="${href}" class="btn sm back">◀ ${esc(label)}</a></p>`;
function curLevel() { const m = E.currentModule(C, S.progress); if (m) return m.level; const st = E.moduleStatuses(C, S.progress); return (C.modules.find(x => !['done', 'review'].includes(st[x.id])) || C.modules[C.modules.length - 1]).level; }
const worldHref = lv => `#mundo-${(lv || ui.world || curLevel()).toLowerCase()}`;
const gymHref = lv => `#palestra-${(lv || ui.world || curLevel()).toLowerCase()}`;

/* ======================= Vistas ======================= */
function viewWelcome() {
  const sel = (id, v) => `<select id="${id}">${[1, 2, 3, 4, 5, 6, 0].map(d => `<option value="${d}" ${d === v ? 'selected' : ''}>${E.DAYS[d]}</option>`).join('')}</select>`;
  return `<section class="band"><div class="inner" style="max-width:820px">
    <p class="mut" style="margin:0 0 6px">Benvenuto</p>
    <h1>Tu academia de italiano, de A0 a B1, en dos horas a la semana.</h1>
    <p class="mut" style="font-size:18px">Cuatro sesiones de 30 minutos: gramática, vocabulario, escucha y conversación, y consolidación. El plan se adapta a tus resultados reales y nunca da un nivel por superado sin que lo demuestres.</p>
  </div></section>
  <section class="sec" style="max-width:820px;margin-inline:auto">
    <div class="card">
      <h3>Tus cuatro sesiones semanales</h3>
      <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,170px),1fr))">
        <label>1 · Gramática y práctica${sel('sd0', 1)}</label>
        <label>2 · Vocabulario y comprensión${sel('sd1', 3)}</label>
        <label>3 · Conversación y escucha${sel('sd2', 5)}</label>
        <label>4 · Consolidación y evaluación${sel('sd3', 0)}</label>
      </div>
      <label style="display:block;margin-top:12px">Tiempo semanal
        <select id="wmin">${[60, 90, 120, 180, 240].map(v => `<option value="${v}" ${v === 120 ? 'selected' : ''}>${v / 60} h${v === 120 ? ' (recomendado)' : ''}</option>`).join('')}</select></label>
    </div>
    <div class="card" style="margin-top:14px">
      <h3>Antes de empezar: la prueba de nivel</h3>
      <p>Unos 20 minutos y 50 preguntas, de A0 a B1, con un texto de lectura${ui.aiOK ? ' y una redacción opcional' : ''}. Sirve para saber en qué módulo empiezas y qué temas puedes saltarte. Esos temas se vuelven a comprobar más adelante con repasos.</p>
      <div class="row"><button class="btn pri" data-act="onboard" data-go="diag">Hacer la prueba de nivel</button><button class="btn" data-act="onboard" data-go="zero">Empezar desde cero, sin prueba</button></div>
    </div>
    <div class="card" style="margin-top:14px">
      <h3>¿Ya tienes un código de progreso?</h3>
      <p class="small">Escríbelo para recuperar tu avance en este dispositivo.</p>
      ${restoreForm()}
    </div>
  </section>`;
}

function nextStep(p) {
  if (!S.profile.diag && !S.profile.skipDiag) return { k: 'Antes de empezar', t: 'Haz la prueba de nivel', s: 'Unos 20 minutos para saber desde dónde empiezas.', href: '#diagnostico', b: 'Hacer la prueba' };
  if (ui.session) { const s = p.sessions.find(x => x.key === ui.session); if (s && !s.done) return { k: 'Sesión en curso', t: s.title, s: s.objective, href: `#sesion-${s.key}`, b: 'Volver a la sesión' }; }
  if (p.cur) {
    const L = C.lessons[p.cur.lessons[0]], ls = lst(p.cur.id, L.id);
    if (ls && ls.phase > 0 && ls.phase < 7 && !S.progress[p.cur.id]?.doneAt) return { k: 'Continúa donde lo dejaste', t: L.title, s: `${p.cur.level} · ${E.PHASES[Math.min(ls.phase, 6)]}`, href: `#leccion-${p.cur.id}`, b: 'Continuar' };
  }
  const pend = p.sessions.find(s => !s.done && (s.status === 'today' || s.status === 'late'));
  if (pend) return { k: pend.status === 'today' ? 'Hoy toca' : 'Sesión atrasada', t: pend.title, s: pend.objective, href: `#sesion-${pend.key}`, b: 'Empezar la sesión' };
  if (p.dueWords) return { k: 'Repaso pendiente', t: `${p.dueWords} tarjetas de vocabulario`, s: 'Unos minutos bastan para no olvidarlas.', href: '#tarjetas', b: 'Repasar' };
  const nx = p.sessions.find(s => !s.done);
  if (nx) return { k: `Próxima sesión: ${E.DAYS[E.parse(nx.date).getDay()]} ${E.human(nx.date)}`, t: nx.title, s: nx.objective, href: `#sesion-${nx.key}`, b: 'Adelantarla' };
  return { k: 'Semana completada', t: 'Has cumplido tu plan semanal', s: 'Si te apetece, trabaja tus puntos débiles.', href: '#errores', b: 'Puntos débiles' };
}
function ring(done, goal) {
  const r = 38, c = 2 * Math.PI * r, f = Math.min(1, goal ? done / goal : 0);
  return `<svg viewBox="0 0 92 92" aria-hidden="true"><circle cx="46" cy="46" r="${r}" fill="none" stroke="#ffffff26" stroke-width="8"/>${f > 0 ? `<circle cx="46" cy="46" r="${r}" fill="none" stroke="#f4f1e8" stroke-width="8" stroke-linecap="round" stroke-dasharray="${(c * f).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 46 46)"/>` : ''}<text x="46" y="53" text-anchor="middle" fill="#f4f1e8" font-family="Bodoni Moda, Georgia, serif" font-size="22" font-weight="600">${Math.round(f * 100)}%</text></svg>`;
}
function weekCard(p) {
  const done = E.weekMinutes(S.weeks[p.week]), goal = S.profile.weeklyMin || 120;
  return `<div class="week"><div class="ring">${ring(done, goal)}<div><strong style="font-size:18px">Mi semana</strong><br><span class="mut">${done} de ${goal} min estudiados · faltan ${Math.max(0, goal - done)}</span></div></div>
    <div class="wk">${p.sessions.map(s => `<a href="#sesion-${s.key}"><span class="dot ${s.status}"></span><span>${esc(s.title)}<br><span class="mut tiny">${E.DAYS[E.parse(s.date).getDay()]} ${E.human(s.date)} · ${s.minutes} min</span></span><span class="tiny">${s.done ? 'Hecha' : s.status === 'late' ? 'Atrasada' : s.status === 'today' ? 'Hoy' : ''}</span></a>`).join('')}</div></div>`;
}
function compBars(comp) {
  return `<div class="comp">${Object.entries(C.comp).map(([k, label]) => `<div><span>${label}</span>${meter(comp[k])}<em>${comp[k] == null ? '<span class="mut tiny">sin datos</span>' : pct(comp[k])}</em></div>`).join('')}</div>`;
}
function hoursChart() {
  const goal = (S.profile.weeklyMin || 120);
  const first = E.weekStart(S.profile.startDate || day());
  const ws = []; for (let i = 7; i >= 0; i--) { const d = E.addDays(day(), -7 * i); if (E.weekStart(d) >= first) ws.push({ k: E.isoWeek(d), d: E.weekStart(d) }); }
  const vals = ws.map(w => E.weekMinutes(S.weeks[w.k]));
  if (!vals.some(Boolean)) return '<p class="empty">Aún no hay tiempo registrado. Se cuenta el tiempo activo dentro de lecciones, tarjetas, escuchas, conversaciones y redacciones.</p>';
  const max = Math.max(goal, ...vals), dm = s => { const x = E.parse(s); return `${x.getDate()}/${x.getMonth() + 1}`; };
  return `<div class="bars" role="img" aria-label="Minutos estudiados por semana">${ws.map((w, i) => `<div><span>${vals[i] || ''}</span><i style="height:${Math.round(vals[i] / max * 100)}%"></i><span>${dm(w.d)}</span></div>`).join('')}</div><p class="tiny mut" style="margin-top:6px">Minutos por semana (fecha del lunes). Objetivo: ${goal} min.</p>`;
}
function allEvals() { return Object.values(S.weeks).flatMap(w => w.evals || []).sort((a, b) => a.at.localeCompare(b.at)); }

function viewHome() {
  const p = plan(), n = nextStep(p), sm = summary(), comp = E.competences(S.weeks, day());
  const words = Object.values(S.vocab), mastered = words.filter(c => c.state === 'mastered').length, learning = words.filter(c => c.state === 'learning').length;
  const fc = E.forecast(C, S, day()), evals = allEvals().slice(-6).reverse();
  const reviews = p.reviews.length, weak = p.weak;
  return `<section class="band"><div class="inner hero">
    <div class="next"><span class="kicker">${esc(n.k)}</span><h1>${esc(n.t)}</h1><p class="mut" style="font-size:17px;margin:0">${esc(n.s || '')}</p>
      <div class="row" style="margin-top:8px"><a class="btn pri" href="${n.href}">${esc(n.b)}</a><a class="btn" href="#plan">Ver mi plan</a></div></div>
    ${weekCard(p)}
  </div></section>
  <section class="sec"><h2>Mi progreso</h2><div class="grid stats">
    <div class="card stat"><b>${sm.level}</b><span>Nivel que estudias · ${pct(sm.levelPct)} completado</span>${meter(sm.levelPct)}<p class="tiny mut" style="margin:8px 0 0">Nivel acreditado: ${sm.certified || 'ninguno todavía (se acredita con el examen de cada nivel)'}</p></div>
    <div class="card stat"><b>${pct(sm.pct)}</b><span>Del camino hasta B1</span>${meter(sm.pct)}</div>
    <div class="card stat"><b>${sm.studied.toFixed(1).replace('.', ',')} h</b><span>Estudiadas en total (tiempo activo real)</span></div>
    <div class="card stat"><b>${mastered}</b><span>Palabras dominadas · ${learning} en aprendizaje</span></div>
    <div class="card stat"><b>${sm.modulesDone}<small style="font-size:18px"> / ${C.modules.length}</small></b><span>Unidades completadas${Object.values(S.progress).some(p => p.waived) ? ' (incluye las superadas en la prueba de nivel)' : ''}</span></div>
  </div></section>
  <section class="sec grid">
    <div class="card"><h3>Pendiente de repaso</h3>
      <p><a href="#tarjetas">${p.dueWords} tarjetas de vocabulario</a></p>
      <p>${reviews ? `<a href="#repaso">${reviews} repaso${reviews > 1 ? 's' : ''} de gramática</a>` : '<span class="mut">Ningún repaso de gramática pendiente</span>'}</p>
      <p style="margin:0">${weak.length ? `<a href="#errores">Puntos débiles: ${esc(weak.map(t => C.tags[t]?.label).join(' · '))}</a>` : '<span class="mut">Sin errores recurrentes detectados</span>'}</p></div>
    <div class="card"><h3>Mis competencias</h3>${compBars(comp)}<p class="tiny mut" style="margin:10px 0 0">Aciertos de las últimas cuatro semanas. Conversación y escritura: nota media de la IA.</p></div>
  </section>
  <section class="sec"><h2>Mi evolución</h2><div class="grid">
    <div class="card"><h3>Horas de estudio</h3>${hoursChart()}</div>
    <div class="card"><h3>Últimas evaluaciones</h3>${evals.length ? `<table><tbody>${evals.map(e => `<tr><td>${EVAL[e.type] || e.type}<br><span class="tiny mut">${esc(evalRef(e))}</span></td><td style="text-align:right"><strong>${pct(e.score)}</strong><br><span class="tiny mut">${E.human(e.at)}</span></td></tr>`).join('')}</tbody></table>` : '<p class="empty">Aún no hay evaluaciones.</p>'}</div>
    <div class="card"><h3>Previsión orientativa</h3>${forecastRows(fc)}</div>
  </div></section>`;
}
function forecastRows(fc) {
  return `<table><tbody>${['A1', 'A2', 'B1'].map(l => { const f = fc.levels[l]; return `<tr><td><strong>${l}</strong></td><td>${f.done ? 'Contenidos completados' : f.date ? `${E.humanY(f.date)} <span class="tiny mut">· ~${f.hoursLeft} h</span>` : '—'}</td></tr>`; }).join('')}</tbody></table>
    <p class="tiny mut" style="margin:8px 0 0">Calculada con ${fc.basis === 'real' ? `tu ritmo real (${fc.pace.toFixed(1).replace('.', ',')} h/semana)` : `el plan (${fc.planned} h/semana) hasta tener tres semanas de datos`} y las horas estimadas de cada módulo. Terminar los contenidos no es lo mismo que tener el nivel: este se reconoce solo al aprobar su examen.</p>`;
}

function viewPlan() {
  const p = plan(), sm = summary(), fc = E.forecast(C, S, day()), today = day();
  const st = sm.st, pending = C.modules.filter(m => !['done', 'review'].includes(st[m.id]));
  const milestones = pending.slice(0, 3).map(m => `${m.title} (${m.level})`);
  const nextExam = pending.find(m => m.type === 'exam');
  const revDue = C.modules.filter(m => S.progress[m.id]?.review).map(m => ({ m, due: S.progress[m.id].review.due })).sort((a, b) => a.due.localeCompare(b.due)).slice(0, 4);
  const cells = []; for (let i = 0; i < 7; i++) { const d = E.addDays(p.start, i); const ss = p.sessions.filter(s => s.date === d); cells.push(`<div class="${d === today ? 'today' : ''}"><div class="d">${E.DAYS_SHORT[E.parse(d).getDay()]} ${E.parse(d).getDate()}</div>${ss.map(s => `<a class="${s.done ? 'done' : s.status === 'late' ? 'late' : ''}" href="#sesion-${s.key}">${s.key.slice(1)} · ${s.minutes}′</a>`).join('')}</div>`); }
  const days = S.profile.days || [1, 3, 5, 0];
  const sel = (i) => `<select id="sd${i}" data-set="day">${[1, 2, 3, 4, 5, 6, 0].map(d => `<option value="${d}" ${d === days[i] ? 'selected' : ''}>${E.DAYS[d]}</option>`).join('')}</select>`;
  const late = p.sessions.some(s => s.status === 'late');
  return `<section class="sec"><h1>Mi plan</h1><p class="mut">Semana del ${E.human(p.start)} al ${E.human(p.end)} · ${S.profile.weeklyMin || 120} minutos en cuatro sesiones.</p></section>
  <section class="sec"><div class="cal">${cells.join('')}</div>
    <div class="row" style="margin-top:10px">${late ? '<button class="btn sm" data-act="resched">Reorganizar las sesiones pendientes</button>' : ''}<span class="tiny mut">Las sesiones no hechas se pueden recolocar dentro de esta semana; el lunes el plan se recalcula sin arrastrar tareas.</span></div></section>
  <section class="sec grid">${p.sessions.map(s => `<div class="card"><div class="row" style="justify-content:space-between"><h3 style="margin:0">${s.key.slice(1)} · ${esc(s.title)}</h3><span class="chip ${s.done ? 'done' : s.status === 'late' ? 'late' : ''}">${s.done ? 'Hecha' : s.status === 'late' ? 'Atrasada' : s.status === 'today' ? 'Hoy' : E.DAYS[E.parse(s.date).getDay()]}</span></div>
      <p class="small mut">${E.DAYS[E.parse(s.date).getDay()]} ${E.human(s.date)} · ${s.minutes} min${s.spent ? ` · llevas ${s.spent}` : ''}</p>
      <p><strong>Objetivo:</strong> ${esc(s.objective)}</p>
      ${s.contents?.length ? `<p class="small"><strong>Contenidos:</strong> ${esc(s.contents.join(' · '))}</p>` : ''}
      <p class="small"><strong>Actividades:</strong> ${esc(s.acts.map(a => `${a.label} (${a.min} min)`).join(' · '))}</p>
      <p class="small"><strong>Resultado esperado:</strong> ${esc(s.expected)}</p>
      <a class="btn ${s.done ? '' : 'pri'}" href="#sesion-${s.key}">${s.done ? 'Ver la sesión' : 'Comenzar'}</a></div>`).join('')}</section>
  <section class="sec card"><h3>Por qué este reparto</h3><ul style="margin:0;padding-left:1.2em">${p.why.map(w => `<li>${esc(w)}</li>`).join('')}</ul></section>
  <section class="sec"><h2>Itinerario</h2><dl class="card kv">
    <dt>Fecha de inicio</dt><dd>${E.human(S.profile.startDate)} ${E.parse(S.profile.startDate).getFullYear()}</dd>
    <dt>Nivel actual</dt><dd>Estudiando ${sm.level} · acreditado: ${sm.certified || 'ninguno'}</dd>
    <dt>Nivel objetivo</dt><dd>B1</dd>
    <dt>Progreso</dt><dd>${pct(sm.pct)} del itinerario (${sm.doneH} de ${sm.total} h estimadas)</dd>
    <dt>Horas acumuladas</dt><dd>${sm.studied.toFixed(1).replace('.', ',')} h de estudio activo</dd>
    <dt>Objetivos de la semana</dt><dd>${esc(p.sessions.map(s => s.objective).join(' · '))}</dd>
    <dt>Unidades pendientes</dt><dd>${pending.length} de ${C.modules.length}</dd>
    <dt>Fecha estimada B1</dt><dd>${fc.levels.B1.date ? E.humanY(fc.levels.B1.date) : '—'} <span class="tiny mut">(orientativa)</span></dd>
    <dt>Próximos hitos</dt><dd>${esc(milestones.join(' · ') || '—')}</dd>
    <dt>Evaluaciones previstas</dt><dd>${revDue.length ? esc(revDue.map(r => `Repaso de ${r.m.title}: ${E.human(r.due)}`).join(' · ')) : 'Repasos: se programan al superar cada módulo'}${nextExam ? ` · ${esc(nextExam.title)} al completar ${esc(nextExam.level)}` : ''}</dd>
  </dl></section>
  <section class="sec card"><h3>Ajustes del plan</h3>
    <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,170px),1fr))">
      <label>Sesión 1${sel(0)}</label><label>Sesión 2${sel(1)}</label><label>Sesión 3${sel(2)}</label><label>Sesión 4${sel(3)}</label>
    </div>
    <label style="display:block;margin-top:12px">Tiempo semanal<select id="wmin" data-set="wmin">${[60, 90, 120, 180, 240].map(v => `<option value="${v}" ${v === (S.profile.weeklyMin || 120) ? 'selected' : ''}>${v / 60} h</option>`).join('')}</select></label>
    <p class="tiny mut" style="margin:8px 0 0">El total semanal nunca supera lo que elijas aquí.</p></section>`;
}

function viewSession(key) {
  const p = plan(), s = p.sessions.find(x => x.key === key); if (!s) return viewNotFound();
  const r = S.weeks[p.week]?.sessions?.[key] || {}, acts = r.acts || {}, active = ui.session === key;
  return `${backLink('#plan', 'Mi plan')}
  <section class="sec"><span class="chip">${E.DAYS[E.parse(s.date).getDay()]} ${E.human(s.date)} · ${s.minutes} min</span><h1 style="margin-top:10px">${esc(s.title)}</h1>
    <p><strong>Objetivo:</strong> ${esc(s.objective)}</p><p class="mut"><strong>Resultado esperado:</strong> ${esc(s.expected)}</p>
    <p class="small">Tiempo dedicado: ${r.min || 0} de ${s.minutes} min${active ? ' · la sesión está en marcha y cuenta el tiempo activo' : ''}.</p>
    ${s.done ? '<p class="chip done">Sesión hecha</p>' : active ? '' : `<button class="btn pri" data-act="sessstart" data-k="${key}">Empezar la sesión</button>`}</section>
  <section class="sec"><h2>Actividades</h2>${s.acts.map((a, i) => `<div class="card row" style="justify-content:space-between;margin-bottom:10px"><div><strong>${i + 1}. ${esc(a.label)}</strong><br><span class="small mut">≈ ${a.min} min${acts[a.kind] ? ' · completada' : ''}</span></div>
      <a class="btn ${acts[a.kind] ? '' : 'pri'} sm" href="${actHref(a)}" data-act="goact" data-kind="${a.kind}" data-ref="${esc(a.ref || '')}" data-k="${key}">${acts[a.kind] ? 'Repetir' : 'Ir'}</a></div>`).join('')}</section>
  ${!s.done && (active || r.min) ? `<section class="sec"><button class="btn" data-act="sessend" data-k="${key}">Terminar la sesión</button><p class="tiny mut">Se registra con el tiempo real dedicado (${r.min || 0} min).</p></section>` : ''}`;
}

function viewRoute() {
  const sm = summary(), st = sm.st;
  return `<section class="sec"><h1>Ruta de aprendizaje</h1><p class="mut">A0 → A1 → A2 → B1. Cada módulo se desbloquea al superar sus prerrequisitos; puedes volver a cualquier lección ya hecha.</p>${meter(sm.pct)}<p class="small mut">${pct(sm.pct)} del itinerario · ${sm.modulesDone} de ${C.modules.length} unidades</p></section>
  ${C.levels.map(lv => {
    const mods = C.modules.filter(m => m.level === lv.id);
    const h = mods.reduce((a, m) => a + m.hours, 0), dh = mods.filter(m => st[m.id] === 'done' || st[m.id] === 'review').reduce((a, m) => a + m.hours, 0);
    return `<div class="lvl"><span class="L">${lv.id}</span><div><h2 style="margin:0">${esc(lv.name)}</h2><p class="small mut" style="margin:2px 0 6px">${esc(lv.goal)}</p>${meter(h ? dh / h : 0)}</div></div>
      ${mods.map(m => {
        const s = st[m.id], ready = m.lessons.length && m.lessons.every(id => C.lessons[id]);
        const missing = m.prereq.filter(id => st[id] !== 'done').map(id => C.mod[id].title);
        const p = S.progress[m.id];
        let act = '';
        if (s === 'review') act = '<a class="btn pri sm" href="#repaso">Repasar</a>';
        else if (ready && ['available', 'progress', 'done'].includes(s)) act = `<a class="btn ${s === 'done' ? '' : 'pri'} sm" href="#leccion-${m.id}">${s === 'done' ? 'Volver a la lección' : s === 'progress' ? 'Continuar' : 'Empezar'}</a>`;
        const ls = ready ? lst(m.id, m.lessons[0]) : null;
        return `<details class="mod"><summary><span><strong>${esc(m.title)}</strong><br><span class="tiny mut">${esc(m.it)} · ${m.hours} h${m.type === 'exam' ? ' · evaluación' : ''}${!ready && m.type !== 'exam' ? ' · contenido en preparación' : ''}</span></span>${chip(s)}</summary>
          <div class="body"><p class="small">${esc(m.desc)}</p>
          ${m.prereq.length ? `<p class="tiny mut">Requiere: ${esc(m.prereq.map(id => C.mod[id].title).join(', '))}${missing.length && s === 'locked' ? ` · te falta: ${esc(missing.join(', '))}` : ''}</p>` : ''}
          ${p?.waived ? '<p class="tiny mut">Superado en la prueba de nivel; se confirmará con un repaso.</p>' : ''}
          ${ls ? `<p class="tiny mut">Fase: ${E.PHASES[Math.min(ls.phase, 6)]}${ls.consol ? ` · mejor consolidación ${pct(ls.consol.best)}` : ''}${p?.review ? ` · próximo repaso ${E.human(p.review.due)}` : ''}</p>` : ''}
          ${act}</div></details>`;
      }).join('')}`;
  }).join('')}`;
}

/* ======================= RPG: profesor, combate y equipo ======================= */
// Reglas en rpg.js. Aquí solo la interfaz. Orden en cada respuesta: registrar (onResult) → daño (battleAnswer).
function rpgP() {
  if (!S.profile) return RPG.emptyRpg();
  if (!S.profile.rpg) S.profile.rpg = { ...RPG.emptyRpg(), nobar: matchMedia('(prefers-reduced-motion: reduce)').matches };
  const r = S.profile.rpg; r.wins = r.wins || {}; r.eq = r.eq || { arma: null, casco: null, armadura: null };
  return r;
}
const heroPalNow = () => RPG.heroPal(rpgP(), C.gear);
const npcById = id => { for (const arr of Object.values(C.npcs)) { const n = arr.find(x => x.id === id); if (n) return n; } return null; };
const spr = (code, cls = '') => `<canvas class="spr ${cls}" width="16" height="16" data-spr="${esc(code)}" aria-hidden="true"></canvas>`;
const gearStat = g => [g.atk && `+${g.atk} ATQ`, g.hp && `+${g.hp} PV`, g.def && `+${g.def} DEF`].filter(Boolean).join(' · ');
function paintSprites(root = document) {
  root.querySelectorAll('canvas[data-spr]').forEach(c => {
    const [k, a, b] = c.dataset.spr.split(':'); let img = null;
    if (k === 'npc') { const n = npcById(a); if (n) img = npcFrame(n.look, n.id, b || 'down', 0); }
    else if (k === 'en') img = enemySprite(a);
    else if (k === 'hero') img = heroFrame(a || 'right', 0, heroPalNow());
    else if (k === 'ic') { const g = C.gear.find(x => x.id === a); if (g) img = iconSprite(g.icon, g.id, g.pal); }
    if (!img) return;
    const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.clearRect(0, 0, 16, 16); x.drawImage(img, 0, 0);
  });
  // Dioramas iluminados (combates y explicaciones). Con «Luces y desenfoque» apagado se ven sin luces.
  mountScenes(root, { fx: rpgP().fx !== false && !ui.fxSlow, heroPal: heroPalNow(), npc: npcById });
}

/* ---------- El profesor ---------- */
const TEACH = [
  { it: 'Ciao! Oggi impariamo una cosa nuova.', es: '¡Hola! Hoy aprendemos algo nuevo.' },
  { it: 'Ecco la regola. Leggi con calma.', es: 'Aquí tienes la regla. Léela con calma.' },
  { it: 'Guarda bene questi esempi.', es: 'Fíjate bien en estos ejemplos.' },
  { it: 'Queste parole ti serviranno in battaglia.', es: 'Estas palabras te servirán en el combate.' }
];
const AGAIN = { it: 'Coraggio! Ricominciamo insieme.', es: '¡Ánimo! Empezamos otra vez juntos.' };
function teacherHTML(lv, line, extra = '') {
  const t = npcById(C.teachers[lv]); if (!t) return '';
  return `<div class="teacher lit"><div class="tscene"><canvas class="scene" data-scene="teach" data-lv="${esc(lv)}" data-npc="${esc(t.id)}" aria-hidden="true"></canvas></div><div class="tsay"><b>${esc(t.name)}</b><p class="it" lang="it">${say(line.it)}${esc(line.it)}</p><p class="small mut" style="margin:0">${esc(line.es)}</p>${extra}</div></div>`;
}
function againNote(mid) {
  const errs = Object.entries(S.errors).filter(([t, e]) => C.tags[t]?.module === mid && e.recent?.length).flatMap(([t, e]) => e.recent.slice(0, 2).map(r => ({ t, r }))).slice(0, 3);
  return errs.length ? `<p class="small" style="margin:8px 0 0"><strong>Lo que más te costó:</strong></p><ul class="small" style="margin:4px 0 0">${errs.map(({ t, r }) => `<li>${esc(C.tags[t].label)}: «${esc(r.a)}» → «${esc(r.sol)}»</li>`).join('')}</ul>` : '';
}

/* ---------- Combate ---------- */
// El combate dura hasta que cae uno de los dos. Primero salen los ejercicios de la fase; si se acaban,
// vuelven los que has fallado y después otros de la misma lección (o del mismo punto débil).
const RANK_OF = { g: 'common', a: 'elite', c: 'boss', r: 'review', e: 'common', l: 'common' };
const dedupe = list => { const seen = new Set(); return list.filter(x => x && !seen.has(x.id) && seen.add(x.id)); };
function battleSpec(key) {
  const [kind, ref, att] = key.split(':');
  const lessonOf = id => { const m = C.mod[id]; return m && m.lessons.length && C.lessons[m.lessons[0]] ? { m, L: C.lessons[m.lessons[0]] } : null; };
  const allOf = L => dedupe([...L.guided, ...L.autonomous, ...L.consolidation.items]);
  let o = null;
  if (kind === 'g' || kind === 'a' || kind === 'c') {
    const x = lessonOf(ref);
    if (x) {
      const items = kind === 'g' ? x.L.guided : kind === 'a' ? x.L.autonomous : E.seededShuffle(x.L.consolidation.items, `${x.L.id}:c:${att}`);
      const before = kind === 'g' ? [] : kind === 'a' ? x.L.guided : [...x.L.guided, ...x.L.autonomous]; // el relleno nunca adelanta ejercicios de combates posteriores
      o = { mid: ref, ...x, items, pool: dedupe([...items, ...E.seededShuffle(before, `${x.L.id}:${kind}:${att || 1}`)]), lethal: true };
    }
  }
  if (kind === 'r') { const x = lessonOf(ref); if (x) { const items = E.pickReviewItems(x.L, 5, ref + day() + att); o = { mid: ref, ...x, items, pool: dedupe([...items, ...E.seededShuffle(allOf(x.L), ref + day() + att)]) }; } }
  if (kind === 'l') { const x = lessonOf(ref); if (x) o = { mid: ref, ...x, items: x.L.listening.questions, pool: x.L.listening.questions }; }
  if (kind === 'e') { const x = lessonOf(C.tags[ref]?.module), all = E.seededShuffle(C.byTag[ref] || [], ref + day()); o = { tag: ref, mid: x?.m.id, ...(x || {}), items: all.slice(0, 4), pool: dedupe(all), lv: x?.m.level }; }
  if (!o || !o.items.length) return null;
  const lv = o.lv || o.m?.level || ui.world || curLevel(), rank = RANK_OF[kind];
  return { key, kind, att: +att || 1, lv, rank, lethal: !!o.lethal, hints: kind === 'g', shuffle: kind !== 'g', ...o, byId: Object.fromEntries(o.pool.map(x => [x.id, x])), enemy: C.enemies[lv]?.[rank === 'review' ? 'elite' : rank] };
}
const lessonBattle = sp => ['g', 'a', 'c'].includes(sp.kind);
function savedBattle(sp) {
  if (!lessonBattle(sp)) return null;
  const s = lst(sp.mid, sp.L.id)?.bt?.[sp.kind];
  const ok = s && (s.v === 3 || (s.v === 2 && !s.pend)); // v2 (con barra de ritmo): vale si no quedaba un golpe pendiente de la barra
  return ok && (sp.kind !== 'c' || s.attempt === sp.att) ? s : null;
}
function persistBattle(B, resolved = false) {
  if (!lessonBattle(B.spec) || B.b.result === 'dead') return; // tras caer, la lección ya se ha reiniciado
  const ls = lst(B.spec.mid, B.spec.L.id, true); ls.bt = ls.bt || {};
  ls.bt[B.spec.kind] = { v: 3, attempt: B.spec.att, b: { ...B.b }, seq: B.seq, wrongQ: B.wrongQ, started: B.phase !== 'intro', resolved, loot: B.loot || null, said: B.said, streak: B.streak };
  saveP(B.spec.mid);
}
// Siguiente ejercicio: los de la fase sin usar → un fallo de este combate (no de los 2 últimos turnos) → el resto del grupo.
function pickItem(B) {
  const sp = B.spec, used = new Set(B.seq), last = B.seq.slice(-2);
  const fresh = sp.items.find(x => !used.has(x.id)); if (fresh) return fresh.id;
  const w = B.wrongQ.find(id => !last.includes(id) && sp.byId[id]); if (w) { B.wrongQ = B.wrongQ.filter(x => x !== w); return w; }
  const extra = sp.pool.find(x => !used.has(x.id)); if (extra) return extra.id;
  const cand = sp.pool.filter(x => !last.includes(x.id)), list = cand.length ? cand : sp.pool;
  return list[(B.seq.length * 7 + 3) % list.length].id;
}
function ensureItem(B) { while (B.seq.length <= B.b.turn) B.seq.push(pickItem(B)); }
const curItem = B => { ensureItem(B); return B.spec.byId[B.seq[B.b.turn]]; };
const curKey = B => `${B.key}|${curItem(B).id}~${B.b.turn}`;
function battle(key) {
  if (ui.bt[key]) return ui.bt[key];
  const spec = battleSpec(key); if (!spec) return null;
  const ps = RPG.stats(rpgP(), C.gear, spec.lv);
  const B = { key, spec, b: RPG.newBattle({ rank: spec.rank, lv: spec.lv, stats: ps, lethal: spec.lethal }), seq: [], wrongQ: [], phase: 'intro', k: null, ev: null, loot: null, anim: null, said: {}, streak: 0, talk: null };
  const sv = savedBattle(spec);
  if (sv) { // una recarga no cura ni repite turnos
    Object.assign(B.b, sv.b); B.seq = (sv.seq || []).filter(id => spec.byId[id]); B.wrongQ = sv.wrongQ || []; B.loot = sv.loot; B.said = sv.said || {}; B.streak = sv.streak || 0;
    if (sv.resolved && !B.b.over) RPG.next(B.b);
    B.phase = B.b.over ? 'end' : sv.started ? 'ask' : 'intro';
  }
  return (ui.bt[key] = B);
}
function battleAnswer(key, k, res, unknown) {
  const B = ui.bt[key]; if (!B || B.phase !== 'ask') return;
  const ps = RPG.stats(rpgP(), C.gear, B.spec.lv);
  const kind = unknown ? 'unknown' : res.ok ? 'ok' : res.near ? 'near' : 'wrong';
  B.k = k;
  document.activeElement?.blur?.(); // en el móvil, cierra el teclado
  const item = curItem(B), noAI = kind === 'wrong' && item.type === 'translate' && !ui.aiOK;
  // Sin el profesor IA no se pueden comprobar otras traducciones válidas: el turno no cuenta (ni daño ni cura) y el ejercicio vuelve a salir.
  B.ev = noAI ? { kind: 'neutral', dmg: 0, hurt: 0, heal: 0, win: false, dead: false } : RPG.resolve(B.b, ps, kind);
  if (kind === 'ok' || kind === 'near') { B.streak++; B.phase = 'hit'; B.anim = 'foe'; B.ev.grade = kind === 'ok' ? 'auto' : 'near'; }
  else { B.streak = 0; B.wrongQ.push(curItem(B).id); B.phase = 'fb'; } // el ejercicio fallado volverá a salir
  B.talk = battleTalk(B, B.ev);
  persistBattle(B, true);
  if (B.b.result === 'dead' && !(item.type === 'translate' && ui.aiOK)) resetLesson(B.spec.mid, key); // la lección vuelve a 0 en cuanto caes (recargar no lo evita); con IA, se espera a que pueda revisar la traducción
  renderBattle(key);
}
// Minidiálogos: el enemigo (y a veces el estudiante) comentan los momentos clave del combate, en italiano de su nivel.
function battleTalk(B, ev) {
  const en = B.spec.enemy, t = en?.talk || {}, hero = C.rpgHero?.[B.spec.lv] || {}, b = B.b, said = B.said;
  const once = k => (said[k] ? null : (said[k] = 1, k));
  if (ev.kind === 'neutral') return null;
  let k = null;
  if (ev.win) k = 'ko';
  else if (ev.heal > 0) k = 'heal';
  else if (ev.kind === 'ok' || ev.kind === 'near') {
    const left = RPG.enemyLeft(b), max = RPG.enemyMax(b);
    if (left <= (b.unit || 10) && !RPG.hitsShort(b)) k = once('last');
    if (!k && left <= max / 2) k = once('half');
    if (!k && B.streak >= 3 && B.streak % 3 === 0) k = said.streak === B.b.turn ? null : (said.streak = B.b.turn, 'streak');
  } else if (b.php > 0 && b.php <= b.phpMax * 0.35) k = once('low');
  if (!k || !t[k]) return null;
  return { k, foe: t[k], me: k === 'ko' ? null : hero[k] || null };
}
const TALK_LABEL = { half: 'A mitad de combate', streak: 'Racha de aciertos', heal: 'El enemigo se cura', low: 'Te queda poca vida', last: 'A punto de caer', ko: 'Derrotado' };
function battleNext(key) {
  const B = ui.bt[key]; if (!B || !['hit', 'hurt'].includes(B.phase)) return;
  if (B.b.over) { endBattle(B); return; }
  RPG.next(B.b); ensureItem(B);
  B.phase = 'ask'; B.k = null; B.ev = null; B.talk = null; B.taunt = null; persistBattle(B); renderBattle(key);
}
function battleOk(key) { // «Entendido» tras leer la explicación de un fallo
  const B = ui.bt[key]; if (!B || B.phase !== 'fb') return;
  if (ui.ex[B.k]?.ok && B.ev.kind === 'wrong') { // la IA ha validado la traducción: el fallo se convierte en acierto
    const ps = RPG.stats(rpgP(), C.gear, B.spec.lv);
    B.ev = RPG.overturn(B.b, ps, B.ev); B.ev.grade = 'ai'; B.phase = 'hit'; B.anim = 'foe'; B.streak = 1;
    B.wrongQ = B.wrongQ.filter(id => id !== curItem(B).id); B.talk = battleTalk(B, B.ev);
  } else if (B.ev.kind === 'neutral') { B.phase = 'hurt'; B.anim = null; B.taunt = null; }
  else { B.phase = 'hurt'; B.anim = 'me'; const tt = B.spec.enemy?.taunts || []; B.taunt = B.talk ? null : tt.length ? tt[B.b.turn % tt.length] : null; if (B.b.result === 'dead' && curItem(B).type === 'translate' && ui.aiOK) resetLesson(B.spec.mid, key); } // con IA, la caída por una traducción se aplica aquí, tras poder revisarla
  persistBattle(B, true); renderBattle(key);
}
function endBattle(B) {
  const { spec, b } = B;
  B.phase = 'end';
  if (b.result === 'win') {
    const R = rpgP(), item = RPG.nextLoot(R, C.gear, spec.lv);
    R.wins[spec.lv] = (R.wins[spec.lv] || 0) + 1; B.loot = item?.id || null; save('profile');
  }
  if (spec.kind === 'c' && b.result === 'win') consolEnd(spec.mid, b);
  if (spec.kind === 'r') reviewEnd(spec.mid, b);
  if (spec.kind === 'l') listenEnd(spec.mid, b);
  persistBattle(B, true);
  render();
}
function consolEnd(mid, b) {
  const m = C.mod[mid], L = C.lessons[m.lessons[0]], ls = lst(mid, L.id, true), p = prog(mid, true), score = RPG.accuracy(b);
  ls.consol = { best: Math.max(ls.consol?.best || 0, score), last: score, attempts: (ls.consol?.attempts || 0) + 1, at: day(), won: true };
  ls.phase = 7; // vencer al jefe (con al menos un 80 % de aciertos) es aprobar
  if (!p.doneAt) { p.doneAt = day(); p.review = E.reviewAfterPass(0, day()); }
  if (p.needsReview) { p.needsReview = false; p.review = E.reviewAfterPass(0, day()); }
  saveP(mid); recEval('consolidation', mid, score); markAct('consolidation');
}
function reviewEnd(mid, b) {
  const p = prog(mid, true), score = RPG.accuracy(b);
  if (b.result === 'win') { p.needsReview = false; p.review = E.reviewAfterPass((p.review?.step ?? 0) + 1, day()); }
  else { p.needsReview = true; p.review = { step: 0, due: E.addDays(day(), 2) }; }
  saveP(mid); recEval('review', mid, score); markAct('reviews');
}
function listenEnd(mid, b) {
  const L = C.lessons[C.mod[mid].lessons[0]], ls = lst(mid, L.id, true), score = RPG.accuracy(b);
  ui.listen[mid] = { ...(ui.listen[mid] || {}), finished: true };
  ls.listening = { score, at: day(), audio: ui.ttsOK }; saveP(mid);
  addWords(L.listening.vocab); recEval('listening', mid, score); markAct('listening');
}
function resetLesson(mid, keep) {
  const m = C.mod[mid], L = C.lessons[m.lessons[0]], p = prog(mid, true), old = p.lessons[L.id] || {};
  p.lessons[L.id] = { phase: 0, guided: {}, autonomous: {}, consol: old.consol, deaths: (old.deaths || 0) + 1, bt: {} };
  for (const k of Object.keys(ui.ex)) if (k.startsWith(`g:${mid}|`) || k.startsWith(`a:${mid}|`) || k.startsWith(`c:${mid}:`)) delete ui.ex[k];
  for (const k of Object.keys(ui.bt)) if (k !== keep && (k === 'g:' + mid || k === 'a:' + mid || k.startsWith(`c:${mid}:`))) delete ui.bt[k];
  delete ui.quiz[mid]; ui.page[mid] = 0;
  saveP(mid);
}
function battleRestart(key) {
  const B = ui.bt[key]; if (!B) return;
  for (const k of Object.keys(ui.ex)) if (k.startsWith(key + '|')) delete ui.ex[k];
  delete ui.bt[key];
  if (lessonBattle(B.spec)) { const ls = lst(B.spec.mid, B.spec.L.id, true); if (ls.bt) delete ls.bt[B.spec.kind]; saveP(B.spec.mid); }
  render();
}
const battleId = key => 'bt_' + keyId(key);
const KIND_LABEL = { g: 'Práctica guiada', a: 'Práctica autónoma', c: 'Consolidación', r: 'Repaso', e: 'Punto débil', l: 'Escucha' };
const finePointer = () => matchMedia('(hover: hover) and (pointer: fine)').matches;
function syncBattling() { document.documentElement.classList.toggle('battling', !!document.querySelector('.bscreen')); }
// Enfoca lo que toca en la pantalla de combate (el campo de texto solo con ratón: en el móvil abriría el teclado).
function focusBattle(root = document) {
  const f = root.querySelector('.bscreen [data-focus]'); if (!f) return;
  if (f.tagName === 'INPUT' && !finePointer()) return;
  f.focus({ preventScroll: true });
}
function renderBattle(key) {
  const el = document.getElementById(battleId(key)); if (!el) { render(); return; }
  el.outerHTML = battleHTML(key, { open: true });
  const nel = document.getElementById(battleId(key)); if (!nel) return;
  paintSprites(nel); syncBattling();
  const B = ui.bt[key];
  if (B && B.lastPhase !== B.phase) { B.lastPhase = B.phase; const p = nel.querySelector('.bpanel'); if (p) p.scrollTop = 0; }
  if (!$('#layer .modal')) focusBattle(nel);
  if (B && rpgP().fast && !B.b.over && !B.talk && (B.phase === 'hit' || B.phase === 'hurt')) { const t = B.b.turn, ph = B.phase; setTimeout(() => { if (ui.bt[key] === B && B.b.turn === t && B.phase === ph) battleNext(key); }, ph === 'hit' ? 900 : 1100); }
  if (B?.spec.kind === 'g' || B?.spec.kind === 'a') { const lf = $('#lfoot'); if (lf) lf.outerHTML = lessonFoot(B.spec.mid); }
}
function rulesHTML(sp) {
  const win = sp.kind === 'c' ? 'superas la lección y te llevas botín' : sp.kind === 'r' ? 'superas el repaso y te llevas botín' : sp.kind === 'g' || sp.kind === 'a' ? 'te llevas botín y pasas al siguiente enemigo' : 'te llevas botín';
  const dead = sp.lethal ? 'vuelves al mundo y la lección empieza de cero (tus errores quedan apuntados para repasar)' : sp.kind === 'r' ? 'te desmayas: el repaso queda pendiente, pero no pierdes nada más' : 'te desmayas, pero en la palestra no se pierde nada';
  return `<ul class="rules"><li><b>El combate dura hasta que cae uno de los dos.</b></li><li><b>Si aciertas</b>, atacas y le quitas vida.</li><li><b>Si fallas</b>, lees la explicación y te ataca. Ese ejercicio volverá a salir.</li><li><b>Para derribarlo necesitas al menos un 80 % de aciertos.</b> Si un fallo te deja por debajo, el enemigo se cura justo los golpes que tendrás que recuperar: su barra siempre dice la verdad.</li><li><b>Si lo derribas</b>, ${win}.</li><li><b>Si te quedas sin vida</b>, ${dead}.</li></ul>`;
}
const aciertos = n => n === 1 ? 'te falta 1 acierto' : `te faltan ${n} aciertos`;
const HIT_TXT = ['¡Golpe!', '¡Buen golpe!', '¡Toma!', '¡Directo!', '¡Así se hace!'];
function talkHTML(B) {
  const t = (B.phase === 'hit' || B.phase === 'hurt') && B.talk; if (!t) return '';
  return `<div class="btalk"><span class="tiny mut">${esc(TALK_LABEL[t.k] || '')}</span><p lang="it"><b>${esc(B.spec.enemy?.name || 'Enemigo')}:</b> «${esc(t.foe.it)}» <span class="mut">${esc(t.foe.es)}</span></p>${t.me ? `<p lang="it"><b>Tú:</b> «${esc(t.me.it)}» <span class="mut">${esc(t.me.es)}</span></p>` : ''}</div>`;
}
// Estallido de píxeles con los colores del enemigo al derrotarlo.
function burstHTML(art) {
  const pal = Object.values(ENEMY_ART[art]?.pal || {}).filter(c => c && c !== '#2e2019' && c !== '#120607'), cols = pal.length ? pal : ['#f2c94c'];
  let h = '';
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + (i % 3) * 0.21, d = 46 + ((i * 37) % 54), sz = 5 + ((i * 7) % 6);
    h += `<i style="--dx:${Math.round(Math.cos(a) * d)}px;--dy:${Math.round(Math.sin(a) * d - 14)}px;--r:${(i * 47) % 360}deg;--s:${sz}px;--c:${cols[i % cols.length]};--t:${(i % 5) * 0.03}s"></i>`;
  }
  return `<span class="burst" aria-hidden="true">${h}</span><span class="ko-glow" aria-hidden="true"></span>`;
}
// Botón de la barra de acciones. o: { pri, key (atajo), kbd (texto de la tecla), dis, href }
function abtn(label, act, data = {}, o = {}) {
  const tag = o.href ? 'a' : 'button', attrs = Object.entries(data).map(([k, v]) => `data-${k}="${esc(String(v))}"`).join(' ');
  return `<${tag} class="btn ${o.pri ? 'pri' : 'sm'}"${o.href ? ` href="${o.href}"` : ''}${act ? ` data-act="${act}"` : ''} ${attrs}${o.key ? ` data-key="${o.key}"` : ''}${o.pri ? ' data-primary data-focus' : ''}${o.dis ? ' disabled' : ''}>${label}${o.kbd ? `<kbd>${o.kbd}</kbd>` : ''}</${tag}>`;
}
function battleActs(B) {
  const { spec: sp, b } = B, K = B.key, out = [], L = (...a) => out.push(abtn(...a));
  let hint = '';
  if (sp.kind === 'l' && (B.phase === 'intro' || B.phase === 'ask')) ui.ttsOK ? L('Escuchar', 'play', { m: sp.mid, r: 1 }, { key: 'l', kbd: 'L' }) : L('Leer el diálogo', 'bdialog', { m: sp.mid }, { key: 'l', kbd: 'L' });
  if (B.phase === 'intro') { if (sp.L && sp.kind !== 'l') L(sp.L.reading ? 'Texto' : 'Regla', 'bteach', { b: K }, { key: 'r', kbd: 'R' }); L('¡A luchar!', 'bstart', { b: K }, { pri: 1, kbd: '⏎' }); }
  else if (B.phase === 'ask') {
    const ex = curItem(B), k = curKey(B), st = ui.ex[k] || {};
    if (sp.L && sp.kind !== 'l') L(sp.L.reading ? 'Texto' : 'Regla', 'bteach', { b: K }, { key: 'r', kbd: 'R' });
    if (sp.hints && ex.hint && !st.hint) L('Pista', 'hint', { k }, { key: 'p', kbd: 'P' });
    L('No lo sé', 'bunk', { b: K }, { key: 'n', kbd: 'N' });
    if (ex.type === 'order') { const n = (st.built || []).length; L('Borrar', 'unchip', { k }, { key: 'backspace', kbd: '⌫', dis: !n }); L('Comprobar', 'submit', { k }, { pri: 1, kbd: '⏎', dis: n !== ex.words.length }); hint = `Teclas 1-${Math.min(9, ex.words.length)}: palabras`; }
    else if (ex.type === 'fill' || ex.type === 'translate') L('Comprobar', 'submit', { k }, { pri: 1, kbd: '⏎' });
    else hint = `Elige: teclas 1-${Math.min(9, (ex.type === 'mc' ? ex.options : ex.sentence.split(' ')).length)} o flechas`;
  }
  else if (B.phase === 'hit') L(b.over ? 'Ver el resultado' : 'Siguiente', 'bnext', { b: K }, { pri: 1, kbd: '⏎' });
  else if (B.phase === 'fb') L('Entendido', 'bok', { b: K }, { pri: 1, kbd: '⏎' });
  else if (B.phase === 'hurt') b.result === 'dead' ? L('Volver al mundo', 'bdead', { b: K }, { pri: 1, kbd: '⏎' }) : L(b.over ? 'Ver el resultado' : 'Siguiente', 'bnext', { b: K }, { pri: 1, kbd: '⏎' });
  else if (B.phase === 'end') endActs(B, L);
  return `${hint ? `<span class="bhint">${hint}</span>` : ''}${out.join('')}`;
}
const nextEnemyOf = sp => C.enemies[sp.lv]?.[sp.kind === 'g' ? 'elite' : 'boss'] || null;
function endActs(B, L) {
  const { spec: sp, b } = B, K = B.key, win = b.result === 'win';
  if (b.result === 'dead') { L('Volver al mundo', 'bdead', { b: K }, { pri: 1, kbd: '⏎' }); return; }
  if (sp.kind === 'g' || sp.kind === 'a') { L('Repetir', 'brestart', { b: K }); L(`Siguiente enemigo: ${esc(nextEnemyOf(sp)?.name || '')} ▶`, 'step', { m: sp.mid, s: sp.kind === 'g' ? 5 : 6 }, { pri: 1, kbd: '⏎' }); }
  if (sp.kind === 'c') {
    L('Escucha', '', {}, { href: `#escucha-${sp.mid}` });
    if (ui.aiOK) L('Escritura', '', {}, { href: `#escritura-${sp.mid}` });
    const nx = E.currentModule(C, S.progress);
    if (nx && nx.id !== sp.mid && nx.lessons.length && C.lessons[nx.lessons[0]]) L('Siguiente caseta ▶', '', {}, { href: `#leccion-${nx.id}` });
    L('Volver al mundo', '', {}, { href: worldHref(sp.m.level), pri: 1, kbd: '⏎' });
  }
  if (sp.kind === 'r') { if (win) L('Cerrar', 'bclose', { b: K }, { pri: 1, kbd: '⏎' }); else { L('Ver la teoría', 'theory', { m: sp.mid }, { href: `#leccion-${sp.mid}` }); L('Cerrar', 'bclose', { b: K }); L('Otro intento', 'revretry', { m: sp.mid }, { pri: 1, kbd: '⏎' }); } }
  if (sp.kind === 'e') { L('Repetir', 'brestart', { b: K }); L('Cerrar', 'bclose', { b: K }, { pri: 1, kbd: '⏎' }); }
  if (sp.kind === 'l') { L('Repetir', 'brestart', { b: K }); L('Ver la transcripción', 'bclose', { b: K }, { pri: 1, kbd: '⏎' }); }
}
// Fuera de las lecciones (repasos, puntos débiles, escuchas) cada combate empieza con una tarjeta que lo abre a pantalla completa.
function launcherHTML(B) {
  const { spec: sp, b } = B, en = sp.enemy || { name: 'Enemigo', es: '', art: 'bruco' };
  const st = B.phase === 'end' ? (b.result === 'win' ? 'Ganado' : 'Te desmayaste') : B.phase === 'intro' ? '' : `En curso · turno ${b.turn + 1}`;
  return `<div class="blaunch" data-world="${sp.lv}">${spr('en:' + en.art, 'big')}<div class="bl-t"><b>${esc(en.name)}</b><small>${esc(en.es)} · ${esc(RPG.RANKS[sp.rank].label)}${st ? ' · ' + st : ''}</small></div><button class="btn pri" data-act="bopen" data-b="${esc(B.key)}">${B.phase === 'intro' ? '¡A luchar!' : B.phase === 'end' ? 'Ver' : 'Continuar'} ▶</button></div>`;
}
function battleHTML(key, o = {}) {
  const B = battle(key); if (!B) return '<p class="small mut">No hay ejercicios para este combate.</p>';
  if (!o.open && ui.arenaKey !== key) return launcherHTML(B);
  const { spec: sp, b } = B, en = sp.enemy || { name: 'Enemigo', es: '', art: 'bruco' }, ps = RPG.stats(rpgP(), C.gear, sp.lv);
  const left = RPG.enemyLeft(b), anim = B.anim, n = RPG.answered(b), acc = RPG.accuracy(b); B.anim = null;
  const w = ps.eq.find(g => g.slot === 'arma');
  const pop = B.ev && ['hit', 'hurt'].includes(B.phase) ? (B.phase === 'hit' ? `<span class="pop foe">-${B.ev.dmg}</span>` : `${B.ev.hurt ? `<span class="pop me">-${B.ev.hurt}</span>` : ''}${B.ev.heal ? `<span class="pop heal">+${B.ev.heal}</span>` : ''}`) : '';
  const dying = B.phase === 'hit' && B.ev?.win, won = B.b.result === 'win' && B.phase === 'end', emax = RPG.enemyMax(b);
  const talk = (B.phase === 'hit' || B.phase === 'hurt') && B.talk ? B.talk : null;
  const bubble = (who, t) => (t ? `<div class="say ${who}" lang="it" aria-hidden="true">${esc(t.it)}</div>` : '');
  const K = esc(key);
  const EXK = { g: 'Examen · Parte 1: lectura', a: 'Examen · Parte 2: gramática', c: 'Examen · Parte 3: final' };
  const title = `${esc((sp.m?.type === 'exam' && EXK[sp.kind]) || KIND_LABEL[sp.kind] || 'Combate')}${sp.L ? ` · ${esc(sp.L.title)}` : sp.tag ? ` · ${esc(C.tags[sp.tag]?.label || '')}` : ''}`;
  const score = B.phase === 'intro' ? 'Objetivo: 80 % de aciertos' : `Turno ${b.turn + 1}${b.turn >= sp.items.length ? ' (repaso)' : ''} · ${b.hits + b.near}/${n}${n ? ` · <b class="${acc >= RPG.FLOOR ? 'okc' : 'noc'}">${Math.round(acc * 100)} %</b>` : ''} <small>mín. 80 %</small>`;
  const top = `<div class="btop"><span class="bt-t">${title}</span><span class="bscore">${score}</span><button class="bmb" data-act="bmenu" data-b="${K}" aria-haspopup="menu">☰ Menú<kbd>Esc</kbd></button></div>`;
  const arena = `<div class="arena ${anim ? 'hit-' + anim : ''} ${dying ? 'dying' : ''} ${won ? 'won' : ''} ${B.phase === 'hurt' && B.ev?.heal ? 'healed' : ''}">
      <canvas class="scene" data-scene="battle" data-lv="${sp.lv}" data-key="${K}" data-art="${esc(en.art)}" data-anim="${anim || ''}" data-won="${won ? 1 : 0}" aria-hidden="true"></canvas><div class="hud foe"><b>${esc(en.name)}</b><small>${esc(en.es)} · ${esc(RPG.RANKS[sp.rank].label)}</small><div class="hpbar"><i style="width:${Math.round(left / emax * 100)}%"></i></div><small>PV ${left}/${emax} · quita ${b.atkE}</small></div>
      <div class="fighter me">${spr('hero:right', 'hero')}${w ? spr('ic:' + w.id, 'weapon') : ''}${anim === 'me' ? '<i class="fx-claw" aria-hidden="true"><b></b><b></b><b></b></i>' : ''}${bubble('me', talk?.me)}</div>
      <div class="fighter foe rank-${sp.rank}">${spr('en:' + en.art, 'enemy')}${anim === 'foe' ? '<i class="fx-slash" aria-hidden="true"></i><i class="fx-impact" aria-hidden="true"></i>' : ''}${dying ? burstHTML(en.art) : ''}${bubble('foe', talk?.foe)}</div>${pop}
      <div class="hud me"><b>Tú</b><div class="hpbar me"><i style="width:${Math.round(b.php / b.phpMax * 100)}%"></i></div><small>PV ${b.php}/${b.phpMax} · ATQ ${ps.atk} · DEF ${ps.def}</small></div>
    </div>`;
  let panel = '';
  const inb = { noFb: true, rep: b.turn, inb: true };
  if (B.phase === 'intro') panel = `<p class="bsay"><b>¡${esc(en.name)} te corta el paso!</b> <span class="mut">(${esc(en.es)})</span></p>${rulesHTML(sp)}`;
  else if (B.phase === 'ask') panel = exHTML(curItem(B), key, { ...inb, hints: sp.hints, shuffle: sp.shuffle });
  else if (B.phase === 'hit') {
    const item = curItem(B), st = ui.ex[B.k] || {};
    panel = `${talkHTML(B)}<p class="bmsg">${B.ev.kind === 'near' ? 'Casi: revisa tildes y apóstrofos. Medio golpe.' : B.ev.grade === 'ai' ? 'La IA da por buena tu traducción: ¡golpe!' : HIT_TXT[b.turn % HIT_TXT.length]} <b>${B.ev.dmg}</b> de daño.${B.ev.win ? ` <b>¡Has derribado a ${esc(en.name)}!</b>` : RPG.hitsShort(b) ? ` Para llegar al 80 % ${aciertos(RPG.hitsShort(b))}.` : ''}</p>${exHTML(item, key, inb)}${fbHTML(item, st, B.k)}`;
  } else if (B.phase === 'fb') {
    const item = curItem(B), st = ui.ex[B.k] || {};
    panel = `${fbHTML(item, st, B.k)}${exHTML(item, key, inb)}`;
  } else if (B.phase === 'hurt') {
    const t = B.taunt;
    if (B.ev.kind === 'neutral') panel = `<p class="bmsg"><b>Este turno no cuenta.</b> Sin el profesor IA no puedo comprobar si tu traducción también es válida: compárala con las respuestas aceptadas. Ni te hace daño ni se cura, y el ejercicio volverá a salir.</p>`;
    else panel = `${talkHTML(B)}${t ? `<p class="bsay" lang="it">«${esc(t.it)}» <span class="mut">${esc(t.es)}</span></p>` : ''}<p class="bmsg">${esc(en.name)} te hace <b>${B.ev.hurt}</b> de daño.${B.ev.heal ? ` Has bajado del 80 %: <b>se cura ${B.ev.heal} PV</b> (${aciertos(RPG.hitsShort(b))}).` : ''}</p>
      ${b.result === 'dead' ? `<div class="card dead"><h3>Te has quedado sin vida</h3><p>Vuelves al mundo y pierdes lo avanzado en esta caseta: empezarás otra vez por la introducción y los tres combates, y ${esc(npcById(C.teachers[sp.lv])?.name || 'tu profesor')} te lo explicará de nuevo. <b>Conservas</b> tu equipo y tu botín, las demás casetas y tus errores, que quedan apuntados en «Puntos débiles» y en los repasos.</p></div>` : ''}`;
  } else if (B.phase === 'end') panel = endHTML(B);
  return `<section class="battle bscreen" id="${battleId(key)}" data-world="${sp.lv}" data-b="${K}" role="dialog" aria-modal="true" aria-label="Combate contra ${esc(en.name)}"><div class="bframe">${top}${arena}<div class="bpanel bturn" aria-live="polite">${panel}</div><div class="bact">${battleActs(B)}</div></div></section>`;
}
function lootHTML(id) {
  const g = C.gear.find(x => x.id === id); if (!g) return '';
  const on = rpgP().eq[g.slot] === g.id;
  return `<div class="loot">${spr('ic:' + g.id, 'big')}<div><p class="small mut" style="margin:0">Botín · ${esc(RPG.SLOT_LABEL[g.slot])}</p><p style="margin:2px 0"><b lang="it">${esc(g.name)}</b> <span class="mut">(${esc(g.es)})</span></p><p class="small" style="margin:0">${gearStat(g)}</p></div>${on ? '<span class="chip done">Equipado</span>' : `<button class="btn sm pri" data-act="equip" data-id="${g.id}" data-key="e">Equipar<kbd>E</kbd></button>`}</div>`;
}
function codeMini(title = 'Nuevo código de progreso') {
  if (!S.profile) return '';
  const c = progressCode();
  return `<div class="codemini codecard"><span class="small">${esc(title)}</span><p class="code" aria-label="Código de progreso">${esc(c)}</p><button class="btn sm" data-act="copycode" data-c="${esc(c)}" data-key="c">Copiar<kbd>C</kbd></button></div>`;
}
function endHTML(B) {
  const { spec: sp, b } = B, en = sp.enemy || { name: 'El enemigo' }, score = `${b.hits + b.near} de ${RPG.answered(b)} aciertos (${pct(RPG.accuracy(b))}) en ${RPG.answered(b)} turnos`;
  if (b.result === 'dead') return `<div class="card dead"><h3>Te has quedado sin vida</h3><p>${score}. Esta lección vuelve a empezar desde la explicación.</p></div>`;
  const win = b.result === 'win';
  let h = win ? `<h3>¡Victoria!</h3><p>Has derribado a ${esc(en.name)}. ${score}.</p>${B.loot ? lootHTML(B.loot) : '<p class="small mut">Ya tienes todo el equipo de este mundo.</p>'}`
    : `<h3>Te has desmayado</h3><p>${score}. ${sp.kind === 'r' ? 'El repaso queda pendiente: vuelve a intentarlo cuando quieras.' : 'En la palestra no se pierde nada: puedes volver a intentarlo.'}</p>`;
  const nx = nextEnemyOf(sp);
  if ((sp.kind === 'g' || sp.kind === 'a') && win && nx) h += `<p class="small">Siguiente enemigo: <b>${esc(nx.name)}</b> (${esc(nx.es)}), ${sp.kind === 'g' ? 'el élite de la práctica autónoma, sin pistas' : 'el jefe del mundo: vencerlo es aprobar la lección'}.</p>`;
  if (sp.kind === 'c' && win) h += `<div class="card lpass"><h3>${sp.m?.type === 'exam' ? `Examen superado: nivel ${esc(sp.m.level)} reconocido` : 'Lección superada'}</h3><ul>${sp.L.summary.map(x => `<li>${md(x)}</li>`).join('')}</ul>${sp.m?.hours && sp.m.type !== 'exam' ? `<p class="small mut" style="margin:6px 0 0">Este módulo prevé unas ${sp.m.hours} h en total: la lección es el primer paso. Consolídalo con la escucha, la palestra del mundo, las tarjetas y los repasos, que volverán a traer estos ejercicios.</p>` : ''}</div>${codeMini()}`;
  if (sp.kind === 'r' && win) h += `<p class="small">Superado. Próximo repaso: ${E.human(S.progress[sp.mid]?.review?.due)}.</p>`;
  return `<div class="bend ${win ? 'win' : ''}">${h}</div>`;
}

/* ---------- Menús con teclado (combate y lección) ---------- */
// items: { label, sub, act, data, href, disabled, keep } · cada opción lleva su número (1-9) como atajo.
function kmenuHTML(title, items, foot = '') {
  const list = items.filter(Boolean).map((it, i) => {
    const n = i < 9 ? String(i + 1) : '', data = Object.entries(it.data || {}).map(([k, v]) => `data-${k}="${esc(String(v))}"`).join(' ');
    const inner = `<span class="mk" aria-hidden="true">${n}</span><span><b>${esc(it.label)}</b>${it.sub ? `<small>${esc(it.sub)}</small>` : ''}</span>`;
    return it.href ? `<a class="mi" role="menuitem" href="${it.href}"${it.act ? ` data-act="${it.act}"` : ''} ${data} data-key="${n}">${inner}</a>`
      : `<button class="mi${it.cur ? ' on' : ''}" role="menuitem" data-act="${it.act}" ${data} data-key="${n}"${it.keep ? ' data-keep' : ''}${it.disabled ? ' disabled' : ''}>${inner}</button>`;
  }).join('');
  return `<div class="kmenu" role="menu" aria-label="${esc(title)}"><h3>${esc(title)}</h3>${list}${foot ? `<p class="kfoot">${foot}</p>` : ''}</div>`;
}
function showMenu(builder) { ui.menu = builder; modal(builder()); $('#layer .kmenu .mi:not([disabled])')?.focus(); }
const KEYS_BATTLE = 'Teclado: <kbd>⏎</kbd> continuar o comprobar · <kbd>1</kbd>-<kbd>9</kbd> elegir · <kbd>←</kbd><kbd>→</kbd> moverse · <kbd>N</kbd> no lo sé · <kbd>P</kbd> pista · <kbd>R</kbd> regla · <kbd>E</kbd> equipar · <kbd>Esc</kbd> menú';
const KEYS_LESSON = 'Teclado: <kbd>→</kbd> o <kbd>⏎</kbd> siguiente · <kbd>←</kbd> anterior · <kbd>Tab</kbd> recorrer · <kbd>Esc</kbd> este menú · aquí, el número de cada opción';
function battleMenu(key) {
  return () => {
    const B = ui.bt[key]; if (!B) return kmenuHTML('Menú del combate', [{ label: 'Cerrar', act: 'closemodal' }]);
    const sp = B.spec, R = rpgP(), tg = { menu: 1, b: key }, items = [{ label: 'Seguir luchando', sub: 'También con Esc', act: 'closemodal' }];
    if (sp.L) items.push(sp.L.reading ? { label: 'Ver el texto', sub: 'La lectura del examen y el repaso del nivel (tecla R)', act: 'bteach', data: { b: key } } : { label: 'Ver la regla', sub: 'La teoría de la lección (tecla R en el combate)', act: 'bteach', data: { b: key } });
    if (sp.kind === 'l') { if (ui.ttsOK) { items.push({ label: 'Escuchar el audio', act: 'play', data: { m: sp.mid, r: 1 } }); items.push({ label: 'Escuchar más despacio', act: 'play', data: { m: sp.mid, r: 0.8 } }); } else items.push({ label: 'Leer el diálogo', act: 'bdialog', data: { m: sp.mid } }); }
    items.push({ label: `Rápido: ${R.fast ? 'sí' : 'no'}`, sub: 'El combate avanza solo tras cada golpe', act: 'bfast', data: tg, keep: 1 });
    items.push({ label: `Luces y desenfoque: ${R.fx !== false ? 'sí' : 'no'}`, sub: 'Quítalo si el móvil va lento', act: 'bfx', data: tg, keep: 1 });
    if (lessonBattle(sp)) { items.push({ label: 'Repasar la explicación', sub: 'El combate queda guardado', act: 'step', data: { m: sp.mid, s: 1 } }); items.push({ label: 'Volver al mundo', sub: 'El combate queda guardado', href: worldHref(sp.lv) }); }
    else items.push({ label: 'Cerrar el combate', sub: B.phase === 'end' || B.phase === 'intro' ? '' : 'Queda guardado mientras no salgas de esta página', act: 'bclose', data: { b: key } });
    return kmenuHTML('Menú del combate', items, KEYS_BATTLE);
  };
}
function lessonMenu(mid) {
  return () => {
    const m = C.mod[mid], L = C.lessons[m.lessons[0]], ls = lst(mid, L.id) || { phase: 0 };
    const step = ui.step[mid] ?? Math.min(ls.phase || 0, 6), reached = Math.max(ls.phase || 0, step);
    const items = phasesOf(mid).map((ph, i) => ({ label: ph, sub: i === step ? 'Estás aquí' : i > reached ? 'Aún no disponible' : i === 4 ? 'Combate contra el enemigo común' : i === 5 ? 'Combate contra el élite' : i === 6 ? 'Combate contra el jefe' : '', act: 'step', data: { m: mid, s: i }, disabled: i > reached, cur: i === step }));
    items.push({ label: 'Volver al mundo', href: worldHref(m.level) });
    items.push({ label: 'Seguir con la lección', sub: 'También con Esc', act: 'closemodal' });
    return kmenuHTML(`Lección · ${L.title}`, items, KEYS_LESSON);
  };
}

/* ---------- Equipo ---------- */
function viewGear() {
  const R = rpgP(), lv = ui.world || curLevel(), ps = RPG.stats(R, C.gear, lv), have = new Set(RPG.owned(R, C.gear).map(g => g.id));
  const slot = s => { const g = C.gear.find(x => x.id === R.eq[s] && have.has(x.id)); return `<div class="slot">${g ? spr('ic:' + g.id) : '<span class="empty-slot"></span>'}<div><small class="mut">${RPG.SLOT_LABEL[s]}</small><br>${g ? `<b lang="it">${esc(g.name)}</b> <span class="small mut">${gearStat(g)}</span>` : '<span class="mut">Vacío</span>'}</div>${g ? `<button class="btn sm" data-act="unequip" data-s="${s}">Quitar</button>` : ''}</div>`; };
  return `<section class="sec"><h1>Equipo</h1><p class="mut">Cada victoria en un mundo te da la siguiente pieza de ese mundo. La vida y la defensa ayudan siempre; el arma, solo en su mundo y en los anteriores (en mundos más difíciles cuenta tu ataque base).</p></section>
    <section class="sec card eqtop"><div class="heroview">${spr('hero:down', 'big')}${spr('hero:right', 'big')}</div><div><p style="margin:0 0 6px"><b>En el mundo ${lv}</b>: PV ${ps.hp} · ATQ ${ps.atk} · DEF ${ps.def}</p>${RPG.SLOTS.map(slot).join('')}</div></section>
    ${LEVELS.map(w => { const list = C.gear.filter(g => g.lv === w), n = R.wins[w] || 0; return `<section class="sec"><h2>${w} · ${esc(THEMES[w].name)} <span class="small mut">${n} victoria${n === 1 ? '' : 's'}</span></h2><div class="gearlist">${list.map((g, i) => have.has(g.id) ? `<div class="gcard">${spr('ic:' + g.id, 'big')}<div><b lang="it">${esc(g.name)}</b><br><span class="small mut">${esc(g.es)} · ${RPG.SLOT_LABEL[g.slot]}</span><br><span class="small">${gearStat(g)}</span></div>${R.eq[g.slot] === g.id ? '<span class="chip done">Equipado</span>' : `<button class="btn sm" data-act="equip" data-id="${g.id}">Equipar</button>`}</div>` : `<div class="gcard locked"><span class="qm">?</span><div><b>Pieza ${i + 1}</b><br><span class="small mut">${i === n ? 'La ganas con tu próxima victoria en este mundo.' : `Faltan ${i + 1 - n} victorias en este mundo.`}</span></div></div>`).join('')}</div></section>`; }).join('')}
    <section class="sec card"><h3>Ajustes del combate</h3><div class="row"><button class="btn sm" data-act="bfast" aria-pressed="${!!R.fast}">Rápido: ${R.fast ? 'sí' : 'no'}</button><button class="btn sm" data-act="bfx" aria-pressed="${R.fx !== false}">Luces y desenfoque: ${R.fx !== false ? 'sí' : 'no'}</button></div><p class="small mut">Con «Rápido», el combate avanza solo tras cada acierto. «Luces y desenfoque» activa la iluminación de los mundos y los combates; quítalo si el móvil va lento.</p></section>`;
}

/* ---------- Lección: TEORÍA → PRÁCTICA ---------- */
function theoryHTML(b) {
  if (b.t === 'p') return `<div class="theory"><p style="margin:0">${md(b.text)}</p></div>`;
  if (b.t === 'rule') return `<div class="theory"><h3>${md(b.title)}</h3><p style="margin:0">${md(b.text)}</p></div>`;
  if (b.t === 'warn') return `<div class="theory warn"><h3>${md(b.title)}</h3><p style="margin:0">${md(b.text)}</p></div>`;
  if (b.t === 'compare' || b.t === 'list') return `<div class="theory"><h3>${md(b.title || '')}</h3><ul>${b.items.map(i => `<li>${md(i)}</li>`).join('')}</ul></div>`;
  if (b.t === 'table') return `<div class="theory"><h3>${md(b.caption || '')}</h3><div class="scroll"><table class="${b.head.length > 3 ? 'stack' : ''}"><thead><tr>${b.head.map(h => `<th>${md(h)}</th>`).join('')}</tr></thead><tbody>${b.rows.map(r => `<tr>${r.map((c, i) => `<td data-l="${esc(b.head[i])}">${md(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>`;
  return '';
}
function wordRow(w) {
  return `<div class="vrow">${say(w.it.replace(' / ', ', '))}<div><span class="w">${esc(wordTitle(w))}</span> <span class="mut small">${esc(w.gram)}${w.pl ? ' · pl. ' + esc(w.pl) : ''}${w.forms ? ' · ' + esc(w.forms) : ''}</span><br><strong>${esc(w.es)}</strong>${w.pron ? `<br><span class="small mut">Pronunciación: ${esc(w.pron)}</span>` : ''}<br><span class="small"><em>${esc(w.ex)}</em> — ${esc(w.exEs)}</span>${w.note ? `<br><span class="small mut">${esc(w.note)}</span>` : ''}${w.syn || w.ant ? `<br><span class="tiny mut">${w.syn ? 'Sinónimo: ' + esc(w.syn) : ''}${w.syn && w.ant ? ' · ' : ''}${w.ant ? 'Antónimo: ' + esc(w.ant) : ''}</span>` : ''}</div></div>`;
}
function lessonFoot(mid) {
  if (Object.values(ui.bt).some(B => B.spec.mid === mid && B.spec.lethal && B.b.result === 'dead')) return '<div id="lfoot"></div>'; // tras caer, solo «Volver al mundo»
  const m = C.mod[mid], L = C.lessons[m.lessons[0]], ls = lst(mid, L.id) || { phase: 0, guided: {}, autonomous: {} };
  const step = ui.step[mid] ?? Math.min(ls.phase || 0, 6);
  let can = true, extra = '', next = '', prev = step > 0 ? `<button class="btn" data-act="step" data-m="${mid}" data-s="${step - 1}" data-lprev>◀ Anterior<kbd>←</kbd></button>` : '<span></span>';
  if (step === 1) { // la teoría se lee por páginas, como un diálogo
    const pg = ui.page[mid] || 0, last = L.theory.length - 1;
    if (pg > 0) prev = `<button class="btn" data-act="tpage" data-m="${mid}" data-p="${pg - 1}" data-lprev>◀ Anterior<kbd>←</kbd></button>`;
    if (pg < last) next = `<button class="btn pri" data-act="tpage" data-m="${mid}" data-p="${pg + 1}" data-lnext>Siguiente ▶<kbd>→</kbd></button>`;
  }
  if (step === 4 || step === 5) {
    const B = ui.bt[(step === 4 ? 'g:' : 'a:') + mid];
    can = !!B && B.b.over && B.b.result === 'win';
    if (!can) extra = '<p class="small mut">Termina el combate para continuar.</p>';
  }
  if (!next && step < 6) next = `<button class="btn pri" data-act="step" data-m="${mid}" data-s="${step + 1}" data-lnext ${can ? '' : 'disabled'}>${step === 0 ? 'Empezar' : step === 3 ? '¡Al combate! ▶' : 'Continuar'}<kbd>→</kbd></button>`;
  return `<div id="lfoot">${extra}<div class="lnav">${prev}<button class="btn" data-act="lmenu" data-m="${mid}" aria-haspopup="menu">☰ Menú<kbd>Esc</kbd></button>${next || '<span></span>'}</div></div>`;
}
const EXAM_PHASES = ['Presentación', 'Repaso del nivel', 'Lectura', 'Vocabulario', 'Parte 1 · Lectura', 'Parte 2 · Gramática', 'Parte 3 · Examen final'];
const phasesOf = mid => (C.mod[mid]?.type === 'exam' ? EXAM_PHASES : E.PHASES);
// Texto del examen (comprensión lectora), con la traducción de cada párrafo a mano.
function readingHTML(L, open = false) {
  const r = L.reading; if (!r) return '';
  return `<article class="reading card"><h3 lang="it">${esc(r.title)}</h3>${r.text.map((t, i) => `<p lang="it" class="it">${esc(t)}</p><details${open ? ' open' : ''}><summary class="small">Ver traducción</summary><p class="small mut">${esc(r.es[i] || '')}</p></details>`).join('')}</article>`;
}
function viewLesson(mid) {
  const m = C.mod[mid]; if (!m || !m.lessons.length || !C.lessons[m.lessons[0]]) return viewNotFound();
  const st = E.moduleStatuses(C, S.progress)[mid];
  if (st === 'locked') return `${backLink(worldHref(m.level), 'Volver al mundo')}<section class="sec card"><h2>${esc(m.title)}</h2><p>Este módulo se desbloquea al completar: ${esc(m.prereq.filter(id => E.moduleStatuses(C, S.progress)[id] !== 'done').map(id => C.mod[id].title).join(', '))}.</p><a class="btn" href="#ruta">Ver todas las casetas</a></section>`;
  const L = C.lessons[m.lessons[0]], ls = lst(mid, L.id) || { phase: 0, guided: {}, autonomous: {} };
  const step = ui.step[mid] ?? Math.min(ls.phase || 0, 6);
  const reached = Math.max(ls.phase || 0, step);
  let body = '';
  const lv = m.level, deaths = ls.deaths || 0;
  if (step === 0) body = teacherHTML(lv, deaths ? AGAIN : TEACH[0], deaths ? againNote(mid) : '') + `<div class="theory"><h3>Qué vas a aprender</h3><p>${md(L.intro.what)}</p><h3>Para qué sirve</h3><p>${md(L.intro.why)}</p><h3>Conocimientos previos</h3><p>${md(L.intro.prior)}</p><h3>Tiempo</h3><p style="margin:0">Unos ${L.intro.minutes} minutos.</p></div>
    <div class="card"><h3>Objetivos</h3><ul style="margin:0;padding-left:1.2em">${L.objectives.map(o => `<li>${md(o)}</li>`).join('')}</ul></div>`;
  if (step === 1) { const pg = Math.min(ui.page[mid] || 0, L.theory.length - 1); body = `${teacherHTML(lv, TEACH[1])}<span class="tag-th">Teoría · ${pg + 1} de ${L.theory.length}</span>${theoryHTML(L.theory[pg])}`; }
  if (step === 2 && L.reading) body = teacherHTML(lv, { it: 'Leggi con calma: dopo ti farò qualche domanda.', es: 'Lee con calma: luego te haré algunas preguntas.' }) + `<span class="tag-th">Lectura</span><p class="small mut">Lee el texto entero. En la Parte 1 lucharás respondiendo preguntas sobre él (puedes volver a verlo con la tecla R).</p>${readingHTML(L)}`;
  else if (step === 2) body = teacherHTML(lv, TEACH[2]) + `<span class="tag-th">Ejemplos</span><div class="exm">${L.examples.map(x => `<div class="card"><div class="row" style="flex-wrap:nowrap;align-items:flex-start">${say(x.it)}<div><p class="it" style="margin:0">${esc(x.it)}</p><p style="margin:4px 0">${esc(x.es)}</p><p class="small mut" style="margin:0"><strong>Cómo se construye:</strong> ${md(x.how)} · <strong>Cuándo:</strong> ${md(x.when)}</p></div></div></div>`).join('')}</div>`;
  if (step === 3) body = teacherHTML(lv, TEACH[3]) + `<span class="tag-th">Vocabulario</span><p class="small mut">Estas ${L.vocab.length} palabras pasan a tus tarjetas de repaso al continuar.</p><div class="vlist">${L.vocab.map(id => wordRow(C.words[id])).join('')}</div>`;
  if (step === 4) body = `<span class="tag-pr">${m.type === 'exam' ? 'Examen · Parte 1: lectura' : 'Práctica guiada · con pistas'}</span>${battleHTML('g:' + mid, { open: true })}`;
  if (step === 5) body = `<span class="tag-pr">${m.type === 'exam' ? 'Examen · Parte 2: gramática' : 'Práctica autónoma · sin pistas'}</span>${battleHTML('a:' + mid, { open: true })}`;
  if (step === 6) { const att = ui.quiz[mid]?.attempt || ls.bt?.c?.attempt || (ls.consol?.attempts || 0) + 1; ui.quiz[mid] = { attempt: att }; body = `<span class="tag-pr">Consolidación · jefe del mundo</span>${battleHTML(`c:${mid}:${att}`, { open: true })}`; }
  const PH = phasesOf(mid);
  const steps = PH.map((ph, i) => `<button class="${i < reached || (i <= reached && ls.phase >= 7) ? 'on' : i === step ? 'cur' : ''}" data-act="step" data-m="${mid}" data-s="${i}" ${i > reached ? 'disabled' : ''} aria-label="${ph}" title="${ph}"></button>`).join('');
  return `<div class="lesson">${backLink(worldHref(m.level), 'Volver al mundo')}<div class="lhead"><span class="chip">${m.level}</span> ${chip(st)}<h1 style="margin-top:10px">${esc(L.title)}</h1><p class="mut" style="margin:0">${esc(L.it)}</p>
    <div class="steps">${steps}</div><div class="stepname">Paso ${step + 1} de 7 · ${PH[step]}</div></div>${body}${step < 6 ? lessonFoot(mid) : backNav(mid)}</div>`;
}
const backNav = mid => `<div class="lnav"><button class="btn" data-act="step" data-m="${mid}" data-s="5">Anterior</button><span></span></div>`;
function consolHTML(mid, L, ls) {
  const q = ui.quiz[mid] || (ui.quiz[mid] = { attempt: (ls.consol?.attempts || 0) + 1, result: null });
  const ctx = `c:${mid}:${q.attempt}`, items = L.consolidation.items;
  const done = S.progress[mid]?.doneAt;
  let res = '';
  if (q.result) {
    const pass = q.result.score >= L.consolidation.threshold;
    res = `<div class="score"><b>${pct(q.result.score)}</b><span>${pass ? 'Superada. El módulo queda completado y se programa un primer repaso en 3 días.' : `Por debajo del ${pct(L.consolidation.threshold)}: el módulo no se da por superado. Repasa la teoría y los ejemplos y vuelve a intentarlo.`}</span></div>
      <div class="row">${pass ? '' : `<button class="btn pri" data-act="retry" data-m="${mid}">Intentarlo de nuevo</button><button class="btn" data-act="step" data-m="${mid}" data-s="1">Repasar la teoría</button>`}</div>
      ${pass ? `<div class="card" style="margin-top:12px"><h3>Resumen</h3><ul style="padding-left:1.2em">${L.summary.map(s => `<li>${md(s)}</li>`).join('')}</ul><h3>Para completar el módulo</h3>
        <div class="row"><a class="btn" href="#escucha-${mid}">Escucha: ${esc(L.listening.title)}</a>${ui.aiOK ? `<a class="btn" href="#escritura-${mid}">Producción escrita</a>` : ''}<a class="btn pri" href="${worldHref(C.mod[mid].level)}">Volver al mundo</a></div></div>${codeCard('Nuevo código de progreso')}` : ''}`;
  }
  return `<div class="practice"><span class="tag-pr">Consolidación</span><p class="small mut" style="margin:0 0 10px">Prueba final del módulo: ${items.length} preguntas, sin corrección hasta el final. Necesitas un ${pct(L.consolidation.threshold)}.${done && !q.result ? ' Ya la superaste; puedes repetirla para practicar.' : ''}</p>
    ${items.map((e, i) => exHTML(e, ctx, { deferred: true, shuffle: true, num: i + 1 })).join('')}
    ${q.result ? '' : `<button class="btn pri" data-act="consol" data-m="${mid}">Corregir la prueba</button>`}</div>${res}`;
}
function nextModuleBtn() { const n = E.currentModule(C, S.progress); return n ? `<a class="btn pri" href="#leccion-${n.id}">Siguiente: ${esc(n.title)}</a>` : ''; }
function gotoStep(mid, s) {
  const m = C.mod[mid], L = C.lessons[m.lessons[0]];
  s = Math.max(0, Math.min(6, +s));
  const cur = lst(mid, L.id);
  if (s > (cur?.phase || 0) || !cur) {
    if (s > 0) {
      const ls = lst(mid, L.id, true);
      if (s > ls.phase) { if (ls.phase <= 3 && s >= 4) addWords(L.vocab); ls.phase = s; saveP(mid); }
      if (s === 6) markAct('lesson');
    }
  }
  if (s === 1) ui.page[mid] = (ui.step[mid] ?? 0) > 1 ? L.theory.length - 1 : 0;
  ui.step[mid] = s;
  render(); window.scrollTo(0, 0);
}
function submitConsol(mid) {
  const m = C.mod[mid], L = C.lessons[m.lessons[0]], ls = lst(mid, L.id, true), q = ui.quiz[mid];
  const r = gradeDeferred(`c:${mid}:${q.attempt}`, L.consolidation.items);
  q.result = r;
  L.consolidation.items.forEach(ex => rec('grammar', ui.ex[`c:${mid}:${q.attempt}|${ex.id}`]?.ok));
  ls.consol = { best: Math.max(ls.consol?.best || 0, r.score), last: r.score, attempts: (ls.consol?.attempts || 0) + 1, at: day() };
  const p = prog(mid, true);
  if (r.score >= L.consolidation.threshold) {
    ls.phase = 7;
    if (!p.doneAt) { p.doneAt = day(); p.review = E.reviewAfterPass(0, day()); }
    if (p.needsReview) { p.needsReview = false; p.review = E.reviewAfterPass(0, day()); }
  }
  saveP(mid); recEval('consolidation', mid, r.score); markAct('consolidation');
  render();
}

/* ---------- Escucha ---------- */
function listenFoot(mid) {
  const B = ui.bt['l:' + mid], done = ui.listen[mid]?.finished || (B && B.b.over);
  return `<div id="lfoot"><p class="small mut">${done ? 'La transcripción ya está disponible.' : 'La transcripción se desbloquea al terminar el combate.'}</p></div>`;
}
function maybeFinishListening() { /* ahora lo hace listenEnd() al terminar el combate */ }
function viewListen(mid) {
  const m = C.mod[mid]; if (!m || !m.lessons.length) return viewNotFound();
  const L = C.lessons[m.lessons[0]], LS = L.listening, st = ui.listen[mid] || (ui.listen[mid] = { plays: 0 });
  const ctx = 'l:' + mid, prev = lst(mid, L.id)?.listening;
  const unlocked = st.finished || prev || !ui.ttsOK || !!ui.bt[ctx]?.b.over;
  return `<div class="lesson">${backLink(gymHref(), 'Volver a la palestra')}<section class="sec"><span class="chip">${m.level} · ${esc(m.title)}</span><h1 style="margin-top:10px">${esc(LS.title)}</h1><p><strong>Contexto:</strong> ${esc(LS.context)}</p>
    ${ui.ttsOK ? `<div class="row"><button class="btn pri" data-act="play" data-m="${mid}" data-r="1">${st.playing ? 'Reproduciendo…' : 'Escuchar'}</button><button class="btn" data-act="play" data-m="${mid}" data-r="0.8">Más despacio</button><button class="btn" data-act="stop">Parar</button></div><p class="tiny mut">Puedes escucharlo tantas veces como quieras${st.plays ? ` (llevas ${st.plays})` : ''}. Voces sintéticas de Claude.</p>`
    : `<p class="notice">${ui.inClaude ? 'El audio no está disponible en esta vista.' : 'Esta versión no tiene audio (solo funciona al abrir la academia desde Claude).'} Haz la actividad como lectura: el diálogo está debajo y cuenta como comprensión lectora.</p>`}
    ${prev ? `<p class="small mut">Última vez: ${pct(prev.score)} el ${E.human(prev.at)}.</p>` : ''}</section>
    <section class="sec"><h2>Preguntas</h2>${battleHTML(ctx)}${listenFoot(mid)}</section>
    ${unlocked ? `<section class="sec"><h2>Transcripción</h2><div class="card">${LS.lines.map(l => `<p class="row" style="flex-wrap:nowrap;align-items:flex-start">${say(l.text)}<span><strong>${esc(l.who)}:</strong> ${esc(l.text)}</span></p>`).join('')}</div>
      <h2 style="margin-top:20px">Vocabulario del diálogo</h2><div class="vlist">${LS.vocab.map(id => wordRow(C.words[id])).join('')}</div></section>` : ''}</div>`;
}
async function play(mid, rate) {
  const L = C.lessons[C.mod[mid].lessons[0]], st = ui.listen[mid] || (ui.listen[mid] = { plays: 0 });
  st.plays++; st.playing = true; render();
  try { await AI.speak(L.listening.lines, rate); } catch (e) { if (e?.code && !['viewer_stopped', 'busy'].includes(e.code)) toast('No se ha podido reproducir el audio.'); }
  st.playing = false; if (location.hash === '#escucha-' + mid) render();
}

/* ---------- Tarjetas (repetición espaciada) ---------- */
function srsQueue() {
  const d = day(), due = Object.entries(S.vocab).filter(([id, c]) => C.words[id] && c.due <= d);
  const old = due.filter(([, c]) => c.state !== 'new').sort((a, b) => a[1].due.localeCompare(b[1].due));
  const nw = due.filter(([, c]) => c.state === 'new').slice(0, 15);
  return [...old, ...nw].map(([id]) => id);
}
function viewCards() {
  const s = ui.srs;
  const all = Object.values(S.vocab), counts = { new: all.filter(c => c.state === 'new').length, learning: all.filter(c => c.state === 'learning').length, mastered: all.filter(c => c.state === 'mastered').length };
  const head = `${backLink(gymHref(), 'Volver a la palestra')}<section class="sec"><h1>Tarjetas</h1><p class="mut">Intenta recordar antes de girar la tarjeta. El sistema programa el siguiente repaso según lo bien que la recuerdes.</p>
    <p class="small">${counts.new} nuevas · ${counts.learning} en aprendizaje · ${counts.mastered} dominadas</p></section>`;
  if (!s || s.i >= s.queue.length) {
    const q = srsQueue(), fin = s && s.queue.length;
    const next = all.filter(c => c.due > day()).map(c => c.due).sort()[0];
    return `${head}<section class="sec">${fin ? `<div class="score"><b>${pct(s.done ? s.ok / s.done : 0)}</b><span>Sesión terminada: ${s.done} respuestas, ${s.ok} recordadas a la primera.</span></div>` : ''}
      ${q.length ? `<div class="card"><p><strong>${q.length} tarjetas</strong> para hoy.</p><button class="btn pri" data-act="srsstart">${fin ? 'Seguir repasando' : 'Empezar el repaso'}</button></div>`
        : `<div class="empty">${all.length ? `No tienes tarjetas pendientes hoy.${next ? ` La próxima toca el ${E.human(next)}.` : ''}` : 'Aún no tienes tarjetas: se añaden al llegar al paso de vocabulario de cada lección y al terminar cada escucha.'}</div>`}</section>`;
  }
  const id = s.queue[s.i], c = S.vocab[id], w = C.words[id], rev = (c.reps || 0) >= 2;
  const front = rev ? `<p class="mut">¿Cómo se dice en italiano?</p><div class="big">${esc(w.es)}</div><p class="small mut">${esc(w.gram)}</p>` : `<p class="mut">¿Qué significa?</p><div class="big">${esc(wordTitle(w))}</div>${say(w.it.replace(' / ', ', '))}`;
  const back = `<div class="big">${esc(wordTitle(w))}</div><p style="font-size:19px;margin:0"><strong>${esc(w.es)}</strong></p><p class="small mut">${esc(w.gram)}${w.pl ? ' · pl. ' + esc(w.pl) : ''}${w.pron ? ' · ' + esc(w.pron) : ''}</p><p><em>${esc(w.ex)}</em><br><span class="small">${esc(w.exEs)}</span></p>${w.note ? `<p class="small mut">${esc(w.note)}</p>` : ''}<div>${say(w.it.replace(' / ', ', '))}</div>`;
  const prev = g => { const n = E.srsNext(c, g, day()).interval; return n === 0 ? 'hoy' : n === 1 ? '1 día' : `${n} días`; };
  return `${head}<p class="small mut" style="text-align:center">${s.i + 1} de ${s.queue.length}</p>
    <div class="fcard">${s.flipped ? back : front}</div>
    ${s.flipped ? `<div class="grades">${['Otra vez', 'Difícil', 'Bien', 'Fácil'].map((l, g) => `<button data-act="grade" data-g="${g}">${l}<small>${prev(g)}</small></button>`).join('')}</div>`
      : '<div style="text-align:center"><button class="btn pri" data-act="flip" style="min-width:220px">Mostrar la respuesta</button></div>'}`;
}
function grade(g) {
  const s = ui.srs, id = s.queue[s.i];
  S.vocab[id] = E.srsNext(S.vocab[id], g, day()); save('vocab', id);
  rec('vocab', g >= 2); s.done++; if (g >= 2) s.ok++;
  if (g === 0 && (s.again[id] || 0) < 2) { s.again[id] = (s.again[id] || 0) + 1; s.queue.push(id); }
  s.i++; s.flipped = false;
  if (s.i >= s.queue.length) {
    const w = week(); w.words = Object.values(S.vocab).filter(c => c.state === 'mastered').length; saveWeek();
    recEval('vocab', 'srs', s.done ? s.ok / s.done : 0); markAct('srs');
  }
  render();
}
function viewDict() {
  const ids = Object.keys(S.vocab).filter(id => C.words[id]);
  const label = { new: 'Nueva', learning: 'En aprendizaje', mastered: 'Dominada' };
  return `${backLink(gymHref(), 'Volver a la palestra')}<section class="sec"><h1>Diccionario personal</h1><p class="mut">${ids.length} de ${Object.keys(C.words).length} palabras del curso incorporadas.</p>
    <div class="row"><select id="dcat" data-set="dcat" style="max-width:280px"><option value="">Todas las categorías</option>${Object.entries(C.cats).map(([k, v]) => `<option value="${k}" ${ui.dict.cat === k ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select><input type="text" id="dq" placeholder="Buscar en italiano o español" value="${esc(ui.dict.q)}" style="max-width:320px" aria-label="Buscar"></div></section>
    <section class="sec">${ids.length ? `<div class="card scroll"><table class="stack" id="dtable"><thead><tr><th>Palabra</th><th>Traducción</th><th>Categoría</th><th>Estado</th><th>Próximo repaso</th></tr></thead><tbody>
      ${ids.map(id => { const w = C.words[id], c = S.vocab[id]; return `<tr data-cat="${w.cat}" data-s="${esc((w.it + ' ' + w.es).toLowerCase())}"><td data-l="Palabra"><strong>${esc(wordTitle(w))}</strong></td><td data-l="Traducción">${esc(w.es)}</td><td data-l="Categoría">${esc(C.cats[w.cat])}</td><td data-l="Estado">${label[c.state] || c.state}</td><td data-l="Próximo repaso">${E.human(c.due)}</td></tr>`; }).join('')}
      </tbody></table></div>` : '<div class="empty">Todavía no hay palabras. Aparecerán al avanzar en las lecciones.</div>'}</section>`;
}
function filterDict() {
  document.querySelectorAll('#dtable tbody tr').forEach(tr => { tr.hidden = (ui.dict.cat && tr.dataset.cat !== ui.dict.cat) || (ui.dict.q && !tr.dataset.s.includes(ui.dict.q.toLowerCase())); });
}

/* ---------- Conversación con IA ---------- */
function errorsTable(list) {
  if (!list?.length) return '<p class="small mut">No se han detectado errores.</p>';
  const sev = { grave: 'review', menor: '', 'poco natural': 'soon' };
  return `<div class="scroll"><table class="stack"><thead><tr><th>Escribiste</th><th>Correcto</th><th>Tipo</th><th>Explicación</th></tr></thead><tbody>${list.map(x => `<tr><td data-l="Escribiste">${esc(x.original)}</td><td data-l="Correcto"><strong>${esc(x.correct)}</strong></td><td data-l="Tipo"><span class="chip ${sev[x.severity] ?? ''}">${esc(x.severity)}</span><br><span class="tiny mut">${esc(x.type)}</span></td><td data-l="Explicación">${esc(x.explanation)}${x.rule ? `<br><span class="tiny mut">Regla: ${esc(x.rule)}</span>` : ''}</td></tr>`).join('')}</tbody></table></div>`;
}
function viewConv(id) {
  if (!ui.aiOK) return `${backLink(gymHref(), 'Volver a la palestra')}<section class="sec"><h1>Conversación</h1><p class="notice">El interlocutor IA no está disponible en esta vista. Abre la academia desde Claude con tu cuenta para conversar.</p></section>`;
  const st = E.moduleStatuses(C, S.progress);
  if (!id) return `${backLink(gymHref(), 'Volver a la palestra')}<section class="sec"><h1>Conversación</h1><p class="mut">Un interlocutor nativo simulado por Claude. No te corrige mientras hablas: al terminar recibes todas las correcciones juntas y una valoración.</p></section>
    <section class="sec grid">${C.scenarios.map(s => { const open = ['done', 'progress', 'review'].includes(st[s.after]); return `<div class="card"><span class="chip">${s.level}</span><h3 style="margin-top:8px">${esc(s.title)}</h3><p class="small">${esc(s.goal)}</p>${open ? `<a class="btn pri sm" href="#conversacion-${s.id}">Practicar</a>` : `<p class="tiny mut">Se abre al empezar «${esc(C.mod[s.after].title)}».</p>`}</div>`; }).join('')}</section>`;
  const sc = C.scenarios.find(s => s.id === id); if (!sc) return viewNotFound();
  const ch = ui.chat && ui.chat.sc.id === id ? ui.chat : null;
  const head = `${backLink('#conversacion', 'Escenarios')}<section class="sec"><span class="chip">${sc.level}</span><h1 style="margin-top:10px">${esc(sc.title)}</h1><p><strong>Tu objetivo:</strong> ${esc(sc.goal)}</p></section>`;
  if (!ch) return `${head}<section class="sec"><button class="btn pri" data-act="chatstart" data-id="${id}">Empezar la conversación</button><p class="tiny mut">Escribe en italiano. Si te bloqueas, el interlocutor te dará una pista entre paréntesis.</p></section>`;
  const turns = ch.msgs.filter(m => m.role === 'user').length;
  const r = ch.result;
  return `${head}<section class="sec lesson"><div class="chat">${ch.msgs.map(m => `<div class="msg ${m.role === 'user' ? 'me' : 'ai'}">${esc(m.content)}${m.role === 'assistant' && ui.ttsOK ? ` ${say(m.content)}` : ''}</div>`).join('')}${ch.busy ? '<div class="msg ai mut">…</div>' : ''}</div>
    ${ch.err ? `<p class="notice err">${esc(ch.err)}</p>` : ''}
    ${r ? '' : `<form data-act="chatsend" class="row" style="flex-wrap:nowrap;align-items:flex-end"><textarea id="chatin" style="min-height:56px" placeholder="Scrivi in italiano…" aria-label="Tu mensaje" ${ch.busy ? 'disabled' : ''}>${esc(ui.drafts.chat ?? '')}</textarea><button class="btn pri" ${ch.busy ? 'disabled' : ''}>Enviar</button></form>
      <div class="row" style="margin-top:10px"><button class="btn" data-act="chatend" ${turns >= 3 && !ch.busy ? '' : 'disabled'}>Terminar y recibir la corrección</button><span class="tiny mut">${turns < 3 ? `Al menos 3 intervenciones (llevas ${turns}).` : ''}</span></div>`}
    ${r ? `<div class="card" style="margin-top:16px"><h2>Valoración</h2><div class="grid" style="grid-template-columns:repeat(3,minmax(0,1fr))"><div class="stat"><b>${esc(r.communication)}</b><span>Comunicación</span></div><div class="stat"><b>${esc(r.accuracy)}</b><span>Corrección</span></div><div class="stat"><b>${esc(r.fluency)}</b><span>Fluidez</span></div></div>
      <p>${esc(r.summary)}</p><h3>Correcciones</h3>${errorsTable(r.errors)}
      ${r.useful?.length ? `<h3>Expresiones útiles</h3><ul>${r.useful.map(u => `<li><strong>${esc(u.it)}</strong> — ${esc(u.es)}</li>`).join('')}</ul>` : ''}<p><strong>Siguiente paso:</strong> ${esc(r.next)}</p>
      <button class="btn" data-act="chatreset" data-id="${id}">Nueva conversación</button></div>` : ''}</section>`;
}
async function chatStart(id) {
  const sc = C.scenarios.find(s => s.id === id), sys = AI.chatSystem(sc, summary().level, known());
  ui.chat = { sc, sys, msgs: [], busy: true, result: null, err: null }; render();
  try { ui.chat.msgs.push({ role: 'assistant', content: await AI.chatReply([{ role: 'user', content: sys }]) }); }
  catch (e) { ui.chat.err = AI.aiError(e); if (e?.code === 'not_granted') ui.aiOK = false; }
  ui.chat.busy = false; render();
}
async function chatSend(text) {
  const ch = ui.chat; if (!ch || ch.busy || !text.trim()) return;
  ch.msgs.push({ role: 'user', content: text.trim().slice(0, 1200) }); ch.busy = true; ch.err = null; ui.drafts.chat = ''; render();
  try { ch.msgs.push({ role: 'assistant', content: await AI.chatReply([{ role: 'user', content: ch.sys }, ...ch.msgs]) }); }
  catch (e) { ch.err = AI.aiError(e); }
  ch.busy = false; render(); $('#chatin')?.focus();
}
async function chatEnd() {
  const ch = ui.chat; ch.busy = true; render();
  try {
    const transcript = ch.msgs.map(m => (m.role === 'user' ? 'E: ' : 'I: ') + m.content).join('\n');
    const r = await AI.evaluateChat({ level: summary().level, sc: ch.sc, transcript, tags: Object.keys(C.tags) });
    const n = x => Math.max(0, Math.min(10, Number(x) || 0));
    r.communication = n(r.communication); r.accuracy = n(r.accuracy); r.fluency = n(r.fluency);
    ch.result = r;
    const score = (r.communication + r.accuracy + r.fluency) / 3;
    recScore('speaking', score); logAIErrors(r.errors); recEval('conversation', ch.sc.id, score / 10); markAct('conversation');
  } catch (e) { ch.err = AI.aiError(e); }
  ch.busy = false; render();
}

/* ---------- Escritura con corrección IA ---------- */
function viewWrite(mid) {
  const m = C.mod[mid]; if (!m || !m.lessons.length) return viewNotFound();
  const L = C.lessons[m.lessons[0]], P = L.production, prev = lst(mid, L.id)?.production, r = ui.write[mid];
  return `<div class="lesson">${backLink(gymHref(), 'Volver a la palestra')}<section class="sec"><span class="chip">${m.level} · ${esc(m.title)}</span><h1 style="margin-top:10px">Producción escrita</h1><p>${esc(P.prompt)}</p>
    ${prev ? `<p class="small mut">Última corrección: ${prev.score}/10 el ${E.human(prev.at)}.</p>` : ''}</section>
    ${ui.aiOK ? `<section class="sec"><textarea id="wtext" data-m="${mid}" placeholder="Scrivi qui…" aria-label="Tu texto">${esc(ui.drafts[mid] ?? '')}</textarea>
      <div class="row" style="margin-top:10px"><button class="btn pri" data-act="writecheck" data-m="${mid}" ${r?.busy ? 'disabled' : ''}>${r?.busy ? 'Corrigiendo…' : 'Corregir con el profesor IA'}</button><span class="tiny mut">Mínimo ${P.min} frases. No uses traductor: la corrección solo es útil si el texto es tuyo.</span></div>
      ${r?.err ? `<p class="notice err">${esc(r.err)}</p>` : ''}</section>` : '<p class="notice">La corrección con IA no está disponible en esta vista.</p>'}
    ${r?.res ? writeResult(r.res) : ''}</div>`;
}
function writeResult(r) {
  return `<section class="sec card"><div class="score"><b>${esc(r.score)}/10</b><span>${esc(r.summary)}</span></div>
    <h3>Errores</h3>${errorsTable(r.errors)}
    <h3>Versión corregida</h3><p>${esc(r.corrected)}</p>
    ${r.natural ? `<h3>Versión más natural</h3><p>${esc(r.natural)}</p>` : ''}
    ${r.strengths?.length ? `<h3>Puntos fuertes</h3><ul>${r.strengths.map(s => `<li>${esc(s)}</li>`).join('')}</ul>` : ''}
    <p><strong>Siguiente paso:</strong> ${esc(r.next)}</p></section>`;
}
async function writeCheck(mid) {
  const m = C.mod[mid], L = C.lessons[m.lessons[0]], text = ($('#wtext')?.value || '').trim();
  ui.drafts[mid] = text;
  const sentences = text.split(/[.!?]+/).filter(s => s.trim().split(/\s+/).length >= 2).length;
  if (sentences < L.production.min) { toast(`Escribe al menos ${L.production.min} frases completas.`); return; }
  ui.write[mid] = { busy: true }; render();
  try {
    const res = await AI.correctWriting({ level: m.level, task: L.production.prompt, text, known: known(), tags: Object.keys(C.tags) });
    res.score = Math.max(0, Math.min(10, Number(res.score) || 0));
    ui.write[mid] = { res };
    const ls = lst(mid, L.id, true); ls.production = { score: res.score, at: day(), text: text.slice(0, 1500) }; saveP(mid);
    recScore('writing', res.score); logAIErrors(res.errors); recEval('writing', mid, res.score / 10); markAct('writing');
  } catch (e) { ui.write[mid] = { err: AI.aiError(e) }; }
  render();
}

/* ---------- Repaso espaciado de gramática ---------- */
function viewReviews() {
  const due = E.dueReviews(C, S.progress, day()).concat(Object.values(ui.bt).filter(B => B.spec.kind === 'r' && B.phase === 'end').map(B => B.spec.m)).filter((m, i, a) => a.indexOf(m) === i);
  const head = `${backLink(gymHref(), 'Volver a la palestra')}<section class="sec"><h1>Repaso de gramática</h1><p class="mut">Cada módulo superado vuelve a aparecer a los 3, 7, 21, 60 y 120 días. Si fallas un repaso, el módulo pasa a «Necesita repaso» y bloquea los módulos que dependen de él hasta que lo recuperes.</p></section>`;
  if (!due.length) {
    const next = C.modules.filter(m => S.progress[m.id]?.review).map(m => ({ m, d: S.progress[m.id].review.due })).sort((a, b) => a.d.localeCompare(b.d))[0];
    return `${head}<div class="empty">No hay repasos pendientes.${next ? ` El próximo: ${esc(next.m.title)}, el ${E.human(next.d)}.` : ''}</div>`;
  }
  return head + due.map(m => {
    const L = C.lessons[m.lessons[0]], q = ui.quiz['r' + m.id] || (ui.quiz['r' + m.id] = { attempt: 1, result: null });
    const ctx = `r:${m.id}:${q.attempt}`;
    return `<section class="sec"><h2>${esc(m.title)} ${chip(S.progress[m.id]?.needsReview ? 'review' : 'done')}</h2>${battleHTML(ctx)}</section>`;
  }).join('');
}
function reviewCheck(mid) {
  const q = ui.quiz['r' + mid], p = prog(mid, true);
  const r = gradeDeferred(`r:${mid}:${q.attempt}`, q.items); q.result = r;
  q.items.forEach(ex => rec('grammar', ui.ex[`r:${mid}:${q.attempt}|${ex.id}`]?.ok));
  if (r.score >= 0.8) { p.needsReview = false; p.review = E.reviewAfterPass((p.review?.step ?? 0) + 1, day()); }
  else { p.needsReview = true; p.review = { step: 0, due: E.addDays(day(), 2) }; }
  saveP(mid); recEval('review', mid, r.score); markAct('reviews'); render();
}

/* ---------- Puntos débiles ---------- */
function viewErrors() {
  const weak = E.weakTags(S.errors, day(), 5).concat(Object.values(ui.bt).filter(B => B.spec.kind === 'e').map(B => B.spec.tag)).filter((t, i, a) => a.indexOf(t) === i);
  const head = `${backLink(gymHref(), 'Volver a la palestra')}<section class="sec"><h1>Puntos débiles</h1><p class="mut">Aquí aparece lo que fallas dos o más veces. Para cada punto: la teoría, tus errores y ejercicios específicos. Tres aciertos seguidos lo dan por resuelto y se vuelve a comprobar a la semana.</p></section>`;
  if (!weak.length) return `${head}<div class="empty">No hay errores recurrentes ahora mismo. Sigue así.</div>`;
  return head + weak.map(t => {
    const e = S.errors[t], tg = C.tags[t], pool = E.seededShuffle(C.byTag[t] || [], t + day()).slice(0, 4);
    return `<section class="sec card"><div class="row" style="justify-content:space-between"><h2 style="margin:0">${esc(tg.label)}</h2><span class="chip ${e.resolved ? '' : 'review'}">${e.resolved ? 'Comprobación' : `${e.n} errores`}</span></div>
      ${e.recent?.length ? `<p class="small" style="margin-top:8px"><strong>Tus últimos errores:</strong></p><ul class="small">${e.recent.slice(0, 3).map(r => `<li>${esc(r.q)} → escribiste «${esc(r.a)}», era «${esc(r.sol)}»</li>`).join('')}</ul>` : ''}
      ${tg.module && C.mod[tg.module]?.lessons.length ? `<a class="btn sm" href="#leccion-${tg.module}" data-act="theory" data-m="${tg.module}">Ver la teoría</a>` : ''}
      <div style="margin-top:12px">${pool.length ? battleHTML(`e:${t}`) : '<p class="small mut">Aún no hay ejercicios específicos para este punto.</p>'}</div>
      <p class="tiny mut">Racha de aciertos: ${e.streak || 0} de 3.</p></section>`;
  }).join('');
}

/* ---------- Práctica (centro) ---------- */
function viewPractice(arg) {
  const lv = arg && THEMES[arg.toUpperCase()] ? arg.toUpperCase() : (ui.world || curLevel());
  ui.world = lv;
  const th = THEMES[lv], st = E.moduleStatuses(C, S.progress), d = day();
  const mods = C.modules.filter(m => m.level === lv);
  const started = mods.filter(m => m.lessons.length && C.lessons[m.lessons[0]] && ['done', 'progress', 'review'].includes(st[m.id]));
  const due = Object.values(S.vocab).filter(c => c.due <= d).length;
  const revs = E.dueReviews(C, S.progress, d).filter(m => m.level === lv).length;
  const weak = E.weakTags(S.errors, d, 20).filter(t => C.mod[C.tags[t]?.module]?.level === lv).length;
  const scen = C.scenarios.filter(sc => sc.level === lv && ['done', 'progress', 'review'].includes(st[sc.after]));
  return `${backLink(worldHref(lv), 'Volver al mundo')}<section class="sec"><span class="chip">Mundo ${lv} · ${esc(th.name)}</span><h1 style="margin-top:10px">Palestra</h1><p class="mut">El gimnasio de este mundo: entrena lo aprendido sin abrir lecciones nuevas.</p></section>
  <section class="sec grid">
    <div class="card"><h3>Tarjetas</h3><p>${due} para hoy · ${Object.keys(S.vocab).length} en total</p><div class="row"><a class="btn pri sm" href="#tarjetas">Repasar</a><a class="btn sm" href="#diccionario">Diccionario</a></div></div>
    <div class="card"><h3>Repaso de gramática</h3><p>${revs} pendiente${revs === 1 ? '' : 's'} en este mundo</p><a class="btn sm" href="#repaso">Abrir</a></div>
    <div class="card"><h3>Puntos débiles</h3><p>${weak} de este mundo</p><a class="btn sm" href="#errores">Trabajarlos</a></div>
    ${ui.aiOK ? `<div class="card"><h3>Conversación</h3><p>${scen.length ? `${scen.length} escenario${scen.length === 1 ? '' : 's'} de este mundo` : 'Se abren al empezar las casetas de este mundo.'}</p>${scen.length ? '<a class="btn sm" href="#conversacion">Elegir escenario</a>' : ''}</div>` : ''}
  </section>
  <section class="sec"><h2>${ui.aiOK ? 'Escucha y escritura' : 'Escuchas'}</h2>${started.length ? `<div class="card scroll"><table class="stack"><thead><tr><th>Caseta</th><th>Escucha</th>${ui.aiOK ? '<th>Escritura</th>' : ''}</tr></thead><tbody>${started.map(m => { const ls = lst(m.id, m.lessons[0]); return `<tr><td data-l="Caseta"><strong>${esc(m.title)}</strong></td><td data-l="Escucha"><a href="#escucha-${m.id}">${esc(C.lessons[m.lessons[0]].listening.title)}</a>${ls?.listening ? ` · ${pct(ls.listening.score)}` : ''}</td>${ui.aiOK ? `<td data-l="Escritura"><a href="#escritura-${m.id}">Redactar</a>${ls?.production ? ` · ${ls.production.score}/10` : ''}</td>` : ''}</tr>`; }).join('')}</tbody></table></div>` : '<div class="empty">Entra en tu primera caseta de este mundo para desbloquear sus escuchas.</div>'}</section>`;
}

/* ---------- Mundos ---------- */
let WV = null;
const ST_TEXT = { locked: 'Cerrada', available: 'Abierta', progress: 'En curso', done: 'Superada', review: 'Necesita repaso', soon: 'En obras' };
function worldModel(lv) {
  const st = E.moduleStatuses(C, S.progress), cur = E.currentModule(C, S.progress);
  const mods = C.modules.filter(m => m.level === lv).map((m, i) => ({ id: m.id, type: m.type || 'module', num: i + 1, title: m.title, it: m.it, status: st[m.id], missing: m.prereq.filter(p => st[p] !== 'done').map(p => C.mod[p].title) }));
  return { level: lv, mods, questId: cur && cur.level === lv ? cur.id : null, npcs: C.npcs[lv] || [], heroPal: heroPalNow(), fx: rpgP().fx !== false && !ui.fxSlow };
}
const wdlg = (title, body, action) => `<div class="wd-t">${esc(title)}</div><div class="wd-b">${esc(body)}</div>${action ? `<button class="btn pri sm" data-wact="enter">${esc(action)} <kbd>A</kbd></button>` : ''}`;
function worldDescribe(t) {
  const th = THEMES[t.level];
  if (t.kind === 'npc') { const l = t.line; return { html: `<div class="wd-t">${esc(t.npc.name)}</div><p class="wd-it${l.narr ? ' narr' : ''}" lang="it">${say(l.it)}${esc(l.it)}</p><p class="wd-es">${esc(l.es)}</p>${t.total > 1 ? '<button class="btn sm" data-wact="talk">Otra frase <kbd>A</kbd></button>' : ''}` }; }
  if (t.kind === 'gym') return { html: wdlg(`Palestra · ${th.name}`, 'Tarjetas, repasos, puntos débiles y escuchas de este mundo.', 'Entrar') };
  if (t.kind === 'stone') return { html: wdlg('Piedra de las contraseñas', 'Lee tu código de progreso o escribe uno para recuperar tu avance.', 'Leer') };
  if (t.kind === 'sign') {
    const mods = worldModel(t.level).mods, d = mods.filter(m => m.status === 'done' || m.status === 'review').length;
    return { html: wdlg(`Mundo ${t.level} · ${th.name}`, `${d} de ${mods.length} casetas superadas. ${C.levels.find(l => l.id === t.level)?.goal || ''}`, null) };
  }
  const m = t.mod; if (!m) return { html: '' };
  const title = m.type === 'exam' ? `Examen ${t.level}` : `Caseta ${m.num} · ${m.title}`;
  const tail = { locked: `Cerrada. Antes tienes que superar: ${m.missing.join(', ')}.`, soon: `${m.type === 'exam' ? 'El examen' : 'Esta caseta'} está en obras: su contenido aún está en preparación.`, progress: 'Estás a mitad de esta caseta.', available: 'Abierta: puedes empezarla.', done: 'Superada. Puedes volver a entrar para repasar.', review: 'Toca repasarla para mantenerla superada.' }[m.status];
  const action = { progress: 'Continuar', available: 'Entrar', done: 'Volver a entrar', review: 'Repasar' }[m.status] || null;
  return { html: wdlg(title, `${m.it} · ${tail}`, action) };
}
function worldEnter(t) {
  if (t.kind === 'gym') { location.hash = gymHref(t.level); return; }
  if (t.kind === 'stone') { modal(`<h3>Piedra de las contraseñas</h3>${codeCard('Tu código de progreso')}<h3 style="margin-top:14px">Escribir un código</h3>${restoreForm()}<div class="row" style="margin-top:14px"><button class="btn" data-act="closemodal">Cerrar</button></div>`); return; }
  const m = t.mod;
  if (!m || m.status === 'locked' || m.status === 'soon') return;
  location.hash = m.status === 'review' ? '#repaso' : '#leccion-' + m.id;
}
function viewWorld(arg) {
  const lv = arg && THEMES[arg.toUpperCase()] ? arg.toUpperCase() : curLevel();
  ui.world = lv;
  const th = THEMES[lv], wm = worldModel(lv), done = wm.mods.filter(m => m.status === 'done' || m.status === 'review').length;
  const arrow = d => `<svg viewBox="0 0 10 10" aria-hidden="true"><path d="${{ up: 'M5 2 9 7H1z', down: 'M5 8 1 3h8z', left: 'M2 5 7 1v8z', right: 'M8 5 3 9V1z' }[d]}" fill="currentColor"/></svg>`;
  const fx = rpgP().fx !== false && !ui.fxSlow;
  return `<section class="world ${fx ? 'fx' : ''}" id="wroot" data-level="${lv}">
    <canvas aria-label="Mapa del mundo ${lv}, ${esc(th.name)}. Muévete con las flechas y entra con Enter."></canvas>${fx ? '<i class="fx-dof fx-up" aria-hidden="true"></i><i class="fx-dof fx-down" aria-hidden="true"></i><i class="fx-vig" aria-hidden="true"></i>' : ''}
    <div class="wtop"><span class="wtitle"><b>Mundo ${lv}</b> ${esc(th.name)} · ${done}/${wm.mods.length}</span>${banner('mundo')}</div>
    <div class="wdialog" hidden aria-live="polite"></div>
    <div class="wpad"><div class="dpad">${['up', 'left', 'right', 'down'].map(d => `<button data-dir="${d}" class="d-${d}" aria-label="${{ up: 'Arriba', down: 'Abajo', left: 'Izquierda', right: 'Derecha' }[d]}">${arrow(d)}</button>`).join('')}</div><button class="abtn" data-a="1" aria-label="Entrar o hablar">A</button></div>
    <p class="whelp">Flechas o WASD para moverte · Enter para entrar o hablar · o toca una caseta o a un vecino</p>
    <nav class="sr-only" aria-label="Casetas del mundo ${lv}">${wm.mods.map(m => `<a href="#leccion-${m.id}">Caseta ${m.num}: ${esc(m.title)} (${ST_TEXT[m.status]})</a>`).join('')}<a href="${gymHref(lv)}">Palestra</a></nav>
  </section>`;
}
function mountWorldView(lv) {
  const root = $('#wroot'); if (!root) return;
  WV = mountWorld(root, worldModel(lv), { slow: () => { ui.fxSlow = true; root.classList.remove('fx'); root.querySelectorAll('.fx-dof,.fx-vig').forEach(e => e.remove()); toast('Luces y desenfoque desactivados: este dispositivo iba lento.'); }, enter: worldEnter, describe: worldDescribe, moved: p => { ui.wpos[lv] = p; try { sessionStorage.setItem('it-wpos', JSON.stringify(ui.wpos)); } catch { } } }, ui.wpos[lv]);
  window.__world = WV;
}
function renderMenu() {
  const m = $('#menu'); if (!m) return;
  $('#menubtn').hidden = !S.profile;
  if (!S.profile) { m.innerHTML = ''; return; }
  const st = E.moduleStatuses(C, S.progress), [r] = parseHash();
  m.innerHTML = `<p class="mh">Mundos</p>${LEVELS.map(lv => { const mods = C.modules.filter(x => x.level === lv), d = mods.filter(x => st[x.id] === 'done' || st[x.id] === 'review').length; return `<a href="#mundo-${lv.toLowerCase()}" class="mi ${r === 'mundo' && ui.world === lv ? 'on' : ''}"><span class="sw" style="background:${THEMES[lv].ui.accent}"></span><span><b>${lv} · ${THEMES[lv].name}</b><small>${d} de ${mods.length} casetas</small></span></a>`; }).join('')}
    <p class="mh">Academia</p><a class="mi" href="#inicio"><span class="sw ic"></span><span><b>Inicio</b><small>Tu siguiente paso y tu semana</small></span></a><a class="mi" href="#plan"><span class="sw ic"></span><span><b>Mi plan</b><small>Sesiones e itinerario</small></span></a><a class="mi" href="#progreso"><span class="sw ic"></span><span><b>Progreso</b><small>Competencias y código</small></span></a><a class="mi" href="#equipo"><span class="sw ic"></span><span><b>Equipo</b><small>Armas, cascos y armaduras</small></span></a>`;
}
function setMenu(open) { const m = $('#menu'), b = $('#menubtn'); if (!m || !b) return; m.hidden = !open; b.setAttribute('aria-expanded', String(open)); }

/* ---------- Progreso ---------- */
function viewProgress() {
  const comp = E.competences(S.weeks, day()), fc = E.forecast(C, S, day()), sm = summary();
  const wks = Object.entries(S.weeks).sort((a, b) => b[1].start.localeCompare(a[1].start)).slice(0, 8);
  const accOf = (w, c) => { const t = w.ex?.[c]; return t && t[1] ? pct(t[0] / t[1]) : '—'; };
  const scOf = (w, c) => { const t = w.sc?.[c]; return t && t[1] ? (t[0] / t[1]).toFixed(1).replace('.', ',') : '—'; };
  const errs = Object.entries(S.errors).sort((a, b) => b[1].n - a[1].n);
  const ev = allEvals().reverse();
  const dg = S.profile.diag;
  return `<section class="sec"><h1>Mi progreso</h1><p class="mut">Todos los datos proceden de tu actividad real: tiempo activo, ejercicios, tarjetas y correcciones.</p></section>
  <section class="sec grid"><div class="card"><h3>Competencias (últimas 4 semanas)</h3>${compBars(comp)}</div><div class="card"><h3>Horas de estudio</h3>${hoursChart()}</div><div class="card"><h3>Previsión</h3>${forecastRows(fc)}</div></section>
  <section class="sec"><h2>Evolución semanal</h2>${wks.length ? `<div class="card scroll"><table class="stack"><thead><tr><th>Semana</th><th>Minutos</th><th>Gramática</th><th>Vocabulario</th><th>Escucha</th><th>Escritura</th><th>Conversación</th></tr></thead><tbody>${wks.map(([k, w]) => `<tr><td data-l="Semana">${E.human(w.start)}</td><td data-l="Minutos">${E.weekMinutes(w)}</td><td data-l="Gramática">${accOf(w, 'grammar')}</td><td data-l="Vocabulario">${accOf(w, 'vocab')}</td><td data-l="Escucha">${accOf(w, 'listening')}</td><td data-l="Escritura">${scOf(w, 'writing')}</td><td data-l="Conversación">${scOf(w, 'speaking')}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">Aún no hay semanas registradas.</div>'}</section>
  <section class="sec"><h2>Historial de errores</h2>${errs.length ? `<div class="card scroll"><table class="stack"><thead><tr><th>Punto</th><th>Veces</th><th>Último</th><th>Estado</th><th>Ejemplo</th></tr></thead><tbody>${errs.map(([t, e]) => `<tr><td data-l="Punto">${esc(C.tags[t]?.label || t)}</td><td data-l="Veces">${e.n}</td><td data-l="Último">${e.last ? E.human(e.last) : '—'}</td><td data-l="Estado">${e.resolved ? 'Resuelto' : 'Activo'}</td><td data-l="Ejemplo">${e.recent?.[0] ? `${esc(e.recent[0].a)} → <strong>${esc(e.recent[0].sol)}</strong>` : ''}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">Sin errores registrados todavía.</div>'}</section>
  <section class="sec"><h2>Evaluaciones</h2>${ev.length ? `<div class="card scroll"><table class="stack"><thead><tr><th>Fecha</th><th>Tipo</th><th>Contenido</th><th>Resultado</th></tr></thead><tbody>${ev.map(e => `<tr><td data-l="Fecha">${E.human(e.at)}</td><td data-l="Tipo">${EVAL[e.type] || e.type}</td><td data-l="Contenido">${esc(evalRef(e))}</td><td data-l="Resultado"><strong>${pct(e.score)}</strong></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">Aún no hay evaluaciones.</div>'}</section>
  ${codeCard('Tu código de progreso')}
  <section class="sec card"><h3>Todas las casetas en lista</h3><p class="small">La ruta completa de A0 a B1 como lista, con el estado de cada módulo.</p><a class="btn sm" href="#ruta">Ver la lista</a></section>
  <section class="sec card"><h3>Prueba de nivel</h3>${dg ? `<p>${dg.restored ? `Punto de partida <strong>${dg.start}</strong>, recuperado de un código el ${E.human(dg.at)}.` : `Hecha el ${E.human(dg.at)}. Punto de partida: <strong>${dg.start}</strong>.`}</p>${diagBars(dg.blocks || {})}` : '<p class="mut">No la has hecho todavía.</p>'}<a class="btn sm" href="#diagnostico">${dg ? 'Repetir la prueba' : 'Hacer la prueba'}</a></section>
  <section class="sec card"><h3>Recuperar con un código</h3><p class="small">Sustituye el progreso de este dispositivo por el que guarda un código.</p>${restoreForm()}</section>
  <section class="sec card"><h3>Datos</h3><p class="small mut">${status.mode === 'db' ? 'Tu progreso se guarda en tu espacio privado de esta academia: nadie más puede verlo, tampoco quien comparta la página contigo.' : status.mode === 'local' ? 'Tu progreso se guarda automáticamente en este navegador. Si cambias de dispositivo o el navegador borra sus datos, recupéralo con tu código.' : 'Esta vista no puede guardar datos: lo que hagas se perderá al cerrar. Apunta tu código antes de salir.'}</p><button class="btn sm" data-act="askreset">Borrar todo mi progreso</button></section>`;
}
function diagBars(b) {
  const names = { A1: 'Fundamentos y A1', A2: 'A2', B1: 'B1', R: 'Lectura (B1)' };
  return `<div class="comp">${Object.entries(names).filter(([k]) => b[k] != null).map(([k, n]) => `<div><span>${n}</span>${meter(b[k])}<em>${pct(b[k])}</em></div>`).join('')}</div>`;
}

/* ---------- Código de progreso (como las contraseñas de los videojuegos clásicos) ---------- */
function progressCode() {
  const st = E.moduleStatuses(C, S.progress);
  const done = C.modules.filter(m => st[m.id] === 'done' || st[m.id] === 'review').map(m => m.id);
  const curMod = C.modules.find(m => st[m.id] === 'progress' && m.lessons.length);
  const ph = curMod ? Math.min(6, lst(curMod.id, curMod.lessons[0])?.phase || 0) : 0;
  const minutes = Object.values(S.weeks).reduce((a, w) => a + E.weekMinutes(w), 0) + (S.profile?.priorMinutes || 0);
  return encodeProgress({ startDate: S.profile?.startDate || day(), diag: S.profile?.diag?.start || null, done, current: curMod ? { id: curMod.id, phase: ph } : null, minutes, rpg: rpgP() });
}
function codeCard(title) {
  if (!S.profile) return '';
  const c = progressCode();
  return `<section class="sec card codecard"><h3>${esc(title)}</h3><p class="code" aria-label="Código de progreso">${esc(c)}</p>
    <div class="row"><button class="btn sm pri" data-act="copycode" data-c="${esc(c)}">Copiar</button><span class="tiny mut">Apúntalo o guárdalo en tus notas. Con él recuperas en cualquier dispositivo los módulos superados, el paso en el que vas, tu nivel de partida, las horas estudiadas y tu equipo. Cambia cada vez que avanzas.</span></div></section>`;
}
function restoreForm() {
  return `<form class="row" data-act="restore" style="flex-wrap:nowrap"><input type="text" placeholder="XXXX-XXXX-XXXX" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Código de progreso" style="max-width:320px;text-transform:uppercase"><button class="btn" type="button" data-act="restore">Recuperar</button></form>`;
}
let pendingRestore = null;
function askRestore(raw) {
  const r = decodeProgress(raw);
  if (!r.ok) { toast(r.error); return; }
  pendingRestore = r;
  const titles = r.done.map(id => C.mod[id]?.title).filter(Boolean);
  const cur = r.current && C.mod[r.current.id];
  modal(`<h3>Código válido</h3><ul class="small" style="padding-left:1.2em">
    <li>Empezaste el ${E.human(r.startDate)} ${E.parse(r.startDate).getFullYear()}${r.diag ? ` · punto de partida ${r.diag}` : ''}.</li>
    <li>${titles.length} módulo${titles.length === 1 ? '' : 's'} superado${titles.length === 1 ? '' : 's'}${titles.length ? `: ${esc(titles.slice(0, 6).join(', '))}${titles.length > 6 ? '…' : ''}` : ''}.</li>
    ${cur ? `<li>En curso: ${esc(cur.title)} (paso «${E.PHASES[Math.min(r.current.phase, 6)]}»).</li>` : ''}
    <li>${(r.minutes / 60).toFixed(1).replace('.', ',')} h estudiadas.</li></ul>
    <p class="small">${S.profile ? 'Esto sustituirá el progreso guardado en este dispositivo. ' : ''}Los módulos superados se volverán a comprobar con repasos en los próximos días y su vocabulario vuelve a tus tarjetas.</p>
    <div class="row"><button class="btn pri" data-act="dorestore">Recuperar mi progreso</button><button class="btn" data-act="closemodal">Cancelar</button></div>`);
}
async function doRestore() {
  const r = pendingRestore; pendingRestore = null; closeModal(); if (!r) return;
  const t = day(), prev = S.profile;
  const next = {
    profile: { createdAt: t, startDate: r.startDate, weeklyMin: prev?.weeklyMin || 120, days: prev?.days || [1, 3, 5, 0], diag: r.diag ? { at: t, start: r.diag, restored: true, blocks: {} } : null, skipDiag: !r.diag, priorMinutes: r.minutes, restoredAt: t, rpg: r.rpg ? { ...RPG.emptyRpg(), ...r.rpg } : RPG.emptyRpg() },
    progress: {}, vocab: {}, weeks: {}, errors: {}
  };
  let k = 0;
  const addW = (ids, st) => ids.forEach(id => { if (C.words[id] && !next.vocab[id]) { next.vocab[id] = st === 'new' ? { reps: 0, ease: 2.5, interval: 0, lapses: 0, due: t, state: 'new', added: t } : { reps: 2, ease: 2.5, interval: 3, lapses: 0, due: E.addDays(t, 1 + (k++ % 7)), state: 'learning', added: t, restored: true }; } });
  r.done.forEach((id, i) => {
    const m = C.mod[id]; if (!m) return;
    const ready = m.lessons.length && m.lessons.every(l => C.lessons[l]);
    next.progress[id] = { lessons: {}, doneAt: t, restored: true, ...(ready ? { review: { step: 0, due: E.addDays(t, 2 + (i % 6)) } } : {}) };
    if (ready) m.lessons.forEach(l => addW(C.lessons[l].vocab.concat(C.lessons[l].listening.vocab), 'learning'));
  });
  if (r.current && C.mod[r.current.id]?.lessons.length && !next.progress[r.current.id]) {
    const L = C.lessons[C.mod[r.current.id].lessons[0]];
    if (L) { next.progress[r.current.id] = { lessons: { [L.id]: { phase: r.current.phase, guided: {}, autonomous: {} } }, startedAt: t }; if (r.current.phase >= 4) addW(L.vocab, 'new'); }
  }
  ui.ex = {}; ui.quiz = {}; ui.step = {}; ui.bt = {}; ui.page = {}; ui.srs = null; ui.diag = null; ui.session = null;
  try { sessionStorage.removeItem('it-session'); } catch { }
  await replaceAll(next);
  ui.wpos = {}; location.hash = '#mundo'; render(); toast('Progreso recuperado.');
}

/* ---------- Prueba de nivel ---------- */
const diagItems = () => C.diag.blocks.flatMap(b => b.items);
function diagCount() {
  let n = 0;
  for (const it of diagItems()) {
    const k = `d:x|${it.id}`, st = ui.ex[k] || {};
    if (st.unknown) { n++; continue; }
    if (it.type === 'fill' || it.type === 'translate') { const el = document.getElementById(keyId(k) + '_in'); if ((el?.value || st.val || '').trim()) n++; }
    else if (st.val != null) n++;
  }
  return `${n} de ${diagItems().length} respondidas`;
}
function viewDiag() {
  const D = C.diag, dg = S.profile.diag;
  if (ui.diag?.result) return diagResult();
  if (!ui.diag?.running) return `${backLink('#inicio', 'Inicio')}<section class="sec lesson"><h1>Prueba de nivel</h1>
    <p>Mide dónde estás entre A0 y B1 para que el plan empiece en el sitio correcto. Son ${diagItems().length} preguntas en cuatro bloques (fundamentos y A1, A2, B1 y un texto de lectura) y una redacción opcional. Unos ${D.minutes} minutos.</p>
    <ul><li>No uses diccionario ni traductor.</li><li>Si no sabes algo, pulsa «No lo sé»: una respuesta adivinada falsea el resultado.</li><li>No pasa nada si los bloques avanzados te resultan imposibles: precisamente sirven para encontrar tu techo.</li></ul>
    <p class="small mut">Qué ocurre después: se fija tu punto de partida y se dan por superados los módulos cuyas preguntas aciertas todas (si además aciertas al menos el 70 % de su bloque). Esos módulos se vuelven a comprobar con un repaso a los 7 días. La comprensión auditiva y la expresión oral se evalúan en las sesiones y en los exámenes de nivel, no aquí.</p>
    ${dg ? `<div class="card"><p>Ya la hiciste el ${E.human(dg.at)} (punto de partida ${dg.start}). Repetirla no borra nada de lo que ya has completado.</p>${diagBars(dg.blocks)}</div>` : ''}
    <button class="btn pri" data-act="diagstart" style="margin-top:12px">Empezar la prueba</button></section>`;
  let num = 0;
  return `<section class="sec lesson"><h1>Prueba de nivel</h1><p class="sessbar"><span id="dcount">${diagCount()}</span><span class="tiny">Las preguntas en blanco cuentan como «No lo sé».</span></p>
    ${D.blocks.map(b => `<h2 style="margin-top:26px">${esc(b.title)}</h2>${b.passage ? `<div class="theory"><p style="margin:0;font-family:var(--serif);font-size:19px;line-height:1.5">${esc(b.passage)}</p></div>` : ''}${b.items.map(it => exHTML(it, 'd:x', { deferred: true, unknown: true, num: ++num, noFb: false })).join('')}`).join('')}
    ${ui.aiOK ? `<h2 style="margin-top:26px">Redacción (opcional)</h2><p><strong>${esc(D.production.prompt)}</strong></p><p class="small mut">${esc(D.production.es)}</p><textarea id="dprod" aria-label="Redacción">${esc(ui.drafts.diag ?? '')}</textarea>` : ''}
    <div class="lnav"><span></span><button class="btn pri" data-act="diagend">Terminar y ver el resultado</button></div></section>`;
}
async function diagEnd() {
  const items = diagItems();
  const answers = {};
  gradeDeferred('d:x', items);
  for (const it of items) { const st = ui.ex[`d:x|${it.id}`]; answers[it.id] = st.unknown ? null : st.val; }
  const res = E.scoreDiagnostic(C.diag, answers);
  C.diag.blocks.find(b => b.id === 'R').items.forEach(it => rec('reading', !!res.items[it.id]));
  const waived = E.waivedModules(C, res);
  for (const mid of waived) {
    const p = prog(mid, true);
    if (!p.doneAt && !p.waived) { p.waived = true; p.waivedAt = day(); if (C.mod[mid].lessons.length && C.mod[mid].lessons.every(id => C.lessons[id])) p.review = { step: 1, due: E.addDays(day(), 7) }; saveP(mid); }
  }
  S.profile.diag = { at: day(), blocks: res.blocks, start: res.start, waived, items: res.items };
  save('profile');
  const total = items.length, ok = Object.values(res.items).reduce((a, b) => a + b, 0);
  recEval('diag', 'diag', ok / total);
  const prod = ($('#dprod')?.value || '').trim(); ui.drafts.diag = '';
  ui.diag = { result: { res, waived, prod: prod ? { busy: ui.aiOK } : null } };
  render(); window.scrollTo(0, 0);
  if (prod && ui.aiOK) {
    try {
      const r = await AI.correctWriting({ level: 'por determinar (prueba de nivel A0–B1)', task: C.diag.production.prompt, text: prod, known: 'desconocido', tags: Object.keys(C.tags) });
      r.score = Math.max(0, Math.min(10, Number(r.score) || 0));
      ui.diag.result.prod = { res: r }; recScore('writing', r.score); logAIErrors(r.errors);
    } catch (e) { ui.diag.result.prod = { err: AI.aiError(e) }; }
    if (location.hash === '#diagnostico') render();
  }
}
function diagResult() {
  const { res, waived, prod } = ui.diag.result, cur = E.currentModule(C, S.progress);
  const text = { A0: 'Empiezas desde los fundamentos: pronunciación, saludos y primeras estructuras.', A1: 'Tienes base de A1: el plan salta lo que ya dominas y empieza por tus lagunas.', A2: 'Tu base de A1 es sólida y tienes parte del A2.', B1: 'Muestras rasgos de B1 en gramática y lectura.' };
  return `<section class="sec lesson"><h1>Tu resultado</h1><div class="card"><p style="font-size:18px">Punto de partida: <strong>${res.start}</strong>. ${text[res.start]}</p>${diagBars(res.blocks)}
    <p class="tiny mut" style="margin-top:10px">Criterio: A1 si aciertas al menos el 60 % del bloque 1; A2 si además superas el 85 % del bloque 1 y el 60 % del bloque 2; B1 si superas el 85 % de los bloques 1 y 2 y el 60 % del bloque 3. Es una ubicación, no una certificación.</p></div>
    <div class="card" style="margin-top:14px"><h3>Módulos que te saltas</h3>${waived.length ? `<ul>${waived.map(id => `<li>${esc(C.mod[id].title)} (${C.mod[id].level})</li>`).join('')}</ul><p class="small mut">Se confirmarán con un repaso dentro de 7 días cuando el módulo tenga contenido.</p>` : '<p class="mut">Ninguno: empezarás por el principio de tu nivel.</p>'}
      <p><strong>Empiezas por:</strong> ${cur ? esc(cur.title) : 'el primer módulo disponible'}${cur && cur.level !== res.start ? ` <span class="small mut">(es el primer módulo con contenido publicado y sin superar; el resto de ${res.start} se irá añadiendo)</span>` : ''}.</p></div>
    ${prod ? `<div class="card" style="margin-top:14px"><h3>Tu redacción</h3>${prod.busy ? '<p class="mut">El profesor IA está corrigiendo tu texto…</p>' : prod.err ? `<p class="notice err">${esc(prod.err)}</p>` : writeResult(prod.res)}</div>` : ''}
    <h2 style="margin-top:22px">Revisa tus respuestas</h2>${(() => { let n = 0; return C.diag.blocks.map(b => b.items.map(it => exHTML(it, 'd:x', { deferred: true, num: ++n })).join('')).join(''); })()}
    <div class="row" style="margin:18px 0"><a class="btn pri" href="${worldHref(cur?.level || res.start)}">Ir a mi mundo</a><a class="btn" href="#plan">Ver mi plan</a></div></section>`;
}

function viewNotFound() { return `<section class="sec"><h2>No se encuentra esta página</h2><a class="btn" href="#inicio">Ir al inicio</a></section>`; }

/* ======================= Enrutado ======================= */
const VIEWS = { equipo: viewGear, mundo: viewWorld, palestra: viewPractice, inicio: viewHome, plan: viewPlan, ruta: viewRoute, practica: viewPractice, progreso: viewProgress, leccion: viewLesson, escucha: viewListen, tarjetas: viewCards, diccionario: viewDict, conversacion: viewConv, escritura: viewWrite, repaso: viewReviews, errores: viewErrors, diagnostico: viewDiag, sesion: viewSession };
const TRACK = { leccion: 'grammar', repaso: 'grammar', errores: 'grammar', diagnostico: 'grammar', tarjetas: 'vocab', escucha: 'listening', conversacion: 'speaking', escritura: 'writing' };
function parseHash() {
  const h = decodeURIComponent(location.hash.slice(1));
  if (!h) return ['mundo', null];
  for (const p of ['leccion', 'escucha', 'escritura', 'sesion', 'conversacion', 'mundo', 'palestra']) if (h.startsWith(p + '-')) return [p, h.slice(p.length + 1)];
  return [VIEWS[h] ? h : 'mundo', null];
}
let lastRoute = '';
function banner(r) {
  let b = '';
  if (status.mode === 'memory') b += '<p class="notice">Esta vista no puede guardar tu progreso (sin sesión iniciada o sin almacenamiento disponible). Puedes usar la academia, pero lo que hagas se perderá al cerrar: apunta tu código de progreso en «Progreso».</p>';
  if (status.error && (status.mode === 'db' || status.mode === 'local')) b += `<p class="notice err">${esc(status.error)}</p>`;
  if (ui.session && r !== 'sesion' && S.profile) { const p = plan(), s = p.sessions.find(x => x.key === ui.session); if (s) b += `<p class="sessbar"><span>Sesión en curso: <strong>${esc(s.title)}</strong></span><a href="#sesion-${s.key}">Volver a la sesión</a></p>`; }
  return b;
}
function render() {
  const v = $('#view');
  if (status.mode === 'connecting') { v.innerHTML = '<p class="mut" style="padding:40px 0">Conectando con tu progreso…</p>'; return; }
  if (status.mode === 'error') { v.innerHTML = `<section class="sec card"><h2>No se puede abrir tu progreso</h2><p>${esc(status.error)}</p><p class="small mut">Tus datos no se han tocado. Comprueba la conexión y vuelve a intentarlo.</p><button class="btn pri" data-act="retryload">Reintentar</button></section>`; return; }
  const [r, arg] = parseHash();
  setMenu(false);
  const inWorld = !!S.profile && r === 'mundo';
  if (inWorld && WV && $('#wroot')) {
    const lv = arg && THEMES[arg.toUpperCase()] ? arg.toUpperCase() : curLevel();
    if (WV.level === lv) { WV.update(worldModel(lv)); const t = $('#wroot .wtop'); if (t) { const wm = worldModel(lv); t.innerHTML = `<span class="wtitle"><b>Mundo ${lv}</b> ${esc(THEMES[lv].name)} · ${wm.mods.filter(m => m.status === 'done' || m.status === 'review').length}/${wm.mods.length}</span>${banner('mundo')}`; } renderMenu(); return; }
  }
  if (WV) { WV.destroy(); WV = null; window.__world = null; }
  if (r + ':' + (arg || '') !== lastRoute) ui.arenaKey = null;
  ui.reg = {};
  if (['leccion', 'escucha', 'escritura'].includes(r) && C.mod[arg]) ui.world = C.mod[arg].level;
  const html = S.profile ? VIEWS[r](arg) : viewWelcome();
  const top = S.profile && ['inicio', 'plan', 'progreso', 'ruta', 'equipo'].includes(r) ? `<p class="paneltop"><a class="btn sm back" href="${worldHref()}">◀ Volver al mundo</a></p>` : '';
  v.innerHTML = (inWorld ? '' : banner(r)) + top + html;
  document.body.classList.toggle('in-world', inWorld);
  document.documentElement.dataset.world = ui.world || curLevelSafe();
  const wh = $('#where'); if (wh) wh.textContent = S.profile ? (inWorld ? '' : `Mundo ${ui.world || curLevelSafe()} · ${THEMES[ui.world || curLevelSafe()].name}`) : '';
  renderMenu();
  paintSprites(v); syncBattling();
  if (!$('#layer .modal')) focusBattle(v);
  if (inWorld) mountWorldView(ui.world);
  setTrack(S.profile ? TRACK[r] || null : null);
  const key = r + ':' + (arg || '');
  if (key !== lastRoute) { lastRoute = key; window.scrollTo(0, 0); }
  if (r === 'diccionario') filterDict();
}

function curLevelSafe() { try { return S.profile ? curLevel() : 'A0'; } catch { return 'A0'; } }

/* ======================= Acciones ======================= */
const ACTS = {
  pick: d => answer(d.k, +d.v),
  submit: d => { const r = ui.reg[d.k]; if (!r) return; if (r.ex.type === 'order') { const st = ui.ex[d.k] || {}; answer(d.k, (st.built || []).map(i => r.ex.words[i]).join(' ')); } else { const el = document.getElementById(keyId(d.k) + '_in'); if (!el?.value.trim()) { toast('Escribe una respuesta.'); return; } answer(d.k, el.value); } },
  chip: d => { const st = ui.ex[d.k] || (ui.ex[d.k] = {}); st.built = [...(st.built || []), +d.v]; refresh(d.k); },
  unchip: d => { const st = ui.ex[d.k] || (ui.ex[d.k] = {}); st.built = (st.built || []).slice(0, -1); refresh(d.k); },
  unknown: d => { const st = ui.ex[d.k] || (ui.ex[d.k] = {}); st.unknown = !st.unknown; if (st.unknown) { st.val = null; st.built = []; const el = document.getElementById(keyId(d.k) + '_in'); if (el) el.value = ''; } refresh(d.k); },
  hint: d => { const st = ui.ex[d.k] || (ui.ex[d.k] = {}); st.hint = true; refresh(d.k); },
  accent: d => { const el = document.getElementById(d.t); if (!el) return; const s = el.selectionStart ?? el.value.length, e = el.selectionEnd ?? s; el.value = el.value.slice(0, s) + d.c + el.value.slice(e); el.focus(); el.setSelectionRange(s + 1, s + 1); el.dispatchEvent(new Event('input', { bubbles: true })); },
  aicheck: d => aiCheck(d.k),
  say: d => AI.speak(d.t).catch(() => {}),
  step: d => gotoStep(d.m, d.s),
  consol: d => submitConsol(d.m),
  retry: d => { const q = ui.quiz[d.m]; ui.quiz[d.m] = { attempt: (q?.attempt || 1) + 1, result: null }; render(); window.scrollTo(0, 0); },
  play: d => play(d.m, +d.r),
  stop: () => AI.stopSpeaking(),
  srsstart: () => { ui.srs = { queue: srsQueue(), i: 0, flipped: false, done: 0, ok: 0, again: {} }; render(); },
  flip: () => { ui.srs.flipped = true; render(); },
  grade: d => grade(+d.g),
  chatstart: d => chatStart(d.id),
  chatend: () => chatEnd(),
  chatreset: d => { ui.chat = null; chatStart(d.id); },
  writecheck: d => writeCheck(d.m),
  revcheck: d => reviewCheck(d.m),
  revretry: d => { const q = ui.quiz['r' + d.m]; delete ui.bt[`r:${d.m}:${q.attempt}`]; ui.quiz['r' + d.m] = { attempt: q.attempt + 1, result: null }; if (ui.arenaKey) ui.arenaKey = `r:${d.m}:${q.attempt + 1}`; render(); },
  theory: (d, el, e) => { ui.step[d.m] = 1; },
  diagstart: () => { for (const k of Object.keys(ui.ex)) if (k.startsWith('d:x|')) delete ui.ex[k]; ui.diag = { running: true }; render(); window.scrollTo(0, 0); },
  diagend: () => diagEnd(),
  sessstart: d => { ui.session = d.k; try { sessionStorage.setItem('it-session', d.k); } catch { } const w = week(); w.sessions[d.k] = { ...(w.sessions[d.k] || {}), started: day() }; saveWeek(); render(); },
  sessend: d => { flushTime(); const w = week(); const r = w.sessions[d.k] || {}; w.sessions[d.k] = { ...r, done: true, at: day(), min: r.min || 0 }; save('weeks', E.isoWeek(day())); if (ui.session === d.k) { ui.session = null; try { sessionStorage.removeItem('it-session'); } catch { } } toast('Sesión registrada.'); location.hash = '#plan'; },
  goact: (d, el) => { if (d.kind === 'consolidation') ui.step[d.ref] = 6; if (ui.session !== d.k && !S.weeks[E.isoWeek(day())]?.sessions?.[d.k]?.done) ACTS.sessstart({ k: d.k }); },
  resched: () => { const p = plan(), w = week(); w.move = { ...(w.move || {}), ...E.reschedule(p, day()) }; save('weeks', E.isoWeek(day())); toast('Sesiones recolocadas en los días que quedan.'); render(); },
  onboard: d => {
    const days = [0, 1, 2, 3].map(i => +$('#sd' + i).value);
    S.profile = { createdAt: day(), startDate: day(), weeklyMin: +$('#wmin').value, days, diag: null, skipDiag: d.go === 'zero' };
    save('profile'); location.hash = d.go === 'diag' ? '#diagnostico' : '#mundo-a0'; render();
  },
  askreset: () => modal(`<h3>¿Borrar todo tu progreso?</h3><p>Se eliminarán tu plan, la prueba de nivel, las lecciones, las tarjetas y el historial. No se puede deshacer.</p><div class="row"><button class="btn pri" data-act="doreset">Sí, borrar todo</button><button class="btn" data-act="closemodal">Cancelar</button></div>`),
  doreset: async () => { closeModal(); await resetAll(); ui.ex = {}; ui.quiz = {}; ui.step = {}; ui.bt = {}; ui.page = {}; ui.srs = null; ui.session = null; ui.diag = null; location.hash = '#inicio'; render(); toast('Progreso borrado.'); },
  closemodal: () => closeModal(),
  retryload: () => load(),
  menu: () => setMenu($('#menu').hidden),
  copycode: async d => { try { await navigator.clipboard.writeText(d.c); toast('Código copiado.'); } catch { toast('No se ha podido copiar: apúntalo a mano.'); } },
  restore: (d, el) => askRestore(el.closest('form')?.querySelector('input')?.value || ''),
  dorestore: () => doRestore(),
  tpage: d => { ui.page[d.m] = +d.p; render(); window.scrollTo(0, 0); },
  bstart: d => { const B = ui.bt[d.b]; if (!B || B.phase !== 'intro') return; B.phase = 'ask'; persistBattle(B); renderBattle(d.b); },
  bunk: d => { const B = ui.bt[d.b]; if (!B || B.phase !== 'ask') return; const ex = curItem(B), k = curKey(B); ui.reg[k] = ui.reg[k] || { ex, ctx: d.b, o: {} }; ui.ex[k] = { ...(ui.ex[k] || {}), val: null, ok: false, near: false, unknown: true, done: true }; onResult(d.b, ex, null, { ok: false }); battleAnswer(d.b, k, { ok: false }, true); },
  bnext: d => battleNext(d.b),
  bok: d => battleOk(d.b),
  bdead: d => { const B = ui.bt[d.b]; if (!B) return; const lv = B.spec.lv; delete ui.bt[d.b]; ui.step[B.spec.mid] = 0; location.hash = worldHref(lv); },
  brestart: d => battleRestart(d.b),
  bopen: d => { ui.arenaKey = d.b; render(); },
  bclose: () => { ui.arenaKey = null; render(); },
  bmenu: d => showMenu(battleMenu(d.b)),
  lmenu: d => showMenu(lessonMenu(d.m)),
  bdialog: d => { const LS = C.lessons[C.mod[d.m]?.lessons[0]]?.listening; if (!LS) return; modal(`<h3>${esc(LS.title)}</h3><p class="small mut">${esc(LS.context)}</p>${LS.lines.map(l => `<p><strong>${esc(l.who)}:</strong> <span lang="it">${esc(l.text)}</span></p>`).join('')}<div class="row"><button class="btn pri" data-act="closemodal">Volver al combate<kbd>Esc</kbd></button></div>`); $('#layer .modal .btn.pri')?.focus(); },
  bteach: d => { const B = ui.bt[d.b]; if (!B?.spec.L) return; const Lx = B.spec.L; modal(`${teacherHTML(B.spec.lv, Lx.reading ? { it: 'Ecco il testo. Leggi con attenzione.', es: 'Aquí tienes el texto. Léelo con atención.' } : { it: 'Certo! Ecco di nuovo la regola.', es: '¡Claro! Aquí tienes otra vez la regla.' })}${Lx.reading ? readingHTML(Lx) : ''}${Lx.theory.map(theoryHTML).join('')}<div class="row" style="margin-top:12px"><button class="btn pri" data-act="closemodal">Volver al combate<kbd>Esc</kbd></button></div>`); $('#layer .modal .btn.pri')?.focus({ preventScroll: true }); },
  bfast: () => { const R = rpgP(); R.fast = !R.fast; save('profile'); render(); },
  bfx: () => { const R = rpgP(); R.fx = R.fx === false; ui.fxSlow = false; save('profile'); if (WV) { WV.destroy(); WV = null; } render(); },
  equip: d => { const g = C.gear.find(x => x.id === d.id); if (!g) return; rpgP().eq[g.slot] = g.id; save('profile'); toast(`Equipado: ${g.name}`); if ($('#layer .modal')) closeModal(); render(); },
  unequip: d => { rpgP().eq[d.s] = null; save('profile'); render(); }
};
document.addEventListener('click', e => {
  if (!e.target.closest('.menuwrap')) setMenu(false);
  const b = e.target.closest('[data-act]'); if (!b) return;
  const a = b.dataset.act;
  if (a === 'closemodal' && b.classList.contains('modal') && e.target !== b) return; // clic en el fondo oscuro, no en la tarjeta
  if (b.closest('#layer .kmenu')) { // opción de un menú: se cierra y se ejecuta (los ajustes vuelven a abrir el menú)
    const f = ACTS[a]; if (!f) { closeModal(); return; }
    if (b.tagName !== 'A') e.preventDefault();
    const again = b.hasAttribute('data-keep') && ui.menu;
    closeModal(); f(b.dataset, b, e);
    if (again) showMenu(ui.menu); else if (a === 'closemodal') focusBattle();
    return;
  }
  if (b.tagName === 'FORM') return;
  const f = ACTS[a]; if (!f) return;
  const isLink = b.tagName === 'A';
  if (!isLink) e.preventDefault();
  f(b.dataset, b, e);
});
document.addEventListener('submit', e => {
  const rf = e.target.closest('form[data-act="restore"]');
  if (rf) { e.preventDefault(); askRestore(rf.querySelector('input')?.value || ''); return; }
  const f = e.target.closest('form[data-act="chatsend"]'); if (!f) return;
  e.preventDefault(); const t = $('#chatin'); chatSend(t.value);
});
/* ---------- Teclado ---------- */
const FOCUSABLE = 'button:not([disabled]), a[href], input:not([disabled]), [tabindex="0"]';
// Flechas dentro de un grupo de botones (opciones, palabras, menús, barra de acciones): mueven el foco.
function arrowNav(e) {
  const dir = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!dir) return false;
  const g = e.target.closest?.('.opts, .tok, .chips, .bact, .kmenu, .steps, .acc'); if (!g) return false;
  const list = [...g.querySelectorAll(FOCUSABLE)], i = list.indexOf(e.target); if (i < 0 || !list.length) return false;
  e.preventDefault(); list[(i + dir + list.length) % list.length].focus(); return true;
}
function battleKeys(bs, e, typing, onCtl) {
  const key = bs.dataset.b, B = ui.bt[key]; if (!B) return;
  if (e.key === 'Escape') { e.preventDefault(); showMenu(battleMenu(key)); return; }
  if (typing) { if (e.key === 'Enter' && !e.shiftKey && e.target.dataset.k) { e.preventDefault(); ACTS.submit({ k: e.target.dataset.k }); } return; }
  if (arrowNav(e)) return;
  const opts = [...bs.querySelectorAll('.bpanel .opts button, .bpanel .tok button, .bpanel .chips button')];
  if (/^Arrow/.test(e.key) && B.phase === 'ask' && opts.length) { const f = opts.find(b => !b.disabled); if (f) { e.preventDefault(); f.focus(); } return; }
  if (e.key === 'Enter') { if (onCtl || e.repeat) return; const p = bs.querySelector('.bact [data-primary]:not([disabled])'); if (p) { e.preventDefault(); p.click(); } return; }
  if (/^[0-9]$/.test(e.key) && B.phase === 'ask') { const b = opts[(e.key === '0' ? 10 : +e.key) - 1]; if (b && !b.disabled) { e.preventDefault(); b.click(); } return; }
  const k = e.key === 'Backspace' ? 'backspace' : e.key.length === 1 ? e.key.toLowerCase() : '';
  if (!k || e.repeat) return;
  const sc = bs.querySelector(`[data-key="${k}"]:not([disabled])`); if (sc) { e.preventDefault(); sc.click(); }
}
function lessonKeys(mid, e, typing, onCtl) {
  if (typing) return false;
  if (e.key === 'Escape') { e.preventDefault(); showMenu(lessonMenu(mid)); return true; }
  if (arrowNav(e)) return true;
  if (e.key === 'ArrowRight' || (e.key === 'Enter' && !onCtl && !e.repeat)) { const n = $('#lfoot [data-lnext]:not([disabled])'); if (n) { e.preventDefault(); n.click(); return true; } }
  if (e.key === 'ArrowLeft') { const p = $('#lfoot [data-lprev]'); if (p) { e.preventDefault(); p.click(); return true; } }
  return false;
}
document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const t = e.target, typing = /INPUT|TEXTAREA|SELECT/.test(t.tagName) || !!t.isContentEditable, onCtl = !typing && !!t.closest?.('button, a[href], [role=button]');
  const md = $('#layer .modal');
  if (md) {
    if (e.key === 'Escape') { e.preventDefault(); closeModal(); focusBattle(); return; }
    const km = md.querySelector('.kmenu');
    if (km && !typing) { if (arrowNav(e)) return; if (/^[1-9]$/.test(e.key)) { const it = km.querySelector(`[data-key="${e.key}"]:not([disabled])`); if (it) { e.preventDefault(); it.click(); } } }
    return;
  }
  if (e.key === 'Escape' && !$('#menu')?.hidden) { setMenu(false); $('#menubtn')?.focus(); return; }
  const bs = document.querySelector('.bscreen');
  if (bs) { battleKeys(bs, e, typing, onCtl); return; }
  const [r, arg] = S.profile ? parseHash() : ['', null];
  if (r === 'leccion' && C.mod[arg] && lessonKeys(arg, e, typing, onCtl)) return;
  if (e.key === 'Escape') { if (S.profile && r !== 'mundo' && !typing) location.hash = worldHref(); return; }
  if (!typing && arrowNav(e)) return;
  if (e.key !== 'Enter' || e.shiftKey) return;
  if (t.id === 'chatin') { e.preventDefault(); chatSend(t.value); return; }
  if (t.tagName === 'INPUT' && t.dataset.k) { const rr = ui.reg[t.dataset.k]; e.preventDefault(); if (rr && !rr.o.deferred) ACTS.submit({ k: t.dataset.k }); }
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'wtext') ui.drafts[t.dataset.m] = t.value;
  if (t.id === 'dprod') ui.drafts.diag = t.value;
  if (t.id === 'chatin') ui.drafts.chat = t.value;
  if (t.id === 'dq') { ui.dict.q = t.value; filterDict(); }
  if (t.tagName === 'INPUT' && t.dataset.k) { const st = ui.ex[t.dataset.k] || (ui.ex[t.dataset.k] = {}); if (!st.done) { st.val = t.value; if (t.value) st.unknown = false; } if (t.dataset.k.startsWith('d:x|')) { const c = $('#dcount'); if (c) c.textContent = diagCount(); } }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.set === 'day' && S.profile) { const days = [0, 1, 2, 3].map(i => +$('#sd' + i).value); S.profile.days = days; const w = week(); w.move = {}; saveWeek(); save('profile'); render(); }
  if (t.dataset.set === 'wmin' && S.profile) { S.profile.weeklyMin = +t.value; save('profile'); render(); }
  if (t.dataset.set === 'dcat') { ui.dict.cat = t.value; filterDict(); }
});
addEventListener('hashchange', () => { if ($('#layer .kmenu')) closeModal(); render(); });

/* ======================= Arranque ======================= */
async function start(hot) {
  try {
    const get = f => fetch(f).then(r => { if (!r.ok) throw new Error(f); return r.json(); });
    const [cur, voc, diag, sc, np, rp] = await Promise.all(['data/curriculum.json', 'data/vocab.json', 'data/diagnostic.json', 'data/scenarios.json', 'data/npcs.json', 'data/rpg.json'].map(get));
    Object.assign(C, { modules: cur.modules, levels: cur.levels, tags: cur.tags, comp: cur.competences, cats: voc.categories, diag, scenarios: sc.scenarios, npcs: np.worlds, teachers: np.teachers, enemies: rp.enemies, gear: rp.gear, rpgHero: rp.hero || {} });
    cur.modules.forEach(m => { C.mod[m.id] = m; });
    voc.words.forEach(w => { C.words[w.id] = w; });
    const ids = cur.modules.flatMap(m => m.lessons);
    const ls = await Promise.all(ids.map(id => get(`data/lessons/${id}.json`)));
    ls.forEach(L => { C.lessons[L.id] = L; for (const ex of [...L.guided, ...L.autonomous, ...L.consolidation.items]) if (ex.tag && ex.tag !== 'otro') (C.byTag[ex.tag] = C.byTag[ex.tag] || []).push(ex); });
  } catch (e) {
    $('#view').innerHTML = `<section class="sec card"><h2>No se ha podido cargar el contenido</h2><p class="mut">${esc(e.message)}</p></section>`; return;
  }
  if (hot?.drafts) ui.drafts = hot.drafts;
  try { ui.wpos = JSON.parse(sessionStorage.getItem('it-wpos') || '{}'); } catch { ui.wpos = {}; }
  try { ui.session = hot?.session || sessionStorage.getItem('it-session') || null; } catch { ui.session = hot?.session || null; }
  const hdr = document.querySelector('.top');
  if (hdr) { const setH = () => document.documentElement.style.setProperty('--hh', hdr.offsetHeight + 'px'); const hro = new ResizeObserver(setH); hro.observe(hdr); setH(); }
  window.__app = { ui, S, C }; // para las pruebas automáticas
  onStatus(() => render());
  render();
  await init();
  if (hot?.chat) { const sc = C.scenarios.find(s => s.id === hot.chat.id); if (sc) ui.chat = { sc, sys: hot.chat.sys, msgs: hot.chat.msgs || [], busy: false, result: null, err: null }; }
  render();
  AI.getSample().then(s => { ui.aiOK = !!s; render(); });
  AI.getTTS().then(t => { ui.ttsOK = !!t; render(); });
  window.claude?.hot?.snapshot?.(() => ({ drafts: ui.drafts, session: ui.session, chat: ui.chat ? { id: ui.chat.sc.id, sys: ui.chat.sys, msgs: ui.chat.msgs } : null }));
}
{
  const h = window.claude?.hot;
  if (h?.ready) h.ready(start); else start(h?.data ?? {});
}
