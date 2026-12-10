# 2.6.1 review 3 (10 Dec 2026): a page script fills a box; she presses Back or reloads without typing. Nothing is sent.
S = None; SCRIPTS = None; R = {}
N = 8702
URL = 'https://chtc.lightningstep.com/prognote/%d/edit' % N
def inject(pg):
    for sc in SCRIPTS: pg.add_script_tag(content=sc)
def steps(pg):
    S['prog'][N] = {'cid': 1, 'data': 'server text.', 'assessment': '', 'plan': '', 'svc': '', 'signed': False}
    pg.goto(URL); pg.wait_for_timeout(300); inject(pg); pg.wait_for_timeout(2500)
    pg.goto('https://chtc.lightningstep.com/home'); pg.wait_for_timeout(300); inject(pg); pg.wait_for_timeout(1500)
    S['au_calls'] = []
    pg.go_back(); pg.wait_for_timeout(200)
    pg.evaluate("document.getElementById('assessment').value = 'Filled by a page script.'")
    inject(pg); pg.wait_for_timeout(4000)
    R['back_calls'] = list(S.get('au_calls') or [])
    R['back_status'] = pg.inner_text('#lskw-status') if pg.query_selector('#lskw-status') else ''
    R['back_yellow'] = bool(pg.query_selector('.lskw-box'))
    S['au_calls'] = []
    pg.reload(); pg.wait_for_timeout(200)
    pg.evaluate("document.getElementById('assessment').value = 'Filled by a page script.'")
    inject(pg); pg.wait_for_timeout(4000)
    R['reload_calls'] = list(S.get('au_calls') or [])
    R['copies'] = pg.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('lskw|')).length")
    R['server'] = S['prog'][N]['assessment']
    print('RESULTS:', R)
def verify(S, errs):
    bad = []
    if R.get('back_calls') or R.get('reload_calls'): bad.append('a script-filled box was sent: back=%r reload=%r' % (R.get('back_calls'), R.get('reload_calls')))
    if R.get('server'): bad.append('LightningStep got the script text: %r' % R.get('server'))
    if R.get('back_yellow'): bad.append('yellow box on a script-filled box')
    if R.get('copies'): bad.append('a copy was kept for a script-filled box')
    if 'Typing' in R.get('back_status', '') or "didn't" in R.get('back_status', ''): bad.append('status says unsent: %r' % R.get('back_status'))
    return bad
