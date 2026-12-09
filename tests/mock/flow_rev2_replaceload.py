# 2.5.10 review 2 test: "Load their version" (theirs()) leaves n.replace as it was. On a note with someone's own text where
# the C.A. had ticked Replace, loading their version keeps Replace ticked, and her next group-box click-out overwrites
# the version she just chose to load, with no yellow box. (loadNotes' own "adopt theirs" path does reset replace.)
S = None
R = {}
G = 'TEST group text. The group did a check-in and practiced one skill together.'
def notes(S): return {n['cid']: n for n in S['notes'].values()}
def steps(pg):
    pg.click('#lsca-btn'); pg.wait_for_timeout(800)
    pg.click('#lsca [data-prog="IOP"]'); pg.wait_for_timeout(1500)
    pg.click('#lsca-all'); pg.wait_for_timeout(300)
    pg.click('#lsca-saveatt'); pg.wait_for_timeout(4000)
    # Connie had written Tess's note herself.
    notes(S)[2]['data'] = "Connie's own note for Tess, first version."
    pg.click('#lsca-again'); pg.wait_for_timeout(3000)
    pg.fill('#lsca-topic', 'TEST topic'); pg.press('#lsca-topic', 'Tab')
    pg.fill('#lsca-group', G); pg.press('#lsca-group', 'Tab')
    pg.wait_for_timeout(3000)
    pg.check('#lsca [data-replace="2"]'); pg.wait_for_timeout(3000)
    pg.fill('#lsca [data-line="2"]', 'TEST line for Tess.'); pg.press('#lsca [data-line="2"]', 'Tab')
    pg.wait_for_timeout(3000)
    R['tess_replaced'] = notes(S)[2]['data']
    # Connie writes her own note again; the C.A.'s next save gets the yellow box; she picks Load their version.
    notes(S)[2]['data'] = "Connie's own note for Tess, second version. Please keep this one."
    pg.fill('#lsca [data-line="2"]', 'TEST line for Tess, more.'); pg.press('#lsca [data-line="2"]', 'Tab')
    pg.wait_for_timeout(3000)
    R['box'] = bool(pg.query_selector('#lsca-conf-2'))
    if R['box']: pg.click('#lsca [data-conf-load="2"]'); pg.wait_for_timeout(1500)
    R['replace_ticked_after_load'] = pg.is_checked('#lsca [data-replace="2"]') if pg.query_selector('#lsca [data-replace="2"]') else None
    # She fixes a typo in the group text.
    pg.fill('#lsca-group', G + ' Fixed a typo.'); pg.press('#lsca-group', 'Tab')
    pg.wait_for_timeout(5000)
    R['tess_final'] = notes(S)[2]['data']
    R['boxes'] = pg.eval_on_selector_all('#lsca [id^="lsca-conf-"]', 'es=>es.length')
    print('RESULTS:', R)
def verify(S, errs):
    bad = []
    if errs: bad.append('page errors %s' % errs)
    if not R.get('box'): bad.append('test setup: no yellow box for Tess (%r)' % R.get('tess_replaced'))
    if 'Please keep this one' not in R.get('tess_final', ''):
        bad.append("BUG: she chose Load their version, Replace stayed ticked (%r), and the next group save overwrote Connie's note with no box: %r" % (R.get('replace_ticked_after_load'), R.get('tess_final')[:90]))
    return bad
