# 2.5.10 review test: a conflict on an ABSENT patient's note goes into AS.conf, but absent rows have no textarea,
# so showConf() finds no anchor and noteHtml() never draws a box for them. Status says "See the yellow box"; there is none.
S = None
R = {}
def notes(S): return {n['cid']: n for n in S['notes'].values()}
def seed(S, marks, data):
    nid = 7001
    for cid, m in marks.items():
        S['marks'][cid] = m
        S['notes'][nid] = {'cid': cid, 'data': data.get(cid, ''), 'part': '', 'topic': 'IOP', 'signed': False, 'objs': set()}; nid += 1
    S['next_note'] = nid
def steps(pg):
    seed(S, {1: 1, 2: 1, 3: 2, 4: 1}, {3: 'Called in sick, per Connie.'})
    pg.click('#lsca-btn'); pg.wait_for_timeout(800)
    pg.click('#lsca [data-prog="IOP"]'); pg.wait_for_timeout(1500)
    pg.click('#lsca-next1'); pg.wait_for_timeout(4000)   # step 2; Bea's note gets Participation N/A by itself
    R['bea_part'] = notes(S)[3]['part']
    notes(S)[3]['data'] = 'Called in sick, per Connie. Back Monday.'   # Connie adds to Bea's note
    pg.fill('#lsca-topic', 'TEST topic'); pg.press('#lsca-topic', 'Tab')
    pg.fill('#lsca-group', 'TEST group text. The group did a check-in and practiced one skill together.'); pg.press('#lsca-group', 'Tab')
    pg.wait_for_timeout(6000)
    R['status'] = pg.inner_text('#lsca-status')
    R['boxes'] = pg.eval_on_selector_all('#lsca [id^="lsca-conf-"]', 'es=>es.map(e=>e.id)')
    pg.click('#lsca-steps [data-step="2"]'); pg.wait_for_timeout(1500)   # full redraw
    R['boxes_after_redraw'] = pg.eval_on_selector_all('#lsca [id^="lsca-conf-"]', 'es=>es.map(e=>e.id)')
    R['status_after_redraw'] = pg.inner_text('#lsca-status')
    print('RESULTS:', R)
def verify(S, errs):
    bad = []
    if errs: bad.append('page errors %s' % errs)
    if 'yellow box' in R.get('status_after_redraw', '') and not R.get('boxes_after_redraw'):
        bad.append('BUG: status says %r but no yellow box exists (absent patient Bea), so Load/Keep can never be clicked' % R.get('status_after_redraw'))
    return bad
