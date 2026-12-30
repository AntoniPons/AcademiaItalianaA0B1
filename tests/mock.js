(() => {
  const KEY = 'mockdb', store = JSON.parse(localStorage.getItem(KEY) || '{}');
  const persist = () => localStorage.setItem(KEY, JSON.stringify(store));
  const cl = o => JSON.parse(JSON.stringify(o));
  const snap = (id, d) => ({ id, exists: d !== undefined, data: () => (d === undefined ? undefined : cl(d)), metadata: { fromCache: false, hasPendingWrites: false } });
  const docRef = path => ({ id: path.split('/').pop(), path, get: async () => snap(path.split('/').pop(), store[path]), set: async d => { store[path] = cl(d); persist(); }, delete: async () => { delete store[path]; persist(); }, collection: sub => colRef(path + '/' + sub) });
  const colRef = path => ({ path, doc: id => docRef(path + '/' + id), get: async () => { const docs = Object.keys(store).filter(k => k.startsWith(path + '/') && !k.slice(path.length + 1).includes('/')).map(k => snap(k.split('/').pop(), store[k])); return { docs, size: docs.length, empty: !docs.length }; } });
  const db = { doc: docRef, collection: colRef };
  const user = { id: async () => 'u123' };
  let turn = 0;
  const sample = Object.assign(async () => ({ text: ['Ciao! Come ti chiami?', 'Piacere! Di dove sei?', 'Bello! E com\'è la tua camera?', 'Perfetto, grazie!'][turn++ % 4] }), {
    json: async p => p.includes('"valid"') ? { valid: true, explanation: 'Variante correcta.' }
      : p.includes('"communication"') ? { communication: 7, accuracy: 6, fluency: 6, summary: 'Comunicas bien con algunos errores.', errors: [{ original: 'sono 20 anni', correct: 'ho 20 anni', type: 'conjugacion', severity: 'grave', explanation: 'La edad va con avere.', rule: 'avere + anni', tag: 'avere-eta' }], useful: [{ it: 'Piacere mio', es: 'El gusto es mío' }], next: 'Repasa avere.' }
      : { score: 7, summary: 'Texto claro con dos errores.', errors: [{ original: 'Io sono bene', correct: 'Io sto bene', type: 'vocabulario', severity: 'grave', explanation: 'Para la salud se usa stare.', rule: 'stare bene', tag: 'essere-stare' }, { original: 'il zaino', correct: 'lo zaino', type: 'articulo', severity: 'grave', explanation: 'z → lo', rule: 'lo + z', tag: 'art-det-lo' }], corrected: 'Io sto bene. Lo zaino è sotto il letto.', natural: 'Sto bene. Lo zaino è sotto il letto.', strengths: ['Frases claras'], next: 'Repasa el artículo lo.' },
    limits: async () => ({})
  });
  window.__spoken = [];
  const tts = { speak: async x => { window.__spoken.push(x); }, stop() {}, onState() {} };
  window.claude = { use: async n => ({ db, user, sample, tts })[n] ?? null };
})();
