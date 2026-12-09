# 2.5.10 review 3 test: she has unsaved writing in one line, the page
# reloads, and meanwhile Connie rewrites the group's overall summary. On reopen the panel's group read fails once (502),
# so st.sess stays null; resumeSaves then queues an 'all' run by itself, and saveSession takes the fresh read as the
# baseline, so her OLD summary (which she never changed) counts as hers and replaces Connie's. Made-up people only.
S = None
R = {}
ARM = {'on': False, 'n': 0}
G = 'TEST group text. The group did a check-in and practiced one skill together.'
def notes(S): return {n['cid']: n for n in S['notes'].values()}
def open_iop(pg):
    pg.click('#lsca-btn'); pg.wait_for_timeout(800)
    pg.click('#lsca [data-prog="IOP"]'); pg.wait_for_timeout(1500)
def steps(pg):
    def h(route, req):
        if ARM['on'] and req.method == 'GET' and req.url.endswith('/groupsession/9001/edit') and 'x-requested-with' not in {k.lower() for k in req.headers}:
            ARM['n'] += 1
            if ARM['n'] == 1:
                return route.fulfill(status=502, content_type='text/html', body='<html><body>Bad Gateway</body></html>')
        return route.fallback()
    pg.route('**/groupsession/9001/edit', h)
    open_iop(pg)
    pg.click('#lsca-all'); pg.wait_for_timeout(300)
    pg.click('#lsca-saveatt'); pg.wait_for_timeout(4000)
    pg.fill('#lsca-topic', 'TEST topic'); pg.press('#lsca-topic', 'Tab')
    pg.fill('#lsca-summary', 'TEST summary by the C.A.'); pg.press('#lsca-summary', 'Tab')
    pg.fill('#lsca-group', G); pg.press('#lsca-group', 'Tab')
    pg.wait_for_timeout(5000)
    R['sess_before'] = dict(S['sess'])
    pg.fill('#lsca [data-line="2"]', 'TEST line for Tess, typed before the reload.')   # no click-out
    pg.wait_for_timeout(500)
    pg.reload(); pg.wait_for_timeout(1500)
    for sc in SCRIPTS: pg.add_script_tag(content=sc)
    pg.wait_for_timeout(1500)
    S['sess']['ognote'] = 'Connie rewrote the overall summary while the page was away.'
    ARM['on'] = True
    open_iop(pg)
    pg.click('#lsca [data-step="2"]'); pg.wait_for_timeout(9000)
    R['sess_after'] = dict(S['sess'])
    R['tess'] = notes(S)[2]['data']
    R['boxes'] = pg.eval_on_selector_all('#lsca [id^="lsca-conf-"]', 'es=>es.map(e=>e.id)')
    R['summary_box'] = pg.input_value('#lsca-summary')
    R['status'] = pg.inner_text('#lsca-status')
    print('RESULTS:', R)
def verify(S, errs):
    bad = []
    if errs: bad.append('page errors %s' % errs)
    if ARM['n'] < 1: bad.append('test setup: the group read never failed')
    if R['sess_before'].get('ognote') != 'TEST summary by the C.A.': bad.append('test setup: summary not saved first')
    if 'Connie rewrote' not in R['sess_after'].get('ognote', '') and 'lsca-conf-session' not in R.get('boxes', []):
        bad.append("BUG (silent overwrite): Connie's new summary was replaced by the C.A.'s old one with no yellow box: %r (box %r, status %r)"
                   % (R['sess_after'].get('ognote'), R.get('summary_box'), R.get('status')))
    return bad
