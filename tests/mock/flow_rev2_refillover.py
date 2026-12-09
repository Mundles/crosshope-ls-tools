# 2.5.10 review 2 test: refill() reads a note whose read-back failed and takes that read as the new base with no compare.
# If someone else changed the note in between, her next save overwrites their text with no yellow box. Made-up people.
S = None
R = {}
CNT = {'arm': False, 'gets': 0}
G = 'TEST group text. The group did a check-in and practiced one skill together.'
def notes(S): return {n['cid']: n for n in S['notes'].values()}
def steps(pg):
    tess = [None]
    def h(route, req):
        if CNT['arm'] and req.method == 'GET' and tess[0] and req.url.endswith('/groupnote/%d/edit' % tess[0]):
            CNT['gets'] += 1
            if CNT['gets'] == 2:   # 1st GET = fresh read before the save, 2nd = the read-back
                return route.fulfill(status=500, content_type='text/html', body='<html><body>Server Error</body></html>')
        return route.fallback()
    pg.route('**/groupnote/*/edit', h)
    pg.click('#lsca-btn'); pg.wait_for_timeout(800)
    pg.click('#lsca [data-prog="IOP"]'); pg.wait_for_timeout(1500)
    pg.click('#lsca-all'); pg.wait_for_timeout(300)
    pg.click('#lsca-saveatt'); pg.wait_for_timeout(4000)
    tess[0] = [nid for nid, n in S['notes'].items() if n['cid'] == 2][0]
    pg.fill('#lsca-topic', 'TEST topic'); pg.press('#lsca-topic', 'Tab')
    pg.fill('#lsca-group', G); pg.press('#lsca-group', 'Tab')
    pg.wait_for_timeout(5000)
    CNT['arm'] = True
    pg.fill('#lsca [data-line="2"]', 'TEST line for Tess.'); pg.press('#lsca [data-line="2"]', 'Tab')
    pg.wait_for_timeout(4000)
    R['status_1'] = pg.inner_text('#lsca-status')
    # Connie fixes Tess's note in LightningStep's note screen.
    notes(S)[2]['data'] = G + '\n\nIndividual participation and response: Connie wrote this line herself.'
    # The C.A. adds to Tess's line and clicks out.
    pg.fill('#lsca [data-line="2"]', 'TEST line for Tess, a bit more.'); pg.press('#lsca [data-line="2"]', 'Tab')
    pg.wait_for_timeout(5000)
    R['tess'] = notes(S)[2]['data']
    R['boxes'] = pg.eval_on_selector_all('#lsca [id^="lsca-conf-"]', 'es=>es.map(e=>e.id)')
    R['status_2'] = pg.inner_text('#lsca-status')
    print('RESULTS:', R)
def verify(S, errs):
    bad = []
    if errs: bad.append('page errors %s' % errs)
    if "didn't show it again" not in R.get('status_1', ''): bad.append('test setup: read-back did not fail (%r)' % R.get('status_1'))
    if 'Connie wrote this line' not in R.get('tess', '') and not R.get('boxes'):
        bad.append("BUG: after a failed read-back, Connie's change to Tess's note was overwritten with no yellow box (status %r): %r" % (R.get('status_2'), R.get('tess')[-60:]))
    return bad
