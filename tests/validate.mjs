import fs from 'fs';
const R = new URL('../data/', import.meta.url).pathname;
const J = p => JSON.parse(fs.readFileSync(R + p, 'utf8'));
const errs = [];
const cur = J('curriculum.json'), voc = J('vocab.json'), diag = J('diagnostic.json'), sc = J('scenarios.json');
const mods = new Map(); const seen = new Set();
for (const m of cur.modules) {
  if (mods.has(m.id)) errs.push('dup module ' + m.id);
  for (const p of m.prereq) if (!seen.has(p)) errs.push(`prereq ${p} of ${m.id} not earlier`);
  mods.set(m.id, m); seen.add(m.id);
}
const words = new Map(); for (const w of voc.words) { if (words.has(w.id)) errs.push('dup word ' + w.id); words.set(w.id, w); if (!voc.categories[w.cat]) errs.push('bad cat ' + w.id); }
const usedWords = new Set();
const tok = s => s.split(' ');
const strip = s => s.replace(/[.,;:!?¿¡]/g, '');
function checkEx(e, where) {
  if (!e.id) errs.push(where + ' no id');
  if (e.tag && !cur.tags[e.tag]) errs.push(`${where}/${e.id} bad tag ${e.tag}`);
  if (e.type === 'mc') { if (!Array.isArray(e.options) || !(e.answer >= 0 && e.answer < e.options.length)) errs.push(`${where}/${e.id} mc answer`); }
  else if (e.type === 'error') { const t = tok(e.sentence); if (strip(t[e.answer] || '') !== e.wrong) errs.push(`${where}/${e.id} error token "${t[e.answer]}" != ${e.wrong}`); if (!e.fix) errs.push(where + e.id + ' no fix'); }
  else if (['fill', 'translate', 'order'].includes(e.type)) { if (!Array.isArray(e.answer) || !e.answer.length) errs.push(`${where}/${e.id} answer`); if (e.type === 'fill' && !e.prompt.includes('___')) errs.push(`${where}/${e.id} fill no blank`); if (e.type === 'order') { const a = e.answer[0].split(' ').map(strip).sort().join('|'), b = e.words.map(strip).sort().join('|'); if (a !== b) errs.push(`${where}/${e.id} order words mismatch`); } }
  else errs.push(`${where}/${e.id} unknown type ${e.type}`);
  if (!e.explain) errs.push(`${where}/${e.id} no explain`);
}
let nl = 0;
for (const m of cur.modules) for (const lid of m.lessons) {
  nl++;
  const L = J('lessons/' + lid + '.json');
  if (L.module !== m.id) errs.push(lid + ' module mismatch');
  const ids = new Set();
  for (const k of ['guided', 'autonomous']) for (const e of L[k]) { checkEx(e, lid + '/' + k); if (ids.has(k + e.id)) errs.push('dup ex ' + lid + e.id); ids.add(k + e.id); }
  for (const e of L.consolidation.items) checkEx(e, lid + '/consol');
  for (const e of L.listening.questions) checkEx(e, lid + '/listen');
  for (const w of [...L.vocab, ...L.listening.vocab]) { if (!words.has(w)) errs.push(`${lid} vocab ${w} missing`); if (usedWords.has(w)) errs.push(`${lid} vocab ${w} reused`); usedWords.add(w); }
  for (const b of L.theory) if (!['p', 'rule', 'table', 'compare', 'warn', 'list'].includes(b.t)) errs.push(lid + ' theory type ' + b.t);
  if (L.exam) { if (!L.reading?.text?.length || L.reading.text.length !== L.reading.es?.length) errs.push(lid + ' reading'); }
  else if (L.examples.length < 5 || L.examples.length > 10) errs.push(lid + ' examples count');
  for (const l of L.listening.lines) if (!['buttery', 'airy', 'glassy', 'rounded'].includes(l.voice)) errs.push(lid + ' voice');
}
for (const w of words.keys()) if (!usedWords.has(w)) errs.push('word unused ' + w);
let nd = 0; const dids = new Set();
for (const b of diag.blocks) for (const e of b.items) { nd++; if (dids.has(e.id)) errs.push('dup diag ' + e.id); dids.add(e.id); if (e.module && !mods.has(e.module)) errs.push('diag module ' + e.module); e.tag = null; checkEx(e, 'diag'); }
for (const s of sc.scenarios) if (!mods.has(s.after)) errs.push('scenario after ' + s.after);
console.log({ lessons: nl, words: words.size, diagItems: nd, errors: errs.length });
errs.forEach(e => console.log(' -', e));
