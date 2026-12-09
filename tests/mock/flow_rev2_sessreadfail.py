# 2.5.10 review 2 test: loadNotes now sets st.sess only when the group page reads cleanly. One failed read (500, gateway,
# sign-in page) leaves st.sess null for the rest of the panel's life; saveSession then returns [] with no error, so the
# topic and the overall summary are never saved, while the bar says "Saved to LightningStep". Made-up people only.
S = None
R = {}
ARM = {'n': 0}
def steps(pg):
    def h(route, req):
        # Only the panel's own group read in loadNotes (no X-Requested-With header); the roster read (A.load) has it.
        if req.method == 'GET' and req.url.endswith('/groupsession/9001/edit') and 'x-requested-with' not in {k.lower() for k in req.headers}:
            ARM['n'] += 1
            if ARM['n'] == 1:
                return route.fulfill(status=502, content_type='text/html', body='<html><body>Bad Gateway</body></html>')
        return route.fallback()
    pg.route('**/groupsession/9001/edit', h)
    pg.click('#lsca-btn'); pg.wait_for_timeout(800)
    pg.click('#lsca [data-prog="IOP"]'); pg.wait_for_timeout(1500)
    pg.click('#lsca-all'); pg.wait_for_timeout(300)
    pg.click('#lsca-saveatt'); pg.wait_for_timeout(4000)
    pg.fill('#lsca-topic', 'TEST topic'); pg.press('#lsca-topic', 'Tab')
    pg.fill('#lsca-summary', 'TEST overall summary written by the C.A.'); pg.press('#lsca-summary', 'Tab')
    pg.fill('#lsca-group', 'TEST group text. The group did a check-in and practiced one skill together.'); pg.press('#lsca-group', 'Tab')
    pg.wait_for_timeout(6000)
    R['status'] = pg.inner_text('#lsca-status')
    R['sess'] = dict(S['sess'])
    R['failed_reads'] = ARM['n']
    print('RESULTS:', R)
def verify(S, errs):
    bad = []
    if errs: bad.append('page errors %s' % errs)
    if R.get('failed_reads', 0) < 1: bad.append('test setup: the group read never failed')
    if R['sess'].get('ognote') != 'TEST overall summary written by the C.A.' and 'Not saved' not in R.get('status', ''):
        bad.append('BUG (ghost): one failed group read; topic/summary never saved (server %s) but the bar says %r' % (R['sess'], R.get('status')))
    return bad
