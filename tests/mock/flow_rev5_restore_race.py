# 2.6.1 review (fresh eyes, 10 Dec 2026): she comes back to a note that has an unsent copy and starts typing in that box before restore() runs.
S = None; SCRIPTS = None; R = {}
N = 8201
URL = 'https://chtc.lightningstep.com/prognote/%d/edit' % N
def inject(pg):
    for sc in SCRIPTS: pg.add_script_tag(content=sc)
def copies(pg):
    # 2.6.1: an earlier visit's text she hasn't chosen about yet sits in the copy's held slot (h)
    return pg.evaluate("JSON.stringify(Object.keys(localStorage).filter(k=>k.startsWith('lskw|')).map(k=>{const c=JSON.parse(localStorage.getItem(k)); return [k, c.f, c.h||{}];}))")
def steps(pg):
    S['prog'][N] = {'cid': 1, 'data': '', 'assessment': '', 'plan': '', 'svc': '', 'signed': False}
    S['au_mode'] = '500'   # LightningStep failing: her paragraph never gets in
    pg.goto(URL); pg.wait_for_timeout(300); inject(pg); pg.wait_for_timeout(2500)
    pg.click('#data'); pg.keyboard.type('TEST OLD paragraph that never reached LightningStep.')
    pg.wait_for_timeout(3000)
    pg.goto('https://chtc.lightningstep.com/home'); pg.wait_for_timeout(300); inject(pg); pg.wait_for_timeout(2500)
    R['copy_before'] = copies(pg)
    S['au_mode'] = ''
    # back on the note; she clicks into the box and types one letter within ~1 s of the page settling
    pg.goto(URL); pg.wait_for_timeout(300); inject(pg); pg.wait_for_timeout(200)
    pg.click('#data'); pg.keyboard.type('x')
    pg.wait_for_timeout(6000)
    R['server'] = S['prog'][N]['data']
    R['box'] = pg.eval_on_selector('#data', 'e=>e.value')
    R['yellow'] = (pg.inner_text('.lskw-box') + ' ' + pg.eval_on_selector('.lskw-box textarea', 'e=>e.value')) if pg.query_selector('.lskw-box') else ''
    R['copy_after'] = copies(pg)
    # her choice: Put mine back saves the old paragraph
    if pg.query_selector('.lskw-box [data-kw-put="0"]'):
        pg.click('.lskw-box [data-kw-put="0"]'); pg.wait_for_timeout(4000)
    R['server_after_mine'] = S['prog'][N]['data']
    R['copy_end'] = copies(pg)
    print('RESULTS:', R)
def verify(S, errs):
    bad = []
    if 'OLD paragraph' not in R.get('copy_before', ''): bad.append('setup: no copy %r' % R.get('copy_before'))
    old_somewhere = 'OLD paragraph' in (R.get('server', '') + R.get('box', '') + R.get('yellow', '') + R.get('copy_after', ''))
    if 'OLD paragraph' not in R.get('yellow', ''): bad.append('no yellow box with her old paragraph: %r' % R.get('yellow'))
    if 'OLD paragraph' not in R.get('copy_after', ''): bad.append('old paragraph not held in the copy: %r' % R.get('copy_after'))
    if R.get('server_after_mine') != 'TEST OLD paragraph that never reached LightningStep.': bad.append('Put mine back: %r' % R.get('server_after_mine'))
    if 'OLD paragraph' in R.get('copy_end', ''): bad.append('copy left after Put mine back: %r' % R.get('copy_end'))
    if not old_somewhere: bad.append('OLD paragraph LOST: server=%r box=%r yellow=%r copy=%r' % (R.get('server'), R.get('box'), R.get('yellow'), R.get('copy_after')))
    return bad
