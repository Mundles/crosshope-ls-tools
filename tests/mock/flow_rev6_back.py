# 2.6.1 review 2 (fresh eyes, 10 Dec 2026): she types, LightningStep doesn't take it, she leaves, then presses Back.
NO_PIN = True  # 2.10.0: no pinned clock here (it breaks Back); this flow doesn't depend on the day
S = None; SCRIPTS = None; R = {}
N = 8601
URL = 'https://chtc.lightningstep.com/prognote/%d/edit' % N
def inject(pg):
    for sc in SCRIPTS: pg.add_script_tag(content=sc)
def copies(pg):
    return pg.evaluate("JSON.stringify(Object.keys(localStorage).filter(k=>k.startsWith('lskw|')).map(k=>{const c=JSON.parse(localStorage.getItem(k)); return [c.f, c.h||{}];}))")
def steps(pg):
    S['prog'][N] = {'cid': 1, 'data': 'server text.', 'assessment': '', 'plan': '', 'svc': '', 'signed': False}
    S['au_mode'] = '500'
    pg.goto(URL); pg.wait_for_timeout(300); inject(pg); pg.wait_for_timeout(2500)
    pg.evaluate("window.__marker = 1")
    pg.click('#data'); pg.keyboard.press('End'); pg.keyboard.type(' TEST her sentence.'); pg.wait_for_timeout(3000)
    R['copy_before'] = copies(pg)
    pg.goto('https://chtc.lightningstep.com/home'); pg.wait_for_timeout(300); inject(pg); pg.wait_for_timeout(1500)
    S['au_mode'] = ''
    pg.go_back(); pg.wait_for_timeout(300)
    R['bfcache'] = pg.evaluate("window.__marker === 1")
    if not R['bfcache']: inject(pg)
    pg.wait_for_timeout(4000)
    R['box'] = pg.eval_on_selector('#data', 'e=>e.value')
    R['server'] = S['prog'][N]['data']
    R['copy_after'] = copies(pg)
    R['status'] = pg.inner_text('#lskw-status') if pg.query_selector('#lskw-status') else ''
    print('RESULTS:', R)
def verify(S, errs):
    bad = []
    if 'TEST her sentence' not in R.get('copy_before', ''): bad.append('setup: no copy')
    if 'TEST her sentence' not in R.get('server', '') and 'TEST her sentence' not in R.get('copy_after', ''):
        bad.append('sentence only in the box (not in LightningStep, copy gone): box=%r server=%r copy=%r status=%r bfcache=%s' % (R.get('box'), R.get('server'), R.get('copy_after'), R.get('status'), R.get('bfcache')))
    return bad
