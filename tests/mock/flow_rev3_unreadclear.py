# 2.5.10 review 3 test: after a reload, resumeSaves plans only notes it could read. If Tess's note read fails once (500) when
# step 2 opens, her unsaved Tess line is not in the plan, everything else is "settled", and the draft's unsaved flag is
# cleared: no step-1/3 notice, no leave-page warning, and her Tess line never reaches LightningStep. Made-up people only.
S = None
R = {}
ARM = {'on': False, 'n': 0}
G = 'TEST group text. The group did a check-in and practiced one skill together.'
def notes(S): return {n['cid']: n for n in S['notes'].values()}
def open_iop(pg):
    pg.click('#lsca-btn'); pg.wait_for_timeout(800)
    pg.click('#lsca [data-prog="IOP"]'); pg.wait_for_timeout(1500)
def dirty(pg):
    return pg.evaluate("(function(){for(var i=0;i<sessionStorage.length;i++){var k=sessionStorage.key(i); if(k.indexOf('lsca-draft|')===0){var d=JSON.parse(sessionStorage.getItem(k)); if(d.group) return !!d.dirty;}} return null;})()")
def steps(pg):
    tess = [None]
    def h(route, req):
        if ARM['on'] and tess[0] and req.method == 'GET' and req.url.endswith('/groupnote/%d/edit' % tess[0]):
            ARM['n'] += 1
            if ARM['n'] == 1:
                return route.fulfill(status=500, content_type='text/html', body='<html><body>Server Error</body></html>')
        return route.fallback()
    pg.route('**/groupnote/*/edit', h)
    open_iop(pg)
    pg.click('#lsca-all'); pg.wait_for_timeout(300)
    pg.click('#lsca-saveatt'); pg.wait_for_timeout(4000)
    tess[0] = [nid for nid, n in S['notes'].items() if n['cid'] == 2][0]
    pg.fill('#lsca-topic', 'TEST topic'); pg.press('#lsca-topic', 'Tab')
    pg.fill('#lsca-group', G); pg.press('#lsca-group', 'Tab')
    pg.wait_for_timeout(5000)
    pg.fill('#lsca [data-line="2"]', 'TEST line for Tess, typed just before the reload.')   # no click-out
    pg.wait_for_timeout(500)
    R['dirty_at_reload'] = dirty(pg)
    pg.reload(); pg.wait_for_timeout(1500)
    for sc in SCRIPTS: pg.add_script_tag(content=sc)
    pg.wait_for_timeout(1500)
    ARM['on'] = True
    open_iop(pg)
    pg.click('#lsca [data-step="2"]'); pg.wait_for_timeout(6000)
    R['dirty_after_open'] = dirty(pg)
    R['body'] = pg.inner_text('#lsca-body')
    # She writes Cal's line and clicks out (a one-patient save).
    pg.fill('#lsca [data-line="4"]', 'TEST line for Cal.'); pg.press('#lsca [data-line="4"]', 'Tab')
    pg.wait_for_timeout(5000)
    R['tess'] = notes(S)[2]['data']
    R['dirty_end'] = dirty(pg)
    R['status'] = pg.inner_text('#lsca-status')
    print('RESULTS:', {k: (v if k != 'body' else v[:0]) for k, v in R.items()})
def verify(S, errs):
    bad = []
    if errs: bad.append('page errors %s' % errs)
    if not R.get('dirty_at_reload'): bad.append('test setup: draft not marked unsaved at the reload')
    if ARM['n'] < 1: bad.append('test setup: Tess read never failed')
    if 'typed just before the reload' not in R.get('tess', '') and not R.get('dirty_end'):
        bad.append('BUG (ghost): Tess line never saved, yet the unsaved flag was cleared (after open %r, end %r); status %r' % (R.get('dirty_after_open'), R.get('dirty_end'), R.get('status')))
    return bad
