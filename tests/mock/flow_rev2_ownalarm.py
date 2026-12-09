# 2.5.10 review 2 test: a failed read-back leaves the draft's base at the version before her save, and the draft dirty.
# Check again (as the error tells her to) then sees her own save as "changed since" and keeps the old base as n.seen;
# resumeSaves finds nothing to write, so n.seen stays. Her next edit gets a yellow box blaming Connie's login for her
# own save. Nobody else touched the note. Made-up people only.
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
            if CNT['gets'] == 2:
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
    pg.fill('#lsca [data-line="2"]', 'TEST line for Tess.'); pg.press('#lsca [data-line="2"]', 'Tab')
    pg.wait_for_timeout(5000)
    CNT['arm'] = True
    pg.fill('#lsca [data-line="2"]', 'TEST line for Tess, second version.'); pg.press('#lsca [data-line="2"]', 'Tab')
    pg.wait_for_timeout(4000)
    R['status_1'] = pg.inner_text('#lsca-status')
    # The message says "Click Check again." She does.
    pg.click('#lsca-again'); pg.wait_for_timeout(4000)
    R['status_after_again'] = pg.inner_text('#lsca-status')
    pg.fill('#lsca [data-line="2"]', 'TEST line for Tess, third version.'); pg.press('#lsca [data-line="2"]', 'Tab')
    pg.wait_for_timeout(5000)
    R['tess'] = notes(S)[2]['data']
    R['boxes'] = pg.eval_on_selector_all('#lsca [id^="lsca-conf-"]', 'es=>es.map(e=>e.id+": "+e.innerText.slice(0,90))')
    print('RESULTS:', R)
def verify(S, errs):
    bad = []
    if errs: bad.append('page errors %s' % errs)
    if "didn't show it again" not in R.get('status_1', ''): bad.append('test setup: read-back did not fail (%r)' % R.get('status_1'))
    if any('lsca-conf-2' in b for b in R.get('boxes', [])):
        bad.append("BUG (false alarm): nobody else touched Tess's note; after one failed read-back and Check again, her own earlier save is blamed: %s" % R['boxes'])
    if 'third version' not in R.get('tess', ''):
        bad.append('BUG: her third version never saved: %r' % R.get('tess')[-50:])
    if 'not saved' in R.get('status_after_again', '').lower(): bad.append('stale error after Check again: %r' % R.get('status_after_again'))  # review 3 #7
    return bad
