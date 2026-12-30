// store.js — persistencia del progreso.
// · Dentro de Claude: base de datos del artefacto, privada para cada usuario (modo 'db').
// · Fuera de Claude (GitHub Pages, local): almacenamiento del navegador (modo 'local'); el código de progreso es la copia de seguridad.
// · Si nada está disponible: en memoria, con aviso (modo 'memory'). Nunca se simula guardar.

export const S = { profile: null, progress: {}, vocab: {}, weeks: {}, errors: {} };
export const status = { mode: 'connecting', error: null }; // connecting | db | local | memory | error

let db = null, root = null, loaded = false, saveMode = 'db';
const queue = new Map();
const listeners = new Set();
export const onStatus = fn => listeners.add(fn);
const emit = () => listeners.forEach(fn => fn(status));

const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej({ code: 'timeout' }), ms))]);

// Almacén del navegador con la misma interfaz mínima que la base de datos del artefacto.
function browserDB() {
  const KEY = 'italiano-b1:v1';
  let mem;
  try { mem = JSON.parse(localStorage.getItem(KEY) || '{}'); localStorage.setItem(KEY + ':test', '1'); localStorage.removeItem(KEY + ':test'); } catch { return null; }
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch { throw { code: 'quota_exceeded' }; } };
  const cl = o => JSON.parse(JSON.stringify(o));
  const snap = (id, d) => ({ id, exists: d !== undefined, data: () => (d === undefined ? undefined : cl(d)), metadata: { fromCache: false, hasPendingWrites: false } });
  const docRef = path => ({ id: path.split('/').pop(), path, get: async () => snap(path.split('/').pop(), mem[path]), set: async d => { mem[path] = cl(d); persist(); }, delete: async () => { delete mem[path]; persist(); }, collection: sub => colRef(path + '/' + sub) });
  const colRef = path => ({ path, doc: id => docRef(path + '/' + id), get: async () => { const docs = Object.keys(mem).filter(k => k.startsWith(path + '/') && !k.slice(path.length + 1).includes('/')).map(k => snap(k.split('/').pop(), mem[k])); return { docs, size: docs.length, empty: !docs.length }; } });
  return { doc: docRef, collection: colRef };
}

export async function init() {
  const c = window.claude;
  if (!c?.use) {
    db = browserDB();
    if (!db) { status.mode = 'memory'; loaded = true; emit(); return; }
    saveMode = 'local'; root = db.doc('data/users/local/profile');
    try { navigator.storage?.persist?.(); } catch { }
    await load(); return;
  }
  try {
    const [user, dbx] = await Promise.all([c.use('user'), c.use('db')]);
    const id = user ? await user.id() : null;
    if (!dbx || !id) { status.mode = 'memory'; loaded = true; emit(); return; }
    db = dbx;
    root = db.doc(`data/users/${id}/profile`);
    await load();
  } catch (e) {
    status.mode = 'memory'; status.error = e?.message || String(e?.code || e); loaded = true; emit();
  }
}

export async function load() {
  status.mode = 'connecting'; status.error = null; emit();
  try {
    const cols = ['progress', 'vocab', 'weeks', 'errors'];
    const [p, ...snaps] = await withTimeout(Promise.all([root.get(), ...cols.map(k => root.collection(k).get())]), 10000);
    S.profile = p.exists ? { ...p.data() } : null;
    cols.forEach((k, i) => { S[k] = {}; for (const d of snaps[i].docs) S[k][d.id] = JSON.parse(JSON.stringify(d.data())); });
    loaded = true; status.mode = saveMode;
  } catch (e) {
    status.mode = 'error';
    status.error = e?.code === 'timeout' ? 'No se ha podido conectar con tu progreso en 10 segundos.' : (e?.message || 'Error al leer tu progreso.');
  }
  emit();
}

export const canSave = () => status.mode === 'db' || status.mode === 'local';
export const isLoaded = () => loaded;

async function write(key, ref, data) {
  let q = queue.get(key);
  if (!q) { q = { busy: false, next: null }; queue.set(key, q); }
  q.next = data;
  if (q.busy) return;
  q.busy = true;
  while (q.next) {
    const d = q.next; q.next = null;
    try { await ref.set(d); }
    catch (e) {
      if (e?.code === 'unavailable') {
        await new Promise(r => setTimeout(r, 600 + Math.random() * 900));
        try { await ref.set(d); } catch (e2) { report(e2); }
      } else report(e);
    }
  }
  q.busy = false;
}
function report(e) {
  status.error = e?.code === 'quota_exceeded' ? 'La base de datos está llena: no se pueden guardar más datos.' : 'No se ha podido guardar el último cambio.';
  emit();
}
const clone = o => JSON.parse(JSON.stringify(o));

// Guarda un documento completo. kind: 'profile' | 'progress' | 'vocab' | 'weeks' | 'errors'
export function save(kind, id) {
  if (!loaded) return;
  if (kind === 'profile') { if (canSave()) write('profile', root, clone(S.profile)); return; }
  const data = S[kind][id];
  if (canSave() && data) write(`${kind}/${id}`, root.collection(kind).doc(id), clone(data));
}
export async function remove(kind, id) {
  delete S[kind][id];
  if (canSave()) { try { await root.collection(kind).doc(id).delete(); } catch (e) { report(e); } }
}
export async function resetAll() {
  if (canSave()) {
    for (const k of ['progress', 'vocab', 'weeks', 'errors']) for (const id of Object.keys(S[k])) { try { await root.collection(k).doc(id).delete(); } catch (e) { report(e); } }
    try { await root.delete(); } catch (e) { report(e); }
  }
  S.profile = null; S.progress = {}; S.vocab = {}; S.weeks = {}; S.errors = {};
}
// Sustituye todo el progreso por otro estado (restauración desde un código).
export async function replaceAll(next) {
  await resetAll();
  Object.assign(S, next);
  save('profile');
  for (const k of ['progress', 'vocab', 'weeks', 'errors']) for (const id of Object.keys(S[k])) save(k, id);
}
