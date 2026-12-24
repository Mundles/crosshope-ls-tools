# 2.6.1 review 3 (10 Dec 2026): she types, it doesn't save, she leaves; someone else changes the box; she presses Back.
NO_PIN = True  # 2.10.0: no pinned clock here (it breaks Back); this flow doesn't depend on the day
S = None; SCRIPTS = None; R = {}
N = 8701
URL = 'https://chtc.lightningstep.com/prognote/%d/edit' % N
def inject(pg):
    for sc in SCRIPTS: pg.add_script_tag(content=sc)
def steps(pg):
    S['prog'][N] = {'cid': 1, 'data': 'server text.', 'assessment': '', 'plan': '', 'svc': '', 'signed': False}
    S['au_mode'] = '500'
    pg.goto(URL); pg.wait_for_timeout(300); inject(pg); pg.wait_for_timeout(2500)
    pg.click('#data'); pg.keyboard.press('End'); pg.keyboard.type(' TEST her sentence.'); pg.wait_for_timeout(3000)
    pg.goto('https://chtc.lightningstep.com/home'); pg.wait_for_timeout(300); inject(pg); pg.wait_for_timeout(1500)
    S['au_mode'] = ''
    S['prog'][N]['data'] = 'Changed by someone else.'
    S['au_calls'] = []
    pg.go_back(); pg.wait_for_timeout(300)
    inject(pg); pg.wait_for_timeout(4500)
    R['default'] = pg.eval_on_selector('#data', 'e=>e.defaultValue')
    R['box'] = pg.eval_on_selector('#data', 'e=>e.value')
    R['server'] = S['prog'][N]['data']
    R['yellow'] = pg.inner_text('.lskw-box')[:120] if pg.query_selector('.lskw-box') else ''
    R['au_calls'] = S.get('au_calls')
    print('RESULTS:', R)
def verify(S, errs):
    bad = []
    if R.get('server') != 'Changed by someone else.':
        bad.append("someone else's text written over on Back: server=%r yellow=%r defaultValue=%r" % (R.get('server'), R.get('yellow'), R.get('default')))
    if R.get('box') != 'Changed by someone else.': bad.append("box should show LightningStep's newer text, not her refilled text: %r" % R.get('box'))
    if 'changed since' not in R.get('yellow', ''): bad.append('no yellow box: %r' % R.get('yellow'))
    if R.get('au_calls'): bad.append('a box save went out on Back: %r' % R.get('au_calls'))
    return bad
