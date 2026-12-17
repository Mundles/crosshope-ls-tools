# Reviewer flow: Demo is saved Absent excused. In step 1 the C.A. clicks Absent unexcused but doesn't save, goes to
# step 2 and picks Hospital from the excused list shown there. Made-up people only.
S = None
ABS = 'Client was absent from group today'
def note(cid): return [n for n in S['notes'].values() if n['cid'] == cid and not n.get('eie')]
def data(cid): L = note(cid); return L[0]['data'] if L else None
R = {}
def steps(pg):
    pg.click('#lsca-btn'); pg.wait_for_timeout(800)
    pg.click('#lsca [data-prog="IOP"]'); pg.wait_for_timeout(1500)
    pg.click('#lsca-who'); pg.wait_for_timeout(300)
    pg.click('#lsca [data-chip="1"]'); pg.wait_for_timeout(300)
    pg.click('#lsca-saveatt'); pg.wait_for_timeout(4500)
    pg.click('#lsca-steps [data-step="1"]'); pg.wait_for_timeout(2000)
    pg.click('#lsca button[data-cid="1"][data-t="3"]'); pg.wait_for_timeout(300)   # not saved
    pg.click('#lsca-steps [data-step="2"]'); pg.wait_for_timeout(3000)
    pg.select_option('#lsca [data-reason="1"]', 'Hospital'); pg.wait_for_timeout(3000)
    R['note'] = data(1); R['mark'] = S['marks'][1]
    R['msgs'] = pg.evaluate("() => ['lsca-msg','lsca-status'].map(i => (document.getElementById(i)||{}).textContent||'').join(' | ')")
    print('R:', R)
def verify(S, errs):
    bad = []
    if R.get('note') != ABS + ' (excused). Reason: Hospital.': bad.append('pick not saved: note %r, msgs %r' % (R.get('note'), R.get('msgs')))
    return bad
