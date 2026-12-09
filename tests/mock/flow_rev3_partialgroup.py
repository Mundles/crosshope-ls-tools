# 2.5.10 review 3 test: prefill's new "her group text is still on a note she can edit: it stays" rule, after a reload.
# She changes the group text G0 -> G1; it reaches Demo's note but Tess's, Bea's and Cal's saves fail (500). The page
# reloads (AS.wrote is gone). prefill: G1 is "carried" (one note), so G1 becomes the base group; the three notes still
# carrying G0 no longer look like the panel's own, so resumeSaves writes nothing to them, calls everything settled and
# clears the unsaved flag. Her restored group text silently never reaches 3 of 4 notes. Made-up people only.
S = None
R = {}
G0 = 'TEST group text, first version. The group did a check-in and practiced one skill.'
G1 = 'TEST group text, SECOND version. The group did a check-in and practiced two skills.'
ARM = {'on': False}
def notes(S): return {n['cid']: n for n in S['notes'].values()}
def open_iop(pg):
    pg.click('#lsca-btn'); pg.wait_for_timeout(800)
    pg.click('#lsca [data-prog="IOP"]'); pg.wait_for_timeout(1500)
def steps(pg):
    fail = set()
    def h(route, req):
        if ARM['on'] and req.method == 'POST':
            import re
            m = re.search(r'/groupnote/(\d+)$', req.url)
            if m and int(m.group(1)) in fail:
                return route.fulfill(status=500, content_type='text/html', body='<html><body>Server Error</body></html>')
        return route.fallback()
    pg.route('**/groupnote/*', h)
    open_iop(pg)
    pg.click('#lsca-all'); pg.wait_for_timeout(300)
    pg.click('#lsca-saveatt'); pg.wait_for_timeout(4000)
    pg.fill('#lsca-topic', 'TEST topic'); pg.press('#lsca-topic', 'Tab')
    pg.fill('#lsca-group', G0); pg.press('#lsca-group', 'Tab')
    for c in (1, 2, 3, 4):
        pg.fill('#lsca [data-line="%d"]' % c, 'TEST line %d.' % c); pg.press('#lsca [data-line="%d"]' % c, 'Tab')
    pg.wait_for_timeout(6000)
    for nid, n in S['notes'].items():
        if n['cid'] in (2, 3, 4): fail.add(nid)
    ARM['on'] = True
    pg.fill('#lsca-group', G1); pg.press('#lsca-group', 'Tab')
    pg.wait_for_timeout(6000)
    R['status_fail'] = pg.inner_text('#lsca-status')
    R['after_fail'] = {c: ('G1' if 'SECOND' in n['data'] else 'G0') for c, n in notes(S).items()}
    ARM['on'] = False
    pg.reload(); pg.wait_for_timeout(1500)
    for sc in SCRIPTS: pg.add_script_tag(content=sc)
    pg.wait_for_timeout(1500)
    open_iop(pg)
    R['status_step1'] = pg.inner_text('#lsca-status') if pg.query_selector('#lsca-status') else ''
    pg.click('#lsca [data-step="2"]'); pg.wait_for_timeout(9000)
    R['group_box'] = pg.input_value('#lsca-group')
    R['final'] = {c: ('G1' if 'SECOND' in n['data'] else 'G0') for c, n in notes(S).items()}
    R['dirty'] = pg.evaluate("(function(){for(var i=0;i<sessionStorage.length;i++){var k=sessionStorage.key(i); if(k.indexOf('lsca-draft|')===0){var d=JSON.parse(sessionStorage.getItem(k)); if(d.group) return !!d.dirty;}} return null;})()")
    R['status_final'] = pg.inner_text('#lsca-status')
    print('RESULTS:', R)
def verify(S, errs):
    bad = []
    if errs: bad.append('page errors %s' % errs)
    if R.get('after_fail') != {1: 'G1', 2: 'G0', 3: 'G0', 4: 'G0'}: bad.append('test setup: after the failed run %s' % R.get('after_fail'))
    if 'SECOND' not in R.get('group_box', ''): bad.append('group box lost her text: %r' % R.get('group_box')[:50])
    if any(v != 'G1' for v in R.get('final', {}).values()):
        bad.append('BUG (ghost): after the reload her restored group text reached only %s; unsaved flag now %r; status %r'
                   % (R.get('final'), R.get('dirty'), R.get('status_final')))
    return bad
