# Herramientas para escribir lecciones con poco código. Cada módulo de contenido (a1.py, a2.py, b1.py)
# llama a lesson(...) y build.py genera data/lessons/*.json, data/vocab.json y data/curriculum.json.
import json, random, re
LESSONS, WORDS, TAGS = {}, {}, {}
VOICES = {'buttery', 'airy', 'glassy', 'rounded'}
CATS = {'saludos', 'familia', 'casa', 'alimentacion', 'ciudad', 'compras', 'tiempo', 'estudios', 'trabajo', 'viajes', 'salud', 'cultura', 'economia', 'politica', 'basicas'}
_strip = lambda s: re.sub(r"[.,;:!?¿¡«»]", '', s)

def _opt(d, **kw):
    for k, v in kw.items():
        if v is not None: d[k] = v
    return d
def fill(prompt, answer, explain, tag, hint=None):
    assert '___' in prompt, prompt
    return _opt(dict(type='fill', prompt=prompt, answer=answer if isinstance(answer, list) else [answer], explain=explain, tag=tag), hint=hint)
def mc(prompt, options, explain, tag, hint=None):
    idx = [i for i, o in enumerate(options) if o.startswith('*')]
    assert len(idx) == 1, (prompt, options)
    opts = [o[1:] if o.startswith('*') else o for o in options]
    assert len(set(opts)) == len(opts), ('opciones repetidas', prompt)
    return _opt(dict(type='mc', prompt=prompt, options=opts, answer=idx[0], explain=explain, tag=tag), hint=hint)
def tr(prompt, answer, explain, tag, hint=None):
    return _opt(dict(type='translate', prompt=prompt, answer=answer if isinstance(answer, list) else [answer], explain=explain, tag=tag), hint=hint)
def err(sentence, wrong, fix, explain, tag, hint=None, nth=0):
    toks = sentence.split(' '); hits = [i for i, t in enumerate(toks) if _strip(t) == wrong]
    assert len(hits) > nth, ('palabra no encontrada', sentence, wrong)
    return _opt(dict(type='error', prompt='Toca la palabra incorrecta.', sentence=sentence, answer=hits[nth], wrong=wrong, fix=fix, explain=explain, tag=tag), hint=hint)
def order(prompt, sentence, explain, tag, hint=None, alts=()):
    toks = sentence.split(' '); words = toks[:]
    r = random.Random(sentence)
    for _ in range(20):
        r.shuffle(words)
        if words != toks: break
    return _opt(dict(type='order', prompt=prompt, words=words, answer=[sentence, *alts], explain=explain, tag=tag), hint=hint)

P = lambda text: dict(t='p', text=text)
RULE = lambda title, text: dict(t='rule', title=title, text=text)
WARN = lambda title, text: dict(t='warn', title=title, text=text)
TABLE = lambda caption, head, rows: dict(t='table', caption=caption, head=head, rows=rows)
COMPARE = lambda title, items: dict(t='compare', title=title, items=items)
LIST = lambda title, items: dict(t='list', title=title, items=items)
def E(it, es, how, when): return dict(it=it, es=es, how=how, when=when)

def W(id, it, es, gram, ex, exEs, cat, art=None, pl=None, pron=None, note=None, forms=None, syn=None, ant=None, level=None):
    assert cat in CATS, (id, cat)
    w = _opt(dict(id=id, it=it), art=art, pl=pl)
    w.update(es=es, gram=gram)
    _opt(w, pron=pron, forms=forms, syn=syn, ant=ant)
    w.update(ex=ex, exEs=exEs, cat=cat, level=level)
    _opt(w, note=note)
    return w
def L(who, voice, text):
    assert voice in VOICES, voice
    return dict(who=who, voice=voice, text=text)

def lesson(mid, level, title, it, intro, objectives, theory, examples, vocab, guided, autonomous, consolidation, listening, production, summary, tags, reading=None, exam=False):
    lid = 'l-' + mid
    assert mid not in LESSONS, mid
    for t, lab in tags.items():
        assert t not in TAGS or TAGS[t]['module'] == mid, ('etiqueta repetida', t)
        TAGS[t] = dict(label=lab, module=mid)
    def reg(ws):
        out = []
        for w in ws:
            w = dict(w); w['level'] = w.get('level') or level
            assert w['id'] not in WORDS, ('palabra repetida', w['id'], mid)
            WORDS[w['id']] = w; out.append(w['id'])
        return out
    ids = lambda pre, xs: [dict(id=f'{pre}{i + 1}', **x) for i, x in enumerate(xs)]
    what, why, prior, minutes = intro
    les = dict(id=lid, module=mid, level=level, competences=['grammar'] if not exam else ['reading', 'grammar', 'listening', 'writing'], title=title, it=it,
               intro=dict(what=what, why=why, prior=prior, minutes=minutes), objectives=objectives, theory=theory, examples=examples,
               vocab=reg(vocab), guided=ids('g', guided), autonomous=ids('a', autonomous),
               consolidation=dict(threshold=0.8, items=ids('c', consolidation)))
    lt, lc, lines, qs, lv = listening
    les['listening'] = dict(title=lt, context=lc, lines=lines, questions=ids('q', [dict(q, tag='otro') for q in qs]), vocab=reg(lv))
    les['production'] = dict(prompt=production[0], min=production[1])
    les['summary'] = summary
    if reading: les['reading'] = reading
    if exam: les['exam'] = True
    LESSONS[mid] = les
    return les
