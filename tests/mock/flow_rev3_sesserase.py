# 2.5.10 review 3 test: the group already has a topic and an overall summary (written earlier, e.g. by Connie or in another tab).
# The panel's one group read in loadNotes fails (502). The boxes then show the defaults (topic = program name, summary
# empty). saveSession now runs on every save and, with st.sess null, takes the fresh read as the baseline, so the
# default box values count as "hers" and are written over the group's real topic and summary. Made-up people only.
S = None
R = {}
ARM = {'n': 0}
def steps(pg):
    S['sess'] = {'topic': 'Coping skills', 'ognote': 'Overall summary written earlier by Connie.'}
    def h(route, req):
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
    R['topic_box'] = pg.input_value('#lsca-topic'); R['summary_box'] = pg.input_value('#lsca-summary')
    # She only writes the group text and one patient's line; she never touches the topic or the summary.
    pg.fill('#lsca-group', 'TEST group text. The group did a check-in and practiced one skill together.'); pg.press('#lsca-group', 'Tab')
    pg.fill('#lsca [data-line="2"]', 'TEST line for Tess.'); pg.press('#lsca [data-line="2"]', 'Tab')
    pg.wait_for_timeout(6000)
    R['sess'] = dict(S['sess'])
    R['failed_reads'] = ARM['n']
    R['boxes'] = pg.eval_on_selector_all('#lsca [id^="lsca-conf-"]', 'es=>es.map(e=>e.id)')
    R['status'] = pg.inner_text('#lsca-status')
    print('RESULTS:', R)
def verify(S, errs):
    bad = []
    if errs: bad.append('page errors %s' % errs)
    if R.get('failed_reads', 0) < 1: bad.append('test setup: the group read never failed')
    if R['sess'].get('ognote') != 'Overall summary written earlier by Connie.' or R['sess'].get('topic') != 'Coping skills':
        bad.append('BUG (silent overwrite): the group topic/summary nobody touched in this panel were replaced: %s (boxes showed %r / %r; yellow boxes %s; status %r)'
                   % (R['sess'], R.get('topic_box'), R.get('summary_box'), R.get('boxes'), R.get('status')))
    return bad
