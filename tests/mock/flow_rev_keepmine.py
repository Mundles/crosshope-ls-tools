# 2.5.10 review test: "Keep mine (replace theirs)" always ticks Replace, so it replaces the note's TEXT even when
# the C.A.'s only change was participation (or an objective) on a note with the clinician's own hand-written text.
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
    seed(S, {1: 1, 2: 1, 3: 1, 4: 1}, {2: 'Hand-written by Connie: Tess shared about her week.'})
    pg.click('#lsca-btn'); pg.wait_for_timeout(800)
    pg.click('#lsca [data-prog="IOP"]'); pg.wait_for_timeout(1500)
    pg.click('#lsca-next1'); pg.wait_for_timeout(3000)
    pg.fill('#lsca-topic', 'TEST topic'); pg.press('#lsca-topic', 'Tab')
    pg.fill('#lsca-group', 'TEST group text. The group did a check-in and practiced one skill together.'); pg.press('#lsca-group', 'Tab')
    pg.wait_for_timeout(5000)
    R['tess_kept'] = notes(S)[2]['data']
    # Connie adds a sentence to her own note in LightningStep.
    notes(S)[2]['data'] = 'Hand-written by Connie: Tess shared about her week. She plans to call her sponsor.'
    # The C.A. only changes Tess's participation.
    pg.select_option('#lsca [data-part="2"]', 'Passive'); pg.wait_for_timeout(4000)
    R['box'] = pg.inner_text('#lsca-conf-2') if pg.query_selector('#lsca-conf-2') else ''
    pg.click('#lsca [data-conf-keep="2"]'); pg.wait_for_timeout(4000)
    R['tess_after_keep'] = notes(S)[2]['data']; R['tess_part'] = notes(S)[2]['part']
    print('RESULTS:', R)
def verify(S, errs):
    bad = []
    if errs: bad.append('page errors %s' % errs)
    if not R.get('box'): bad.append('no conflict box appeared (setup problem)')
    if 'call her sponsor' not in R.get('tess_after_keep', ''):
        bad.append("BUG: Keep mine on a participation-only change replaced Connie's hand-written text with the group note: %r" % R.get('tess_after_keep'))
    return bad
