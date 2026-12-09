# 2.5.9: two people marking the same group, and signing a note the C.A. may still be writing. Made-up people only.
# 1) Group attendance: Tess gets marked by "someone else" after the list loaded; clicking Present on her must not mark
#    again (no second note), and must warn. 2) C.A. step 1: same with Bea marked Absent meanwhile. 3) Review & sign:
#    a note changed 2 minutes ago shows the yellow "still being written" warning.
S = None
R = {}
def steps(pg):
    # 1. Group attendance (Connie's button)
    pg.click('#lsga-btn'); pg.wait_for_timeout(800)
    pg.click('#lsga [data-prog="IOP"]'); pg.wait_for_timeout(2000)
    S['marks'][2] = 1  # someone else marks Tess Present meanwhile (no note in the practice copy's list yet)
    pg.click('#lsga button[data-cid="2"][data-t="1"]'); pg.wait_for_timeout(3000)
    R['ga_msg'] = pg.inner_text('#lsga-msg') if pg.query_selector('#lsga-msg') else ''
    R['ga_calls_tess'] = [c for c in S.get('mark_calls', []) if c[0] == 2]
    pg.click('#lsga-x'); pg.wait_for_timeout(300)
    # 2. C.A. step 1
    pg.click('#lsca-btn'); pg.wait_for_timeout(800)
    pg.click('#lsca [data-prog="IOP"]'); pg.wait_for_timeout(2000)
    pg.click('#lsca-all'); pg.wait_for_timeout(300)
    S['marks'][3] = 2  # someone else marks Bea Absent meanwhile
    pg.click('#lsca-saveatt'); pg.wait_for_timeout(6000)
    R['ca_msg'] = pg.inner_text('#lsca-msg') if pg.query_selector('#lsca-msg') else ''
    R['ca_calls_bea'] = [c for c in S.get('mark_calls', []) if c[0] == 3]
    R['ca_calls_demo'] = [c for c in S.get('mark_calls', []) if c[0] == 1]
    pg.click('#lsca-x'); pg.wait_for_timeout(500)
    # 3. Review & sign: a note changed 2 minutes ago
    for n in S['notes'].values(): n['data'] = 'TEST group text. The group did a check-in.\n\nIndividual participation and response: TEST line.'; n['part'] = 'Active/Engaged'
    S['recent'] = True
    pg.click('#lsrv-btn'); pg.wait_for_timeout(800)
    pg.click('#lsrv-find'); pg.wait_for_timeout(4000)
    pg.click('#lsrv-start'); pg.wait_for_timeout(2500)
    R['rv_recent'] = pg.inner_text('#lsrv-recent') if pg.query_selector('#lsrv-recent') else ''
    print('RESULTS:', R)
def verify(S, errs):
    bad = []
    if errs: bad.append('page errors %s' % errs)
    if R.get('ga_calls_tess'): bad.append('Group attendance marked Tess again: %s' % R.get('ga_calls_tess'))
    if 'someone else' not in R.get('ga_msg', ''): bad.append('no Group attendance warning: %r' % R.get('ga_msg'))
    if R.get('ca_calls_bea'): bad.append('C.A. step 1 touched Bea: %s' % R.get('ca_calls_bea'))
    if not R.get('ca_calls_demo'): bad.append('C.A. step 1 did not mark the others')
    if 'someone else marked' not in R.get('ca_msg', ''): bad.append('no C.A. warning: %r' % R.get('ca_msg'))
    if 'changed' not in R.get('rv_recent', '') or 'still be writing' not in R.get('rv_recent', ''): bad.append('no still-being-written warning: %r' % R.get('rv_recent'))
    return bad
