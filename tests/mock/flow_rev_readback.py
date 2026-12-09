# 2.5.10 review test: false alarm after the panel's OWN save. If the read-back after a save gets an error page
# (500, gateway, login), readNote() returns an empty copy (no form, no throw) and saveOne stores it as n.info.
# The next save compares against that empty copy and blames "someone else" (in real life the newest audit row is the
# C.A.'s own save). Nobody else touched the note.
S = None
R = {}
CNT = {'arm': False, 'gets': 0}
def notes(S): return {n['cid']: n for n in S['notes'].values()}
def steps(pg):
    tess = [None]
    def h(route, req):
        if CNT['arm'] and req.method == 'GET' and tess[0] and req.url.endswith('/groupnote/%d/edit' % tess[0]):
            CNT['gets'] += 1
            if CNT['gets'] == 2:   # 1st GET = the fresh read before the save, 2nd = the read-back
                return route.fulfill(status=500, content_type='text/html', body='<html><body>Server Error</body></html>')
        return route.fallback()
    pg.route('**/groupnote/*/edit', h)
    pg.click('#lsca-btn'); pg.wait_for_timeout(800)
    pg.click('#lsca [data-prog="IOP"]'); pg.wait_for_timeout(1500)
    pg.click('#lsca-all'); pg.wait_for_timeout(300)
    pg.click('#lsca-saveatt'); pg.wait_for_timeout(4000)
    tess[0] = [nid for nid, n in S['notes'].items() if n['cid'] == 2][0]
    pg.fill('#lsca-topic', 'TEST topic'); pg.press('#lsca-topic', 'Tab')
    pg.fill('#lsca-group', 'TEST group text. The group did a check-in and practiced one skill together.'); pg.press('#lsca-group', 'Tab')
    pg.wait_for_timeout(5000)
    CNT['arm'] = True
    pg.fill('#lsca [data-line="2"]', 'TEST line for Tess.'); pg.press('#lsca [data-line="2"]', 'Tab')
    pg.wait_for_timeout(4000)
    R['status_1'] = pg.inner_text('#lsca-status'); R['tess_1'] = notes(S)[2]['data']
    pg.fill('#lsca [data-line="2"]', 'TEST line for Tess, a bit more.'); pg.press('#lsca [data-line="2"]', 'Tab')
    pg.wait_for_timeout(4000)
    R['status_2'] = pg.inner_text('#lsca-status'); R['tess_2'] = notes(S)[2]['data']
    R['boxes'] = pg.eval_on_selector_all('#lsca [id^="lsca-conf-"]', 'es=>es.map(e=>e.id+": "+e.innerText.slice(0,70))')
    pg.click('#lsca-savenotes'); pg.wait_for_timeout(5000)
    R['savenow_msg'] = pg.inner_text('#lsca-msg') if pg.query_selector('#lsca-msg') else ''
    R['tess_3'] = notes(S)[2]['data']
    print('RESULTS:', R)
def verify(S, errs):
    bad = []
    if errs: bad.append('page errors %s' % errs)
    if any('lsca-conf-2' in b for b in R.get('boxes', [])):
        bad.append("BUG (false alarm): nobody else changed Tess's note, but after one failed read-back the next save is blocked as 'changed by someone else': %s" % R['boxes'])
    if 'a bit more' not in R.get('tess_2', '') and 'Saved to LightningStep' in R.get('status_2', ''):
        bad.append("BUG: after one failed read-back, Tess's later edits are never sent (bogus copy looks 'signed', plan() skips her) but the bar says %r" % R['status_2'])
    if 'a bit more' not in R.get('tess_3', '') and 'All notes are saved' in R.get('savenow_msg', ''):
        bad.append("BUG: Save now then says %r and moves to step 3" % R['savenow_msg'][:60])
    return bad
