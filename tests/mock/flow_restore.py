# 2.5.10: the page reloads while the C.A. is still typing (run with MANY=1 PROG=PHP). Made-up people only.
# Live test on Connie's login (9 Dec 2026) found the words came back in the box after a reload but never reached
# LightningStep, and nothing said so. Now: the restored writing saves by itself, only notes that differ are written,
# and a note someone else changed while the page was away gets the yellow box instead of being overwritten.
S = None
R = {}

def notes(S): return {n['cid']: n for n in S['notes'].values()}

def posts(S, start):
    return [p for (m, p, _) in S['calls'][start:] if m == 'POST' and p.startswith('/groupnote/')]

def open_step2(pg):
    pg.click('#lsca-btn'); pg.wait_for_timeout(800)
    pg.click('#lsca [data-prog="PHP"]'); pg.wait_for_timeout(1500)

def steps(pg):
    open_step2(pg)
    pg.click('#lsca-all'); pg.wait_for_timeout(300)
    pg.click('#lsca-saveatt'); pg.wait_for_timeout(6000)
    pg.fill('#lsca-topic', 'TEST topic'); pg.press('#lsca-topic', 'Tab')
    pg.fill('#lsca-group', 'TEST group text. The group did a check-in and practiced one skill together.'); pg.press('#lsca-group', 'Tab')
    pg.fill('#lsca [data-line="2"]', 'TEST line for Tess.'); pg.press('#lsca [data-line="2"]', 'Tab')
    pg.fill('#lsca [data-line="4"]', 'TEST line for Cal.'); pg.press('#lsca [data-line="4"]', 'Tab')
    pg.wait_for_timeout(9000)
    R['saved_before'] = notes(S)[2]['data']
    # Still typing (no click-out) in Tess's and Cal's boxes, then the page reloads.
    pg.fill('#lsca [data-line="2"]', 'TEST line for Tess. Typed just before the reload.')
    pg.fill('#lsca [data-line="4"]', 'TEST line for Cal. Typed just before the reload.')
    pg.wait_for_timeout(500)
    R['stored_at_reload'] = notes(S)[2]['data']
    pg.reload(); pg.wait_for_timeout(1500)
    for sc in SCRIPTS: pg.add_script_tag(content=sc)
    pg.wait_for_timeout(1500)
    # While the page was away, someone else changed Cal's note.
    S['other_name'] = 'Connie Taute'
    # (Edited inside the panel's own layout, so the panel would normally rewrite it: the case the guard must catch.)
    notes(S)[4]['data'] = notes(S)[4]['data'].replace('TEST line for Cal.', 'Cal line edited by someone else while the page reloaded.')
    R['cal_theirs'] = notes(S)[4]['data']
    start = len(S['calls'])
    open_step2(pg)
    pg.click('#lsca [data-step="2"]'); pg.wait_for_timeout(12000)
    R['tess_box'] = pg.eval_on_selector('#lsca [data-line="2"]', 'e=>e.value')
    R['tess_after'] = notes(S)[2]['data']
    R['cal_after'] = notes(S)[4]['data']
    R['posts'] = posts(S, start)
    R['tess_nid'] = [nid for nid, n in S['notes'].items() if n['cid'] == 2][0]
    R['status'] = pg.inner_text('#lsca-status')
    R['boxes'] = pg.eval_on_selector_all('#lsca [id^="lsca-conf-"]', 'es=>es.map(e=>e.id+": "+e.innerText.slice(0,100))')
    # A second reload with nothing unsaved: nothing is written again.
    if pg.query_selector('#lsca [data-conf-load="4"]'): pg.click('#lsca [data-conf-load="4"]'); pg.wait_for_timeout(1500)
    pg.reload(); pg.wait_for_timeout(1500)
    for sc in SCRIPTS: pg.add_script_tag(content=sc)
    pg.wait_for_timeout(1500)
    start2 = len(S['calls'])
    open_step2(pg)
    pg.click('#lsca [data-step="2"]'); pg.wait_for_timeout(8000)
    R['posts2'] = posts(S, start2)
    R['status2'] = pg.inner_text('#lsca-status')
    print('RESULTS:', R)

def verify(S, errs):
    bad = []
    if errs: bad.append('page errors %s' % errs)
    if 'Typed just before' in R.get('stored_at_reload', ''): bad.append('test setup: the typing saved before the reload, so the reload case was not tested')
    if 'Typed just before the reload' not in R.get('tess_box', ''): bad.append('Tess draft not back in the box: %r' % R.get('tess_box'))
    if 'Typed just before the reload' not in R.get('tess_after', ''): bad.append('restored writing did not save to LightningStep: %r' % R.get('tess_after'))
    if 'edited by someone else' not in R.get('cal_theirs', ''): bad.append('test setup: Cal edit missing')
    if R.get('cal_after') != R.get('cal_theirs'): bad.append('Cal overwritten after the reload: %r' % R.get('cal_after'))
    if not any('lsca-conf-4' in b and 'Connie Taute' in b for b in R.get('boxes', [])): bad.append('no yellow box for Cal: %s' % R.get('boxes'))
    if R.get('posts') != ['/groupnote/%d' % R.get('tess_nid')]: bad.append('wrong notes written after the reload (only Tess should be): %s' % R.get('posts'))
    if 'not saved' not in R.get('status', '').lower(): bad.append('status did not mention the yellow box: %r' % R.get('status'))
    if R.get('posts2'): bad.append('a second reload wrote notes again with nothing to save: %s' % R.get('posts2'))
    if any(n['signed'] for n in S['notes'].values()): bad.append('a note was signed')
    return bad
