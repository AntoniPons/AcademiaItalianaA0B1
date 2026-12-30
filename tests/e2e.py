import json, os, re, subprocess, sys, time
HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.dirname(HERE)
CHROME=os.environ.get('CHROME_PATH')  # opcional: ruta a un Chrome instalado
from playwright.sync_api import sync_playwright
sys.path.insert(0, HERE)
from battle_helpers import fight
R=os.path.join(ROOT,'data')+'/'
D=json.load(open(R+'diagnostic.json'))
srv=subprocess.Popen([sys.executable,'-m','http.server','8765','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
time.sleep(1)
kid=lambda k:'x'+re.sub('[^a-z0-9]','_',k,flags=re.I)
errors=[]; SH=os.path.join(HERE,'shots')+'/'; os.makedirs(SH,exist_ok=True)
def answer(page, ctx, ex, correct=True, immediate=True):
    i=kid(f'{ctx}|{ex["id"]}'); box=page.locator('#'+i)
    t=ex['type']
    if t=='mc':
        opt=ex['options'][ex['answer'] if correct else (ex['answer']+1)%len(ex['options'])]
        box.get_by_role('button',name=opt,exact=True).click()
    elif t=='error':
        box.locator('.tok button').nth(ex['answer'] if correct else (ex['answer']+1)%len(ex['sentence'].split(' '))).click()
    elif t=='order':
        for w in ex['answer'][0].split(' '):
            page.locator('#'+kid(f'{ctx}|{ex["id"]}')).locator('.chips button:not([disabled])',has_text=re.compile('^'+re.escape(w)+'$')).first.click()
        if immediate: page.locator('#'+kid(f'{ctx}|{ex["id"]}')).get_by_role('button',name='Comprobar').click()
    else:
        page.fill('#'+i+'_in', ex['answer'][0] if correct else 'xxx')
        if immediate: box.get_by_role('button',name='Comprobar').click()
with sync_playwright() as p:
    b=p.chromium.launch(**({'executable_path':CHROME} if CHROME else {}))
    ctx=b.new_context(viewport={'width':390,'height':844},device_scale_factor=2)
    ctx.add_init_script(path=os.path.join(HERE,'mock.js'))
    page=ctx.new_page()
    page.on('pageerror',lambda e:errors.append('pageerror: '+str(e)))
    page.on('console',lambda m: errors.append('console: '+m.text) if m.type=='error' else None)
    page.goto('http://localhost:8765/index.html'); page.wait_for_selector('text=Tu academia de italiano')
    page.screenshot(path=SH+'01-welcome.png')
    page.get_by_role('button',name='Hacer la prueba de nivel').click()
    page.get_by_role('button',name='Empezar la prueba').click()
    wrong={'d8','d9','d10'}
    for blk in D['blocks']:
        for it in blk['items']:
            if blk['id']=='A1': answer(page,'d:x',it,correct=it['id'] not in wrong,immediate=False)
            elif blk['id']=='A2' and it['id'] in ('d21','d27','d30'): answer(page,'d:x',it,immediate=False)
            elif blk['id']=='R': answer(page,'d:x',it,immediate=False)
            else: page.locator('#'+kid('d:x|'+it['id'])).get_by_role('button',name='No lo sé').click()
    print('count:',page.inner_text('#dcount'))
    page.fill('#dprod','Secondo me è meglio una grande città. Io sono bene in città.')
    page.screenshot(path=SH+'02-diag.png')
    page.get_by_role('button',name='Terminar y ver el resultado').click()
    page.wait_for_selector('text=Tu resultado'); time.sleep(.5)
    print('result:',page.inner_text('.card >> nth=0')[:160].replace('\n',' '))
    page.screenshot(path=SH+'03-result.png')
    page.goto('http://localhost:8765/index.html#inicio'); page.wait_for_selector('.hero'); time.sleep(.3)
    print('hero:',page.inner_text('.next')[:120].replace('\n',' | '))
    page.screenshot(path=SH+'04-home.png',full_page=True)
    # lección
    L=json.load(open(R+'lessons/l-a1-artdet.json'))
    page.goto('http://localhost:8765/index.html#leccion-a1-artdet'); page.wait_for_selector('.lhead')
    page.get_by_role('button',name='Empezar').click()
    page.screenshot(path=SH+'05-theory.png',full_page=False)
    while page.locator('#lfoot [data-act=tpage]',has_text='Siguiente').count(): page.locator('#lfoot [data-act=tpage]',has_text='Siguiente').click()
    for _ in range(2): page.locator('.lnav').get_by_role('button',name='Continuar').click()
    page.locator('.lnav').get_by_role('button',name='¡Al combate!').click()
    print('guided:', fight(page, wrong_at=(1,), shots=SH+'06-guided')[-1])
    page.click('.bend [data-act=step][data-s="5"]'); print('autonomous:', fight(page)[-1])
    page.click('.bend [data-act=step][data-s="6"]'); print('boss:', fight(page)[-1])
    page.wait_for_selector('text=Lección superada'); page.screenshot(path=SH+'07-consol.png',full_page=False)
    # persistencia tras recarga
    page.reload(); page.goto('http://localhost:8765/index.html#ruta'); page.wait_for_selector('.lvl'); time.sleep(.3)
    txt=page.inner_text('main')
    print('ruta artdet completado:', 'Artículos determinados y género' in txt and 'Completado' in txt)
    db=json.loads(page.evaluate("localStorage.getItem('mockdb')"))
    print('db keys:',sorted(set(k.split('/')[4] if len(k.split('/'))>4 else 'profile' for k in db)), len(db))
    print('progress artdet:', json.dumps(db.get('data/users/u123/profile/progress/a1-artdet'))[:200])
    # tarjetas
    page.goto('http://localhost:8765/index.html#tarjetas'); page.get_by_role('button',name='Empezar el repaso').click()
    for g in ['Bien','Fácil','Otra vez']:
        page.get_by_role('button',name='Mostrar la respuesta').click(); page.locator('.grades button',has_text=g).click()
    page.get_by_role('button',name='Mostrar la respuesta').click(); page.screenshot(path=SH+'08-card.png')
    # escucha
    page.goto('http://localhost:8765/index.html#escucha-a1-artdet'); page.get_by_role('button',name='Escuchar').first.click(); time.sleep(.3)
    print('listening:', fight(page)[-1])
    page.wait_for_selector('text=Transcripción'); print('spoken lines:', page.evaluate('window.__spoken.length'))
    # escritura
    page.goto('http://localhost:8765/index.html#escritura-a1-artdet'); page.fill('#wtext','Nella mia camera c\'è un letto. Il zaino è sotto il letto. Io sono bene. Ci sono due finestre.')
    page.get_by_role('button',name='Corregir con el profesor IA').click(); page.wait_for_selector('text=Versión corregida'); page.screenshot(path=SH+'09-writing.png',full_page=True)
    # conversación
    page.goto('http://localhost:8765/index.html#conversacion-s-stanza'); page.get_by_role('button',name='Empezar la conversación').click(); page.wait_for_selector('.msg.ai')
    for m in ['Ciao, mi chiamo Antonio.','Sono di Madrid.','La mia camera è piccola, c\'è un letto.']:
        page.fill('#chatin',m); page.get_by_role('button',name='Enviar').click(); time.sleep(.2)
    page.get_by_role('button',name='Terminar y recibir la corrección').click(); page.wait_for_selector('text=Valoración'); page.screenshot(path=SH+'10-chat.png',full_page=True)
    # sesión y plan
    page.goto('http://localhost:8765/index.html#plan'); page.wait_for_selector('.cal'); page.screenshot(path=SH+'11-plan.png',full_page=True)
    page.goto('http://localhost:8765/index.html#sesion-s1'); page.get_by_role('button',name='Empezar la sesión').click(); page.screenshot(path=SH+'12-session.png')
    page.goto('http://localhost:8765/index.html#errores'); page.wait_for_selector('h1'); page.screenshot(path=SH+'13-errors.png',full_page=True)
    page.goto('http://localhost:8765/index.html#progreso'); page.wait_for_selector('h1'); page.screenshot(path=SH+'14-progress.png',full_page=True)
    page.goto('http://localhost:8765/index.html#diccionario'); page.fill('#dq','zaino'); print('dict visible rows:', page.locator('#dtable tbody tr:visible').count())
    # escritorio
    page.set_viewport_size({'width':1280,'height':900}); page.goto('http://localhost:8765/index.html#inicio'); page.wait_for_selector('.hero'); time.sleep(.3); page.screenshot(path=SH+'15-desktop.png',full_page=True)
    # modo oscuro
    page.emulate_media(color_scheme='dark'); page.set_viewport_size({'width':390,'height':844}); page.reload(); page.wait_for_selector('.hero'); time.sleep(.3); page.screenshot(path=SH+'16-dark.png')
    # sin capacidades (memoria)
    c2=b.new_context(viewport={'width':390,'height':844}); p2=c2.new_page(); p2.on('pageerror',lambda e:errors.append('mem pageerror: '+str(e)))
    p2.goto('http://localhost:8765/index.html'); p2.wait_for_selector('text=Tu academia'); print('web mode, sin aviso de memoria:', p2.locator('.notice').count()==0)
    # anchura horizontal
    page.goto('http://localhost:8765/index.html#ruta'); w=page.evaluate('document.documentElement.scrollWidth'); print('scrollWidth @390:', w)
    for lv in ['a0','a1','a2','b1']:
        page.goto('http://localhost:8765/index.html#mundo-'+lv); page.wait_for_selector('#wroot canvas'); time.sleep(.6)
        st=page.evaluate('window.__world.state()'); print('mundo',lv,'nivel',st['level'],'scrollWidth',page.evaluate('document.documentElement.scrollWidth')); page.screenshot(path=SH+f'17-mundo-{lv}.png')
    b.close()
srv.terminate()
print('ERRORS:', errors if errors else 'none')
