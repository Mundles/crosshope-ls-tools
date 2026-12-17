# Reviewer flow: a pick made in step 2 on a note someone else changed meanwhile gets the yellow box; "Keep mine
# (replace theirs)" should put her pick on the note. Made-up people only.
S = None
ABS = 'Client was absent from group today'
def note(cid): return [n for n in S['notes'].values() if n['cid'] == cid and not n.get('eie')]
def data(cid): L = note(cid); return L[0]['data'] if L else None
R = {}
def txt(pg): return pg.evaluate("() => ['lsca-msg','lsca-msg-near','lsca-status'].map(i => (document.getElementById(i)||{}).textContent||'').join(' | ')")
def steps(pg):
    pg.click('#lsca-btn'); pg.wait_for_timeout(800)
    pg.click('#lsca [data-prog="IOP"]'); pg.wait_for_timeout(1500)
    pg.click('#lsca-who'); pg.wait_for_timeout(300)
    pg.click('#lsca [data-chip="1"]'); pg.wait_for_timeout(300)
    pg.click('#lsca-saveatt'); pg.wait_for_timeout(4500)
    R['first'] = data(1)
    # Tamara's Morning check puts a reason on; this panel doesn't know yet
    for n in note(1): n['data'] = ABS + ' (excused). Reason: Transportation.'; n['part'] = 'N/A'
    pg.select_option('#lsca [data-reason="1"]', 'Hospital'); pg.wait_for_timeout(3000)
    R['yellow'] = pg.evaluate("() => !!document.querySelector('#lsca-conf-1')")
    R['after_pick'] = data(1)
    pg.click('#lsca [data-conf-keep="1"]'); pg.wait_for_timeout(3500)
    R['after_keep'] = data(1); R['msgs'] = txt(pg)
    R['box'] = pg.eval_on_selector('#lsca [data-reason="1"]', 'e=>e.value')
    print('R:', R)
def verify(S, errs):
    bad = []
    if not R.get('yellow'): bad.append('no yellow box')
    if R.get('after_keep') != ABS + ' (excused). Reason: Hospital.': bad.append('Keep mine did not keep her reason: note %r, box %r, msgs %r' % (R.get('after_keep'), R.get('box'), R.get('msgs')))
    return bad
