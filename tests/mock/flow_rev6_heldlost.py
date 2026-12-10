# 2.6.1 review 2 (fresh eyes, 10 Dec 2026): a held entry (earlier visit, yellow box not answered) and newer unsent typing in the same box.
S = None; SCRIPTS = None; R = {}
N = 8401
URL = 'https://chtc.lightningstep.com/prognote/%d/edit' % N
def inject(pg):
    for sc in SCRIPTS: pg.add_script_tag(content=sc)
def copies(pg):
    return pg.evaluate("JSON.stringify(Object.keys(localStorage).filter(k=>k.startsWith('lskw|')).map(k=>{const c=JSON.parse(localStorage.getItem(k)); return [c.f, c.h||{}];}))")
def visit(pg, url):
    pg.goto(url); pg.wait_for_timeout(300); inject(pg); pg.wait_for_timeout(2500)
def steps(pg):
    S['prog'][N] = {'cid': 1, 'data': '', 'assessment': '', 'plan': '', 'svc': '', 'signed': False}
    S['au_mode'] = '500'
    visit(pg, URL)                                   # visit 1: T1 never reaches LightningStep
    pg.click('#data'); pg.keyboard.type('TEST T1 first visit.'); pg.wait_for_timeout(3000)
    visit(pg, 'https://chtc.lightningstep.com/home')
    S['prog'][N]['data'] = 'Changed by someone else.'   # the box changed meanwhile
    visit(pg, URL)                                   # visit 2: yellow box with T1 (held); she doesn't answer it yet
    R['yellow2'] = pg.inner_text('.lskw-box') if pg.query_selector('.lskw-box') else ''
    pg.click('#data'); pg.keyboard.press('End'); pg.keyboard.type(' TEST T2 second visit.'); pg.wait_for_timeout(3000)
    R['copy_mid'] = copies(pg)
    visit(pg, 'https://chtc.lightningstep.com/home')
    R['copy_between'] = copies(pg)
    S['au_mode'] = ''
    visit(pg, URL)                                   # visit 3
    pg.wait_for_timeout(3000)
    R['server'] = S['prog'][N]['data']; R['box'] = pg.eval_on_selector('#data', 'e=>e.value')
    R['yellow3'] = ' '.join(pg.eval_on_selector_all('.lskw-box textarea', 'es=>es.map(e=>e.value)'))
    R['copy_after'] = copies(pg)
    print('RESULTS:', R)
def verify(S, errs):
    bad = []
    if 'T2' not in R.get('copy_between', ''): bad.append('setup: T2 not kept %r' % R.get('copy_between'))
    where = R.get('server', '') + R.get('box', '') + R.get('yellow3', '') + R.get('copy_after', '')
    if 'T2' not in where: bad.append('T2 LOST on visit 3: server=%r box=%r yellow=%r copy=%r' % (R.get('server'), R.get('box'), R.get('yellow3'), R.get('copy_after')))
    return bad
