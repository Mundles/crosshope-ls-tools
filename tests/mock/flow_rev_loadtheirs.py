# 2.5.10 review test: "Load their version" marks THEIR group paragraph as the panel's own (AS.wrote), so the next
# group-text edit rewrites that note's group part with the C.A.'s text: their version is lost after all, with no box.
S = None
R = {}
def notes(S): return {n['cid']: n for n in S['notes'].values()}
def steps(pg):
    pg.click('#lsca-btn'); pg.wait_for_timeout(800)
    pg.click('#lsca [data-prog="IOP"]'); pg.wait_for_timeout(1500)
    pg.click('#lsca-all'); pg.wait_for_timeout(300)
    pg.click('#lsca-saveatt'); pg.wait_for_timeout(4000)
    pg.fill('#lsca-topic', 'TEST topic'); pg.press('#lsca-topic', 'Tab')
    pg.fill('#lsca-group', 'TEST group text. The group did a check-in and practiced one skill together.'); pg.press('#lsca-group', 'Tab')
    pg.fill('#lsca [data-line="2"]', 'TEST line for Tess.'); pg.press('#lsca [data-line="2"]', 'Tab')
    pg.wait_for_timeout(5000)
    # Connie rewrites the group paragraph on Tess's note only (Tess left early), keeping the panel's shape.
    notes(S)[2]['data'] = 'Tess left at 11 for a medical appointment; she joined the check-in only.\n\nIndividual participation and response: TEST line for Tess.'
    pg.fill('#lsca-group', 'TEST group text, second version. The group did a check-in and practiced two skills.'); pg.press('#lsca-group', 'Tab')
    pg.wait_for_timeout(5000)
    R['box'] = bool(pg.query_selector('#lsca-conf-2'))
    pg.click('#lsca [data-conf-load="2"]'); pg.wait_for_timeout(1500)
    R['after_load'] = notes(S)[2]['data']
    pg.fill('#lsca-group', 'TEST group text, third version. The group did a check-in and practiced two skills.'); pg.press('#lsca-group', 'Tab')
    pg.wait_for_timeout(5000)
    R['after_next_edit'] = notes(S)[2]['data']
    R['boxes'] = pg.eval_on_selector_all('#lsca [id^="lsca-conf-"]', 'es=>es.map(e=>e.id)')
    print('RESULTS:', R)
def verify(S, errs):
    bad = []
    if errs: bad.append('page errors %s' % errs)
    if R.get('box') and 'medical appointment' not in R.get('after_next_edit', '') and not R.get('boxes'):
        bad.append("BUG: after Load their version, the next group edit replaced Connie's paragraph on Tess's note with no box: %r" % R['after_next_edit'][:90])
    return bad
