# Reviewer flow: Demo was Here (group note written). The C.A. marks Demo Absent excused and picks Hospital; before she
# saves, someone else marks Demo Absent unexcused. Her mark is refused ("someone else marked them"), but does her
# excused pick end up on the unexcused note? Made-up people only.
S = None
ABS = 'Client was absent from group today'
def note(cid): return [n for n in S['notes'].values() if n['cid'] == cid and not n.get('eie')]
def data(cid): L = note(cid); return L[0]['data'] if L else None
R = {}
def steps(pg):
    S['marks'][1] = 1
    S['notes'][7001] = {'cid': 1, 'data': 'The group talked about coping skills and practiced two of them together today.\n\nIndividual participation and response: Shared one example.', 'part': 'Active/Engaged', 'topic': 'IOP', 'signed': False, 'objs': set()}
    S['next_note'] = 7002
    pg.click('#lsca-btn'); pg.wait_for_timeout(800)
    pg.click('#lsca [data-prog="IOP"]'); pg.wait_for_timeout(1500)
    pg.click('#lsca button[data-cid="1"][data-t="2"]'); pg.wait_for_timeout(300)
    pg.select_option('#lsca [data-reason="1"]', 'Hospital'); pg.wait_for_timeout(300)
    S['marks'][1] = 3   # Connie (Group attendance) or LightningStep's own screen: Absent unexcused
    pg.click('#lsca-saveatt'); pg.wait_for_timeout(4500)
    R['msg'] = pg.evaluate("() => (document.getElementById('lsca-msg')||{}).textContent||''")
    pg.click('#lsca-steps [data-step="2"]'); pg.wait_for_timeout(5000)
    R['note'] = data(1); R['mark'] = S['marks'][1]
    R['kept'] = pg.evaluate("() => ['lsca-msg','lsca-msg-near','lsca-status'].map(i => (document.getElementById(i)||{}).textContent||'').join(' | ')")
    print('R:', R)
def verify(S, errs):
    bad = []
    if 'Theirs is kept' not in (R.get('kept') or ''): bad.append('no Theirs is kept line: %r' % R.get('kept'))
    if R.get('note') != ABS + ' (unexcused).': bad.append('the unexcused note should read the plain absence line: %r' % R.get('note'))
    if 'Hospital' in (R.get('note') or ''): bad.append('an excused preset went on an unexcused note: %r (roster mark %s)' % (R.get('note'), R.get('mark')))
    return bad
