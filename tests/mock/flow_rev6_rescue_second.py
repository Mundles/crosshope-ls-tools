# 2.6.1 review 2 (fresh eyes, 10 Dec 2026): tab A has unsaved step-2 writing (saves failing); tab B opens the same day while A is alive.
S = None; SCRIPTS = None; R = {}
def inject(pg):
    for sc in SCRIPTS: pg.add_script_tag(content=sc)
def notes(S): return {n['cid']: n for n in S['notes'].values()}
def rk(p): return p.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('lsca-rescue|'))")
def steps(pg):
    pg.click('#lsca-btn'); pg.wait_for_timeout(800)
    pg.click('#lsca [data-prog="IOP"]'); pg.wait_for_timeout(1500)
    pg.click('#lsca-all'); pg.wait_for_timeout(300)
    pg.click('#lsca-saveatt'); pg.wait_for_timeout(5000)
    S['gn_fail'] = True
    pg.fill('#lsca-group', 'TEST group text. The group practiced one skill.'); pg.press('#lsca-group', 'Tab')
    pg.fill('#lsca [data-line="2"]', 'TEST line for Tess.'); pg.press('#lsca [data-line="2"]', 'Tab')
    pg.wait_for_timeout(8000)
    R['rescue_A'] = rk(pg)
    ctx = pg.context
    p2 = ctx.new_page(); p2.on('dialog', lambda d: d.accept())
    p2.goto('https://chtc.lightningstep.com/home'); p2.wait_for_timeout(300); inject(p2); p2.wait_for_timeout(3500)
    p2.click('#lsca-btn'); p2.wait_for_timeout(2500)
    if p2.query_selector('#lsca-steps [data-step="2"]'): p2.click('#lsca-steps [data-step="2"]')
    p2.wait_for_timeout(6000)
    R['B_step2'] = bool(p2.query_selector('#lsca-group'))
    R['rescue_after_B'] = rk(p2)
    pg.close()          # tab A closes (or crashes) with its writing still not saved
    S['gn_fail'] = False
    p3 = ctx.new_page(); p3.on('dialog', lambda d: d.accept())
    p3.goto('https://chtc.lightningstep.com/home'); p3.wait_for_timeout(300); inject(p3); p3.wait_for_timeout(20000)
    R['bar'] = p3.inner_text('#lskw-bar') if p3.query_selector('#lskw-bar') else ''
    R['tess'] = notes(S)[2]['data']
    print('RESULTS:', R)
def verify(S, errs):
    bad = []
    if not R.get('rescue_A'): bad.append('setup: no rescue in A')
    if not R.get('rescue_after_B'): bad.append("tab B (not dirty) removed tab A's rescue; B at step 2=%s" % R.get('B_step2'))
    if 'TEST line for Tess.' not in (R.get('tess') or '') and 'IOP group notes' not in R.get('bar', ''): bad.append("A's writing LOST: no bar, note=%r" % R.get('tess'))
    return bad
