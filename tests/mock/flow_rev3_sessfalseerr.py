# 2.5.10 review 3 test: saveSession now reads the group page on every save run that writes a note. One failed read (500)
# during a click-out on one patient's line, when she hasn't touched the topic or summary, turns the bar red ("Not saved:
# The group's topic and summary couldn't be read ... so they weren't saved. Click Save now"), keeps the draft marked
# unsaved, and arms the leave-page warning, though everything of hers saved. Made-up people only.
S = None
R = {}
ARM = {'on': False, 'n': 0}
G = 'TEST group text. The group did a check-in and practiced one skill together.'
def notes(S): return {n['cid']: n for n in S['notes'].values()}
def steps(pg):
    def h(route, req):
        if ARM['on'] and req.method == 'GET' and req.url.endswith('/groupsession/9001/edit') and 'x-requested-with' in {k.lower() for k in req.headers}:
            ARM['n'] += 1
            if ARM['n'] == 1:
                return route.fulfill(status=500, content_type='text/html', body='<html><body>Server Error</body></html>')
        return route.fallback()
    pg.route('**/groupsession/9001/edit', h)
    pg.click('#lsca-btn'); pg.wait_for_timeout(800)
    pg.click('#lsca [data-prog="IOP"]'); pg.wait_for_timeout(1500)
    pg.click('#lsca-all'); pg.wait_for_timeout(300)
    pg.click('#lsca-saveatt'); pg.wait_for_timeout(4000)
    pg.fill('#lsca-topic', 'TEST topic'); pg.press('#lsca-topic', 'Tab')
    pg.fill('#lsca-group', G); pg.press('#lsca-group', 'Tab')
    pg.wait_for_timeout(5000)
    ARM['on'] = True
    pg.fill('#lsca [data-line="2"]', 'TEST line for Tess.'); pg.press('#lsca [data-line="2"]', 'Tab')
    pg.wait_for_timeout(4000)
    R['tess'] = notes(S)[2]['data']
    R['status'] = pg.inner_text('#lsca-status')
    R['dirty'] = pg.evaluate("(function(){for(var i=0;i<sessionStorage.length;i++){var k=sessionStorage.key(i); if(k.indexOf('lsca-draft|')===0){var d=JSON.parse(sessionStorage.getItem(k)); if(d.group) return !!d.dirty;}} return null;})()")
    R['reads_failed'] = ARM['n']
    print('RESULTS:', R)
def verify(S, errs):
    bad = []
    if errs: bad.append('page errors %s' % errs)
    if R.get('reads_failed', 0) < 1: bad.append('test setup: no group read happened on the one-patient save')
    if 'TEST line for Tess.' not in R.get('tess', ''): bad.append('test setup: Tess line not saved')
    if 'Not saved' in R.get('status', '') or R.get('dirty'):
        bad.append('BUG (false alarm): her line saved and she never touched the topic/summary, but the bar says %r and the draft stays unsaved=%r (leave-page warning armed)' % (R.get('status'), R.get('dirty')))
    return bad
