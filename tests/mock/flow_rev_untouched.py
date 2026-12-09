# 2.5.10 review test: false alarm. Tess's note has Connie's hand-written text; the C.A. never touches Tess.
# Connie edits her own note; the C.A. edits the GROUP text. plan() re-posts every present note (data null = keep text),
# so the guard flags Tess: "Your change was not saved" though the C.A. had no change for Tess, and offers Keep mine,
# which would replace Connie's text with the group note.
S = None
R = {}
def notes(S): return {n['cid']: n for n in S['notes'].values()}
def seed(S, marks, data):
    nid = 7001
    for cid, m in marks.items():
        S['marks'][cid] = m
        S['notes'][nid] = {'cid': cid, 'data': data.get(cid, ''), 'part': 'Active/Engaged', 'topic': 'IOP', 'signed': False, 'objs': set()}; nid += 1
    S['next_note'] = nid
def steps(pg):
    seed(S, {1: 1, 2: 1, 3: 1, 4: 1}, {2: 'Hand-written by Connie: Tess shared about her week.'})
    pg.click('#lsca-btn'); pg.wait_for_timeout(800)
    pg.click('#lsca [data-prog="IOP"]'); pg.wait_for_timeout(1500)
    pg.click('#lsca-next1'); pg.wait_for_timeout(3000)
    pg.fill('#lsca-topic', 'TEST topic'); pg.press('#lsca-topic', 'Tab')
    pg.fill('#lsca-group', 'TEST group text. The group did a check-in and practiced one skill together.'); pg.press('#lsca-group', 'Tab')
    pg.wait_for_timeout(5000)
    notes(S)[2]['data'] = 'Hand-written by Connie: Tess shared about her week. She plans to call her sponsor.'
    pg.fill('#lsca-group', 'TEST group text, second version. The group did a check-in and practiced two skills.'); pg.press('#lsca-group', 'Tab')
    pg.wait_for_timeout(5000)
    R['boxes'] = pg.eval_on_selector_all('#lsca [id^="lsca-conf-"]', 'es=>es.map(e=>e.id+": "+e.innerText.slice(0,120))')
    R['status'] = pg.inner_text('#lsca-status')
    print('RESULTS:', R)
def verify(S, errs):
    bad = []
    if errs: bad.append('page errors %s' % errs)
    if any('lsca-conf-2' in b for b in R.get('boxes', [])):
        bad.append('BUG (false alarm): yellow box on Tess though the C.A. made no change to Tess: %s' % R.get('boxes'))
    return bad
