# Lección y combate solo con el teclado, en móvil y ordenador: sin ratón, sin desplazarse para encontrar opciones.
import os, sys, time, subprocess
from playwright.sync_api import sync_playwright
HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.dirname(HERE)
CHROME=os.environ.get('CHROME_PATH')
srv=subprocess.Popen([sys.executable,'-m','http.server','8767','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
U='http://localhost:8767/index.html'
fails=[]; errors=[]
def ok(c,m):
    print(('OK   ' if c else 'FAIL ')+m)
    if not c: fails.append(m)
CUR="""() => { const B = Object.values(__app.ui.bt).find(b => document.getElementById('bt_x' + b.key.replace(/[^a-z0-9]/gi, '_'))); if (!B) return null; return { key: B.key, phase: B.phase, ex: B.phase === 'ask' ? B.spec.byId[B.seq[B.b.turn]] : null, result: B.b.result }; }"""
INVIEW="""() => { const s = document.querySelector('.bscreen'); if (!s) return null; const a = s.querySelector('.bact').getBoundingClientRect(); const p = s.querySelector('.bact [data-primary]'); const r = p && p.getBoundingClientRect(); return a.bottom <= innerHeight + 1 && a.top >= 0 && (!r || (r.bottom <= innerHeight + 1 && r.right <= innerWidth + 1)); }"""
def key_answer(pg, ex):
    t = ex['type']
    if t in ('mc', 'error'):
        order = pg.evaluate("[...document.querySelectorAll('.bpanel .opts button, .bpanel .tok button')].map(b => +b.dataset.v)")
        pg.keyboard.press(str(order.index(ex['answer']) + 1 if order.index(ex['answer']) < 9 else 0))
    elif t in ('fill', 'translate'):
        pg.keyboard.type(ex['answer'][0]); pg.keyboard.press('Enter')
    else:
        pool = pg.evaluate("[...document.querySelectorAll('.bpanel .chips button')].map(b => +b.dataset.v)"); used = set()
        for w in ex['answer'][0].split(' '):
            for pos, i in enumerate(pool):
                if ex['words'][i] == w and pos not in used: used.add(pos); pg.keyboard.press(str(pos + 1)); time.sleep(.05); break
        pg.keyboard.press('Enter')
def play(pg, label):
    inview = True; turns = 0
    while turns < 30:
        c = pg.evaluate(CUR)
        if not c or c['phase'] == 'end': break
        inview = inview and pg.evaluate(INVIEW)
        if c['phase'] == 'intro': pg.keyboard.press('Enter')
        elif c['phase'] == 'ask': key_answer(pg, c['ex']); turns += 1
        elif c['phase'] == 'bar': pg.keyboard.press('Space')
        else: pg.keyboard.press('Enter')
        time.sleep(.12)
    ok(inview, f'{label}: la barra de acciones y el botón principal siempre dentro de la pantalla')
    return pg.evaluate(CUR)
with sync_playwright() as p:
    b = p.chromium.launch(**({'executable_path': CHROME} if CHROME else {}))
    for W, H, tag in ((390, 844, 'móvil'), (1280, 800, 'ordenador')):
        pg = b.new_page(viewport={'width': W, 'height': H}, device_scale_factor=2)
        pg.on('pageerror', lambda e: errors.append(str(e))); pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        pg.goto(U); pg.wait_for_selector('text=Tu academia de italiano')
        pg.get_by_role('button', name='Empezar desde cero, sin prueba').click(); pg.wait_for_selector('#wroot canvas')
        pg.goto(U + '#leccion-a0-pron'); pg.wait_for_selector('.teacher'); time.sleep(.4)
        foot = pg.evaluate("(() => { const r = document.querySelector('#lfoot .lnav').getBoundingClientRect(); return r.bottom <= innerHeight + 1; })()")
        ok(foot, f'{tag}: el pie de la lección se ve sin desplazarse')
        pg.keyboard.press('Escape'); time.sleep(.2)
        ok(pg.locator('#layer .kmenu').count() == 1, f'{tag}: Esc abre el menú de la lección')
        pg.keyboard.press('Escape'); time.sleep(.1)
        for _ in range(14):
            if pg.locator('.bscreen').count(): break
            pg.keyboard.press('ArrowRight'); time.sleep(.12)
        ok(pg.locator('.bscreen').count() == 1, f'{tag}: con la flecha derecha se recorre la lección hasta el combate')
        cov = pg.evaluate("(() => { const r = document.querySelector('.bscreen .bframe').getBoundingClientRect(); return (r.width * r.height) / (innerWidth * innerHeight); })()")
        ok(cov > 0.85, f'{tag}: el combate ocupa casi toda la pantalla ({round(cov * 100)} %)')
        ok(pg.locator('.bscreen .bpanel .ex, .bscreen .bpanel .rules').count() >= 1, f'{tag}: el ejercicio está dentro del combate')
        r = play(pg, f'{tag}, enemigo común')
        ok(r and r['result'] == 'win', f'{tag}: victoria solo con el teclado ({r})')
        ok('Siguiente enemigo' in pg.inner_text('.bscreen .bact'), f'{tag}: el paso al siguiente enemigo está dentro del combate')
        pg.keyboard.press('e'); time.sleep(.2)
        ok(pg.evaluate("__app.S.profile.rpg.eq.arma") == 'a0-bastone', f'{tag}: la tecla E equipa el botín')
        pg.keyboard.press('Enter'); time.sleep(.5)
        ok(pg.evaluate("Object.keys(__app.ui.bt).includes('a:a0-pron')") and pg.locator('.bscreen').count() == 1, f'{tag}: Enter lleva al siguiente enemigo (élite)')
        pg.keyboard.press('Escape'); time.sleep(.2)
        n = pg.evaluate("[...document.querySelectorAll('#layer .kmenu .mi')].findIndex(x => x.innerText.includes('Barra de tiempo')) + 1")
        pg.keyboard.press(str(n)); time.sleep(.3)
        ok(pg.evaluate("__app.S.profile.rpg.nobar") is True and pg.locator('#layer .kmenu').count() == 1, f'{tag}: el menú del combate cambia ajustes con su número y sigue abierto')
        pg.keyboard.press('1'); time.sleep(.2)
        ok(pg.locator('#layer .modal').count() == 0 and pg.locator('.bscreen').count() == 1, f'{tag}: «Seguir luchando» cierra el menú')
        r = play(pg, f'{tag}, élite sin barra')
        ok(r and r['result'] == 'win', f'{tag}: victoria contra el élite sin barra de tiempo ({r})')
        pg.close()
    b.close()
srv.kill()
ok(not errors, 'sin errores de JavaScript: ' + str(errors[:3]))
print('RESULT:', 'ALL KEYBOARD TESTS PASSED' if not fails else f'{len(fails)} FALLOS')
