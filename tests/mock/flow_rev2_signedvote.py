# 2.5.10 review 2 test: prefill(settled) puts "the group text most notes share" over the C.A.'s group box. The vote counts
# SIGNED notes too. Connie has signed 3 of 4 notes (old group text); the C.A. fixes the group text, it saves into the one
# unsigned note. Check again: the box flips back to the OLD text, and her next line edit writes the old text into that
# note (no yellow box, no message). Made-up people only.
S = None
R = {}
G0 = 'TEST group text, first version. The group did a check-in and practiced one skill.'
G1 = 'TEST group text, CORRECTED version. The group did a check-in and practiced two skills.'
def notes(S): return {n['cid']: n for n in S['notes'].values()}
def steps(pg):
    pg.click('#lsca-btn'); pg.wait_for_timeout(800)
    pg.click('#lsca [data-prog="IOP"]'); pg.wait_for_timeout(1500)
    pg.click('#lsca-all'); pg.wait_for_timeout(300)
    pg.click('#lsca-saveatt'); pg.wait_for_timeout(4000)
    pg.fill('#lsca-topic', 'TEST topic'); pg.press('#lsca-topic', 'Tab')
    pg.fill('#lsca-group', G0); pg.press('#lsca-group', 'Tab')
    for c in (1, 2, 3, 4):
        pg.fill('#lsca [data-line="%d"]' % c, 'TEST line %d.' % c); pg.press('#lsca [data-line="%d"]' % c, 'Tab')
    pg.wait_for_timeout(6000)
    # Connie signs three of the four notes in Review & sign.
    for c in (1, 3, 4): notes(S)[c]['signed'] = True
    pg.click('#lsca-again'); pg.wait_for_timeout(4000)
    # The C.A. fixes the group text; it goes into Tess's note (the only unsigned one).
    pg.fill('#lsca-group', G1); pg.press('#lsca-group', 'Tab')
    pg.wait_for_timeout(5000)
    R['tess_after_fix'] = notes(S)[2]['data']
    pg.click('#lsca-again'); pg.wait_for_timeout(4000)
    R['group_box_after_again'] = pg.input_value('#lsca-group')
    # She adds to Tess's line and clicks out.
    pg.fill('#lsca [data-line="2"]', 'TEST line 2, a bit more.'); pg.press('#lsca [data-line="2"]', 'Tab')
    pg.wait_for_timeout(5000)
    R['tess_final'] = notes(S)[2]['data']
    R['boxes'] = pg.eval_on_selector_all('#lsca [id^="lsca-conf-"]', 'es=>es.length')
    R['msg'] = pg.inner_text('#lsca-msg') if pg.query_selector('#lsca-msg') else ''
    print('RESULTS:', R)
def verify(S, errs):
    bad = []
    if errs: bad.append('page errors %s' % errs)
    if 'CORRECTED' not in R.get('tess_after_fix', ''): bad.append('test setup: the fix did not save into Tess (%r)' % R.get('tess_after_fix'))
    if 'CORRECTED' not in R.get('group_box_after_again', ''):
        bad.append('BUG: after Check again the group box went back to the old text (signed notes outvote her saved fix): %r' % R.get('group_box_after_again')[:60])
    if 'CORRECTED' not in R.get('tess_final', ''):
        bad.append("BUG: her next line edit wrote the OLD group text into Tess's note, no yellow box (%d), msg %r: %r" % (R.get('boxes', 0), R.get('msg'), R.get('tess_final')[:70]))
    return bad
