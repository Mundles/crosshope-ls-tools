# 2.9.1 (live test 17 Dec 2026): a reason picked in this panel waits only until it is on the note. After that the note
# counts, so a reason someone else changes later (Tamara's Morning check) is shown and never written over by the old
# pick kept in this tab. 2.9.2: a step-1 pick for a saved absence saves at once; a step-2 pick on a note someone changed
# meanwhile gets the yellow box (Load their version drops the pick); Check again after someone else's change writes nothing.
# Step 1 shows the reason already on each saved absence's note. Made-up people only.
S = None
ABS = 'Client was absent from group today'
def note(cid): return [n for n in S['notes'].values() if n['cid'] == cid and not n.get('eie')]
def data(cid): L = note(cid); return L[0]['data'] if L else None
def outside(cid, text):  # someone else (Tamara's Morning check) saves the note
    for n in note(cid): n['data'] = text; n['part'] = 'N/A'
R = {}
def sel(pg, cid): return pg.eval_on_selector('#lsca [data-reason="%d"]' % cid, 'e=>e.value')
def steps(pg):
    pg.click('#lsca-btn'); pg.wait_for_timeout(800)
    pg.click('#lsca [data-prog="IOP"]'); pg.wait_for_timeout(1500)
    pg.click('#lsca-who'); pg.wait_for_timeout(300)
    pg.click('#lsca [data-chip="1"]'); pg.wait_for_timeout(300)   # Demo absent, excused
    pg.select_option('#lsca [data-reason="1"]', 'Hospital'); pg.wait_for_timeout(300)
    pg.click('#lsca-saveatt'); pg.wait_for_timeout(4500)
    R['first'] = data(1)
    # 1) the live bug: Tamara changes the reason; Check again in this tab must not put Hospital back
    outside(1, ABS + ' (excused). Reason: Transportation.')
    pg.click('#lsca-again'); pg.wait_for_timeout(4500)
    R['after_check'] = data(1); R['box_after_check'] = sel(pg, 1)
    # 2) step 1 shows the reason on the note
    pg.click('#lsca-steps [data-step="1"]'); pg.wait_for_timeout(2500)
    R['step1_box'] = sel(pg, 1)
    # 3) 2.9.2: a step-1 pick for a saved absence goes on the note at once
    pg.select_option('#lsca [data-reason="1"]', 'Family emergency'); pg.wait_for_timeout(2500)
    R['step1_saved'] = data(1)
    # someone else changes it; this panel still shows its last read. A step-2 pick then gets the yellow box
    outside(1, ABS + ' (excused). Reason: Court or legal.')
    pg.click('#lsca-steps [data-step="2"]'); pg.wait_for_timeout(3500)
    R['not_overwritten'] = data(1)
    pg.select_option('#lsca [data-reason="1"]', 'Hospital'); pg.wait_for_timeout(3500)
    R['stale_pick'] = data(1)
    R['yellow'] = pg.evaluate("() => !!document.querySelector('#lsca-conf-1')")
    pg.click('#lsca [data-conf-load="1"]'); pg.wait_for_timeout(2500)   # Load their version
    R['box_stale'] = sel(pg, 1); R['after_load'] = data(1)
    # 4) a pick with nobody else in between still goes on
    pg.click('#lsca-steps [data-step="1"]'); pg.wait_for_timeout(2500)
    pg.select_option('#lsca [data-reason="1"]', 'Work'); pg.wait_for_timeout(2500)
    pg.click('#lsca-steps [data-step="2"]'); pg.wait_for_timeout(3500)
    R['fresh_pick'] = data(1)
    # 5) someone else changes the mark and reason afterward: Check again shows theirs and writes nothing over it
    S['marks'][1] = 3; outside(1, ABS + ' (unexcused). Reason: Left early.')
    pg.click('#lsca-again'); pg.wait_for_timeout(4500)
    R['mark_changed'] = data(1); R['box_mark'] = sel(pg, 1)
    R['draft'] = pg.evaluate("() => Object.keys(sessionStorage).filter(k => k.indexOf('lsca-draft') === 0).map(k => JSON.parse(sessionStorage.getItem(k)).reasons || {})")
    print('R:', R)

def verify(S, errs):
    bad = []
    if errs: bad.append('page errors %s' % errs)
    if R.get('first') != ABS + ' (excused). Reason: Hospital.': bad.append('first save %r' % R.get('first'))
    if R.get('after_check') != ABS + ' (excused). Reason: Transportation.': bad.append('Check again wrote over the other reason: %r' % R.get('after_check'))
    if R.get('box_after_check') != 'Transportation': bad.append('step 2 box after Check again %r' % R.get('box_after_check'))
    if R.get('step1_box') != 'Transportation': bad.append('step 1 box should show the note reason, got %r' % R.get('step1_box'))
    if R.get('step1_saved') != ABS + ' (excused). Reason: Family emergency.': bad.append('a step-1 pick for a saved absence did not save at once: %r' % R.get('step1_saved'))
    if R.get('not_overwritten') != ABS + ' (excused). Reason: Court or legal.': bad.append('opening step 2 wrote over the other reason: %r' % R.get('not_overwritten'))
    if R.get('stale_pick') != ABS + ' (excused). Reason: Court or legal.': bad.append('a stale pick wrote over: %r' % R.get('stale_pick'))
    if not R.get('yellow'): bad.append('no yellow box for the note someone else changed')
    if R.get('box_stale') != 'Court or legal': bad.append('box after Load their version %r' % R.get('box_stale'))
    if R.get('after_load') != ABS + ' (excused). Reason: Court or legal.': bad.append('Load their version wrote: %r' % R.get('after_load'))
    if R.get('fresh_pick') != ABS + ' (excused). Reason: Work.': bad.append('a fresh pick did not save: %r' % R.get('fresh_pick'))
    if R.get('mark_changed') != ABS + ' (unexcused). Reason: Left early.': bad.append('a pick for the old mark was written: %r' % R.get('mark_changed'))
    if R.get('box_mark') != 'Left early': bad.append('box after the mark change %r' % R.get('box_mark'))
    if any(R.get('draft') or []): bad.append('picks left waiting in the draft: %s' % R.get('draft'))
    return bad
