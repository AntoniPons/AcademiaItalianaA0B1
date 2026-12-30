// store.js — persistencia del progreso en la base de datos del artefacto (privada para cada usuario).
// Si la base de datos no está disponible, la app funciona en memoria y lo avisa: nunca simula guardar.

export const S = { profile: null, progress: {}, vocab: {}, weeks: {}, errors: {} };
export const status = { mode: 'connecting', error: null }; // connecting | db | memory | error

let db = null, root = null, loaded = false;
const queue = new Map();
const listeners = new Set();
export const onStatus = fn => listeners.add(fn);
const emit = () => listeners.forEach(fn => fn(status));

const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej({ code: 'timeout' }), ms))]);

export async function init() {
  const c = window.claude;
  if (!c?.use) { status.mode = 'memory'; loaded = true; emit(); return; }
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
    loaded = true; status.mode = 'db';
  } catch (e) {
    status.mode = 'error';
    status.error = e?.code === 'timeout' ? 'No se ha podido conectar con tu progreso en 10 segundos.' : (e?.message || 'Error al leer tu progreso.');
  }
  emit();
}

export const canSave = () => status.mode === 'db';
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
