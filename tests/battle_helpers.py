# Ayudas para jugar los combates en las pruebas de extremo a extremo.
import time
CUR = """() => { const B = Object.values(__app.ui.bt).find(b => b.phase !== 'end' && document.getElementById('bt_x' + b.key.replace(/[^a-z0-9]/gi, '_'))); if (!B) return null; return { key: B.key, phase: B.phase, idx: B.b.turn, ex: B.spec.byId[B.seq[B.b.turn]], hits: B.b.hits, php: B.b.php, result: B.b.result }; }"""
def cur_item(pg): return pg.evaluate(CUR)
def answer(pg, correct=True):
    it = cur_item(pg); ex = it['ex']; sel = '.battle .bturn'; t = ex['type']
    if t in ('mc', 'error'):
        n = len(ex['options']) if t == 'mc' else len(ex['sentence'].split(' '))
        pg.click(f"{sel} [data-act=pick][data-v='{ex['answer'] if correct else (ex['answer'] + 1) % n}']")
    elif t in ('fill', 'translate'):
        pg.fill(f"{sel} input[type=text]", ex['answer'][0] if correct else 'zzz'); pg.click(".battle .bact [data-act=submit]")
    elif t == 'order':
        words = ex['words']; target = ex['answer'][0].split(' ') if correct else list(reversed(words)); used = set()
        for w in target:
            for i, ww in enumerate(words):
                if ww == w and i not in used: used.add(i); pg.click(f"{sel} [data-act=chip][data-v='{i}']"); break
        pg.click(".battle .bact [data-act=submit]")
    return it
def fight(pg, wrong_at=(), grade='perfect', shots=None):
    """Juega el combate visible. Devuelve 'dead' si caes o la lista [clave, resultado, botín]."""
    if not pg.locator('.bscreen').count() and pg.locator('.blaunch [data-act=bopen]').count(): pg.locator('.blaunch [data-act=bopen]').first.click()  # fuera de las lecciones, el combate se abre desde su tarjeta
    if pg.locator('.battle [data-act=bstart]').count(): pg.click('.battle [data-act=bstart]')
    grades = []
    while True:
        it = cur_item(pg)
        if not it or it['phase'] == 'end': break
        idx = it['idx']; answer(pg, correct=idx not in wrong_at); time.sleep(0.1)
        ph = cur_item(pg)['phase']
        if ph == 'fb':
            if shots: pg.screenshot(path=f'{shots}-fb{idx}.png')
            pg.click('.battle [data-act=bok]')
            if pg.locator('.battle [data-act=bdead]').count(): return 'dead'
            pg.click('.battle [data-act=bnext]')
        elif ph == 'hit':
            if shots: pg.screenshot(path=f'{shots}-hit{idx}.png')
            grades.append(pg.evaluate("Object.values(__app.ui.bt).find(b => b.phase === 'hit')?.ev?.grade"))
            pg.click('.battle [data-act=bnext]')
        time.sleep(0.05)
    fight.grades = grades
    return pg.evaluate("() => Object.values(__app.ui.bt).map(b => [b.key, b.b.result, b.loot])")
