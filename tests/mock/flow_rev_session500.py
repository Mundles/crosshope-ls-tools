# 2.5.10 review test: saveSession's fresh read doesn't check that the page has the form. An error page (500,
# gateway, login) reads as topic '' and summary '', which differs from what the panel saw, so it says "changed by
# someone else". Load their version then empties the C.A.'s topic and summary boxes.
S = None
R = {}
ARM = {'on': False}
def steps(pg):
    def h(route, req):
        if ARM['on'] and req.method == 'GET' and (req.url.endswith('/groupsession/9001/edit') or '/activity/datatable/' in req.url):
            return route.fulfill(status=500, content_type='text/html', body='<html><body>Server Error</body></html>')
        return route.fallback()
    pg.route('**/*', h)
    pg.click('#lsca-btn'); pg.wait_for_timeout(800)
    pg.click('#lsca [data-prog="IOP"]'); pg.wait_for_timeout(1500)
    pg.click('#lsca-all'); pg.wait_for_timeout(300)
    pg.click('#lsca-saveatt'); pg.wait_for_timeout(4000)
    pg.fill('#lsca-topic', 'TEST topic'); pg.press('#lsca-topic', 'Tab')
    pg.fill('#lsca-summary', 'TEST summary of the whole session, written by the C.A.'); pg.press('#lsca-summary', 'Tab')
    pg.wait_for_timeout(4000)
    ARM['on'] = True
    pg.fill('#lsca-summary', 'TEST summary of the whole session, written by the C.A. One more sentence.'); pg.press('#lsca-summary', 'Tab')
    pg.wait_for_timeout(4000)
    R['box'] = pg.inner_text('#lsca-conf-session') if pg.query_selector('#lsca-conf-session') else ''
    if R['box']:
        pg.click('#lsca [data-conf-load="session"]'); pg.wait_for_timeout(1500)
    R['topic_box'] = pg.input_value('#lsca-topic'); R['summary_box'] = pg.input_value('#lsca-summary')
    R['server'] = dict(S['sess'])
    print('RESULTS:', R)
def verify(S, errs):
    bad = []
    if errs: bad.append('page errors %s' % errs)
    if R.get('box'): bad.append('BUG: a 500 on the group read shows as %r' % R['box'][:90])
    if R.get('box') and not R.get('summary_box'): bad.append('BUG: Load their version then emptied the topic box (%r) and the summary box (%r); server still has %s' % (R['topic_box'], R['summary_box'], R['server']))
    return bad
