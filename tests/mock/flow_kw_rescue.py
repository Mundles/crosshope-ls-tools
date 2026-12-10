# 2.6.0: the C.A.'s step 2 writing that hadn't reached LightningStep when the tab closed. A new tab shows
# "Pick up where you left off"; its button opens that day's group at step 2 and the writing saves.
S = None
SCRIPTS = None
R = {}

def inject(pg):
    for sc in SCRIPTS: pg.add_script_tag(content=sc)

def notes(S): return {n['cid']: n for n in S['notes'].values()}

def steps(pg):
    pg.click('#lsca-btn'); pg.wait_for_timeout(800)
    pg.click('#lsca [data-prog="IOP"]'); pg.wait_for_timeout(1500)
    pg.click('#lsca-all'); pg.wait_for_timeout(300)
    pg.click('#lsca-saveatt'); pg.wait_for_timeout(5000)
    S['gn_fail'] = True
    pg.fill('#lsca-group', 'TEST group text. The group practiced one skill.'); pg.press('#lsca-group', 'Tab')
    pg.fill('#lsca [data-line="2"]', 'TEST line for Tess.'); pg.press('#lsca [data-line="2"]', 'Tab')
    pg.wait_for_timeout(8000)
    R['rescue_keys'] = pg.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('lsca-rescue|'))")
    R['tess_before'] = notes(S)[2]['data']
    ctx = pg.context
    # 2.6.1 review: while the first tab is still open with the day, a second tab doesn't offer or take its writing
    p2 = ctx.new_page(); p2.on('dialog', lambda d: d.accept())
    p2.goto('https://chtc.lightningstep.com/home'); p2.wait_for_timeout(300); inject(p2); p2.wait_for_timeout(3500)
    R['bar_while_open'] = p2.inner_text('#lskw-bar') if p2.query_selector('#lskw-bar') else ''
    pg.close()  # the tab is closed
    S['gn_fail'] = False
    p2.wait_for_timeout(16000)  # (2.6.1 review 2) a tab counts as gone once it has been quiet for 15 seconds
    p2.reload(); p2.wait_for_timeout(300); inject(p2); p2.wait_for_timeout(3500)
    R['bar'] = p2.inner_text('#lskw-bar') if p2.query_selector('#lskw-bar') else ''
    p2.click('#lskw-bar [data-kwca]'); p2.wait_for_timeout(14000)
    R['tess_after'] = notes(S)[2]['data']
    R['status'] = p2.inner_text('#lsca-status') if p2.query_selector('#lsca-status') else ''
    R['rescue_left'] = p2.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('lsca-rescue|'))")
    p2.reload(); p2.wait_for_timeout(300); inject(p2); p2.wait_for_timeout(3500)
    R['bar_after'] = p2.inner_text('#lskw-bar') if p2.query_selector('#lskw-bar') else ''
    print('RESULTS:', R)

def verify(S, errs):
    bad = ['page errors %s' % errs] if errs else []
    if not R.get('rescue_keys'): bad.append('no rescue copy while the save was failing')
    if 'TEST line for Tess.' in (R.get('tess_before') or ''): bad.append('saved while failing?')
    if R.get('bar_while_open'): bad.append('offered while the first tab was still open: %r' % R.get('bar_while_open'))
    if 'IOP group notes for' not in R.get('bar', ''): bad.append('bar %r' % R.get('bar'))
    if 'TEST line for Tess.' not in (R.get('tess_after') or ''): bad.append('not saved after pick-up: %r' % R.get('tess_after'))
    if R.get('rescue_left'): bad.append('rescue left %s' % R.get('rescue_left'))
    if R.get('bar_after'): bad.append('bar still shows %r' % R.get('bar_after'))
    return bad
