# Genera los datos de las lecciones nuevas a partir de a1.py, a2.py y b1.py (sobre el contenido base).
import json, os, sys, importlib
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
import lib
for f in sorted(os.listdir(HERE)):
    if f.endswith('.py') and f[:2] in ('a1', 'a2', 'b1'): importlib.import_module(f[:-3])
voc = json.load(open(os.path.join(HERE, 'base_vocab.json')))
cur = json.load(open(os.path.join(HERE, 'base_curriculum.json')))
base_ids = {w['id'] for w in voc['words']}
clash = base_ids & set(lib.WORDS); assert not clash, ('palabras que ya existían', clash)
voc['words'] += list(lib.WORDS.values())
for t, v in lib.TAGS.items():
    assert t not in cur['tags'], ('etiqueta que ya existía', t)
    cur['tags'][t] = v
mods = {m['id']: m for m in cur['modules']}
bad = []
for mid, les in lib.LESSONS.items():
    assert mid in mods, mid
    mods[mid]['lessons'] = [les['id']]
    for k in ['guided', 'autonomous']:
        for e in les[k]:
            if e.get('tag') and e['tag'] not in cur['tags']: bad.append((mid, e['id'], e['tag']))
    for e in les['consolidation']['items']:
        if e.get('tag') and e['tag'] not in cur['tags']: bad.append((mid, e['id'], e['tag']))
    with open(os.path.join(ROOT, 'data', 'lessons', les['id'] + '.json'), 'w') as f: json.dump(les, f, ensure_ascii=False, indent=1)
assert not bad, ('etiquetas sin definir', bad)
json.dump(voc, open(os.path.join(ROOT, 'data', 'vocab.json'), 'w'), ensure_ascii=False, indent=1)
json.dump(cur, open(os.path.join(ROOT, 'data', 'curriculum.json'), 'w'), ensure_ascii=False, indent=1)
print(f'{len(lib.LESSONS)} lecciones nuevas, {len(lib.WORDS)} palabras nuevas, {len(lib.TAGS)} etiquetas nuevas')
