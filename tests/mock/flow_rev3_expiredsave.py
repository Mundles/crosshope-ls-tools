# 2.5.10 review 3 test: a failed read-back now stores what was SENT as the base and as n.seen. If the save itself didn't land
# (the sign-in timed out: the POST is redirected to a 200 sign-in page and the read-back gets the sign-in page too), the
# note still has her previous text. Her next click-out compares the note with "what was sent", finds it different and
# shows a yellow box saying someone else changed it (naming the shared login), though nobody did. Made-up people only.
S = None
R = {}
ARM = {'on': False, 'gets': 0}
G = 'TEST group text. The group did a check-in and practiced one skill together.'
LOGIN = '<html><body><form action="/login"><input name="email"><input name="password"></form></body></html>'
def notes(S): return {n['cid']: n for n in S['notes'].values()}
def steps(pg):
    tess = [None]
    def h(route, req):
        if ARM['on'] and tess[0]:
            if req.method == 'POST' and req.url.endswith('/groupnote/%d' % tess[0]):
                return route.fulfill(status=200, content_type='text/html', body=LOGIN)   # redirected to sign-in, not saved
            if req.method == 'GET' and req.url.endswith('/groupnote/%d/edit' % tess[0]):
                ARM['gets'] += 1
                if ARM['gets'] == 2:   # 1st = fresh read before the save, 2nd = read-back
                    return route.fulfill(status=200, content_type='text/html', body=LOGIN)
        return route.fallback()
    pg.route('**/groupnote/**', h)
    pg.click('#lsca-btn'); pg.wait_for_timeout(800)
    pg.click('#lsca [data-prog="IOP"]'); pg.wait_for_timeout(1500)
    pg.click('#lsca-all'); pg.wait_for_timeout(300)
    pg.click('#lsca-saveatt'); pg.wait_for_timeout(4000)
    tess[0] = [nid for nid, n in S['notes'].items() if n['cid'] == 2][0]
    pg.fill('#lsca-topic', 'TEST topic'); pg.press('#lsca-topic', 'Tab')
    pg.fill('#lsca-group', G); pg.press('#lsca-group', 'Tab')
    pg.fill('#lsca [data-line="2"]', 'TEST line for Tess.'); pg.press('#lsca [data-line="2"]', 'Tab')
    pg.wait_for_timeout(5000)
    R['tess_before'] = notes(S)[2]['data']
    ARM['on'] = True
    pg.fill('#lsca [data-line="2"]', 'TEST line for Tess, second version.'); pg.press('#lsca [data-line="2"]', 'Tab')
    pg.wait_for_timeout(4000)
    ARM['on'] = False
    R['status_1'] = pg.inner_text('#lsca-status')
    R['tess_mid'] = notes(S)[2]['data']
    # She signs in again in another tab; then keeps writing and clicks out.
    pg.fill('#lsca [data-line="2"]', 'TEST line for Tess, third version.'); pg.press('#lsca [data-line="2"]', 'Tab')
    pg.wait_for_timeout(5000)
    R['tess_final'] = notes(S)[2]['data']
    R['boxes'] = pg.eval_on_selector_all('#lsca [id^="lsca-conf-"]', 'es=>es.map(e=>e.id+": "+e.innerText.slice(0,110))')
    print('RESULTS:', R)
def verify(S, errs):
    bad = []
    if errs: bad.append('page errors %s' % errs)
    if R.get('tess_mid') != R.get('tess_before'): bad.append('test setup: the POST landed (%r)' % R.get('tess_mid'))
    if any('lsca-conf-2' in b for b in R.get('boxes', [])):
        bad.append('BUG (false yellow box): nobody else touched Tess\'s note; her own save that never landed is blamed on someone: %s' % R['boxes'])
    if 'third version' not in R.get('tess_final', ''): bad.append('her third version never saved: %r' % R.get('tess_final')[-40:])
    return bad
