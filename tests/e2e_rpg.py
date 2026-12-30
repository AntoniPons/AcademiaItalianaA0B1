# Prueba del modo RPG: recargar a mitad, caer (lección a 0), palestra sin muerte y código v2 con el equipo.
import os, subprocess, sys, time
HERE=os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from battle_helpers import *
from playwright.sync_api import sync_playwright
ROOT=os.path.dirname(HERE); SH=os.path.join(HERE,'shots')+'/'; os.makedirs(SH,exist_ok=True); CHROME=os.environ.get('CHROME_PATH')
srv=subprocess.Popen([sys.executable,'-m','http.server','8773','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
fails=[]; errs=[]; U='http://localhost:8773/index.html'
def ok(c,m):
    print(('OK   ' if c else 'FAIL ')+m)
    if not c: fails.append(m)
with sync_playwright() as p:
    b=p.chromium.launch(**({'executable_path':CHROME} if CHROME else {}))
    ctx=b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,has_touch=True); pg=ctx.new_page()
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m: errs.append(m.text) if m.type=='error' and '404' not in m.text else None)
    pg.goto(U); pg.wait_for_selector('text=Tu academia de italiano')
    pg.get_by_role('button',name='Empezar desde cero, sin prueba').click(); pg.wait_for_selector('#wroot canvas')
    # ir directo al paso 4 de la lección
    pg.goto(U+'#leccion-a0-pron'); pg.wait_for_selector('.lhead')
    for _ in range(3): pg.click('#lfoot [data-act=step]'); time.sleep(.1)
    while pg.locator('#lfoot .btn.pri').count() and 'combate' not in pg.inner_text('#lfoot .btn.pri'): pg.click('#lfoot .btn.pri'); time.sleep(.1)
    pg.click('#lfoot .btn.pri'); time.sleep(.2)
    pg.click('.battle [data-act=bstart]')
    # 1) recargar a mitad: no cura ni repite el turno
    answer(pg, correct=False); time.sleep(.2)
    it = cur_item(pg); hp_before = it['php']; ok(it['phase']=='fb' and hp_before < 30, f'tras un fallo se pierde vida antes de leer la explicación ({hp_before})')
    pg.reload(); pg.wait_for_selector('.battle'); time.sleep(.4)
    it = cur_item(pg); ok(it['php']==hp_before and it['idx']==1 and it['phase']=='ask', f'recargar no cura ni repite el turno: {it["php"]} idx {it["idx"]} {it["phase"]}')
    # 2) morir: lección a 0
    r = fight(pg, wrong_at=range(0, 20)); ok(r=='dead', 'con muchos fallos caes')
    st = pg.evaluate("JSON.stringify(__app.S.progress['a0-pron'].lessons['l-a0-pron'])"); ok('"phase":0' in st and '"deaths":1' in st, 'la lección vuelve a 0 y cuenta la caída: '+st[:120])
    errsn = pg.evaluate("Object.values(__app.S.errors).reduce((a,e)=>a+e.n,0)"); ok(errsn >= 5, f'los errores quedan registrados ({errsn})')
    pg.screenshot(path=''+SH+'20-dead.png')
    pg.click('.battle [data-act=bdead]'); pg.wait_for_selector('#wroot canvas')
    ok(pg.evaluate('location.hash')=='#mundo-a0', 'vuelves al mundo')
    pg.goto(U+'#leccion-a0-pron'); pg.wait_for_selector('.lhead'); time.sleep(.2)
    ok('Paso 1 de 7' in pg.inner_text('.stepname') and 'Coraggio' in pg.inner_text('.teacher'), 'al volver, el profesor empieza de nuevo con ánimo')
    pg.screenshot(path=''+SH+'21-again.png')
    # 3) palestra: puntos débiles sin muerte
    pg.evaluate("(()=>{const t=Object.keys(__app.C.byTag)[0]; __app.S.errors[t]={n:3,recent:[],streak:0,last:new Date().toISOString().slice(0,10)};})()")
    pg.goto(U+'#errores'); pg.wait_for_selector('h1'); time.sleep(.3)
    nb = pg.locator('.blaunch').count(); ok(nb >= 1, f'puntos débiles: {nb} combates (tarjetas que abren el combate)')
    r = fight(pg, wrong_at=range(0, 10)); it = pg.evaluate("Object.values(__app.ui.bt).filter(b=>b.spec.kind==='e').map(b=>[b.b.result,b.b.php])")
    ok(all(x[0] in ('faint','win') for x in it) and pg.evaluate("__app.S.progress['a0-pron'].lessons['l-a0-pron'].deaths")==1, f'en la palestra no se muere ni se reinicia nada: {it}')
    # 4) equipo y código v2
    pg.evaluate("__app.S.profile.rpg.wins.A0 = 4; __app.S.profile.rpg.eq = {arma:'a0-spada', casco:'a0-cappello', armadura:null}")
    pg.goto(U+'#progreso'); pg.wait_for_selector('.codecard .code'); code = pg.inner_text('.codecard .code'); ok(code.startswith('4'), 'código v2: '+code)
    pg.goto(U+'#inicio'); time.sleep(.6); pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_selector('text=Tu academia de italiano')
    pg.fill('form[data-act=restore] input', code); pg.click('form[data-act=restore] button'); time.sleep(.3); pg.get_by_role('button',name='Recuperar mi progreso').click(); pg.wait_for_selector('#wroot canvas')
    rp = pg.evaluate('__app.S.profile.rpg'); ok(rp['wins'].get('A0')==4 and rp['eq']['arma']=='a0-spada' and rp['eq']['casco']=='a0-cappello', f'el código recupera victorias y equipo: {rp}')
    pg.goto(U+'#equipo'); pg.wait_for_selector('.eqtop'); time.sleep(.3); pg.screenshot(path=''+SH+'22-gear.png')
    ok('ATQ 13' in pg.inner_text('.eqtop'), 'stats con la espada: '+pg.inner_text('.eqtop')[:80])
    # 5) un código v1 antiguo sigue funcionando
    pg.goto(U+'#inicio'); time.sleep(.6); pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_selector('text=Tu academia de italiano')
    pg.fill('form[data-act=restore] input', '22TR-0000-0FBW'); pg.click('form[data-act=restore] button'); time.sleep(.3)
    ok(pg.get_by_role('button',name='Recuperar mi progreso').count()==1, 'un código de la versión anterior se acepta')
    b.close()
srv.terminate(); print('errors', errs or 'none')
print('RESULT:', 'ALL RPG E2E TESTS PASSED' if not fails and not errs else f'{len(fails)} FALLOS')
sys.exit(1 if fails or errs else 0)
