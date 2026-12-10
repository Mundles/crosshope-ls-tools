# 2.6.1 review (fresh eyes, 10 Dec 2026): another login signs in on the same tab within 5 minutes; KW still uses the cached user id.
S = None; SCRIPTS = None; R = {}
N = 8301
URL = 'https://chtc.lightningstep.com/prognote/%d/edit' % N
def inject(pg):
    for sc in SCRIPTS: pg.add_script_tag(content=sc)
def steps(pg):
    S['prog'][N] = {'cid': 1, 'data': '', 'assessment': '', 'plan': '', 'svc': '', 'signed': False}
    S['au_mode'] = '500'
    pg.goto(URL); pg.wait_for_timeout(300); inject(pg); pg.wait_for_timeout(2500)
    pg.click('#data'); pg.keyboard.type('TEST typed by login 218.')
    pg.wait_for_timeout(3000)
    S['uid'] = '300'   # signs out; a different user signs in on this tab
    pg.goto('https://chtc.lightningstep.com/login'); pg.wait_for_timeout(300); inject(pg); pg.wait_for_timeout(500)
    S['au_mode'] = ''
    pg.goto('https://chtc.lightningstep.com/home'); pg.wait_for_timeout(300); inject(pg); pg.wait_for_timeout(3000)
    R['bar'] = pg.inner_text('#lskw-bar') if pg.query_selector('#lskw-bar') else ''
    if R['bar']:
        pg.click('#lskw-bar a'); pg.wait_for_timeout(300); inject(pg); pg.wait_for_timeout(5000)
    R['server'] = S['prog'][N]['data']
    print('RESULTS:', R)
def verify(S, errs):
    bad = []
    if R.get('bar'): bad.append('login 300 sees login 218 copy in the bar: %r' % R.get('bar')[:160])
    if R.get('server'): bad.append('218 text saved during 300 session: %r' % R.get('server'))
    return bad
