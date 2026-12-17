# 2.9.0: why someone wasn't there. A reason picked in step 1 goes on the absence note in step 2; a preset of the other
# kind is dropped when the mark changes; Other takes typed text; a step-2 change saves on its own; "Not known yet"
# takes the reason off; a reason already on a note (e.g. Tamara's) is kept when the panel has none for that person.
# Made-up people only.
S = None
ABS = 'Client was absent from group today'
def note(cid): return [n for n in S['notes'].values() if n['cid'] == cid]
def data(cid): L = note(cid); return L[0]['data'] if L else None
R = {}
def steps(pg):
    pg.click('#lsca-btn'); pg.wait_for_timeout(800)
    pg.click('#lsca [data-prog="IOP"]'); pg.wait_for_timeout(1500)
    pg.click('#lsca-who'); pg.wait_for_timeout(300)
    pg.click('#lsca [data-chip="1"]'); pg.wait_for_timeout(300)   # Demo absent (excused by default)
    pg.click('#lsca [data-chip="4"]'); pg.wait_for_timeout(300)   # Cal absent (excused)
    R['step1_selects'] = pg.eval_on_selector_all('#lsca [data-reason]', 'es=>es.map(e=>e.dataset.reason)')
    pg.select_option('#lsca [data-reason="1"]', 'Hospital'); pg.wait_for_timeout(300)
    # Demo turns out unexcused: an excused preset doesn't fit, so it's dropped
    pg.click('#lsca button[data-cid="1"][data-t="3"]'); pg.wait_for_timeout(300)
    R['demo_after_switch'] = pg.eval_on_selector('#lsca [data-reason="1"]', 'e=>e.value')
    R['demo_options'] = pg.eval_on_selector_all('#lsca [data-reason="1"] option', 'es=>es.map(e=>e.textContent)')
    pg.select_option('#lsca [data-reason="1"]', 'No call, no show'); pg.wait_for_timeout(300)
    # Cal: Other, typed
    pg.select_option('#lsca [data-reason="4"]', '*'); pg.wait_for_timeout(300)
    pg.fill('#lsca [data-reason-other="4"]', 'Car broke down.'); pg.press('#lsca [data-reason-other="4"]', 'Tab'); pg.wait_for_timeout(300)
    pg.click('#lsca-saveatt'); pg.wait_for_timeout(4500)
    R['after_save'] = {1: data(1), 4: data(4)}
    R['step2_selects'] = pg.eval_on_selector_all('#lsca [data-reason]', 'es=>es.map(e=>e.dataset.reason+":"+e.value)')
    # Step 2: Cal's reason changes, saves by itself
    pg.select_option('#lsca [data-reason="4"]', 'Transportation'); pg.wait_for_timeout(2500)
    R['cal_changed'] = data(4)
    # Demo: Not known yet takes the reason off
    pg.select_option('#lsca [data-reason="1"]', ''); pg.wait_for_timeout(2500)
    R['demo_cleared'] = data(1)
    # A reason already on a note is kept when this tab has no pick for that person (someone else added it)
    for n in S['notes'].values():
        if n['cid'] == 1: n['data'] = ABS + ' (unexcused). Reason: Left early.'
    pg.evaluate("() => { Object.keys(sessionStorage).filter(k => k.indexOf('lsca-draft') === 0).forEach(k => sessionStorage.removeItem(k)); }")
    pg.click('#lsca-x'); pg.wait_for_timeout(300)
    pg.reload(); [pg.add_script_tag(content=sc) for sc in SCRIPTS]; pg.wait_for_timeout(2000)
    pg.click('#lsca-btn'); pg.wait_for_timeout(800)
    pg.click('#lsca [data-prog="IOP"]'); pg.wait_for_timeout(1500)
    pg.click('#lsca-steps [data-step="2"]'); pg.wait_for_timeout(3500)
    R['kept'] = {1: data(1), 4: data(4)}
    R['kept_selects'] = pg.eval_on_selector_all('#lsca [data-reason]', 'es=>es.map(e=>e.dataset.reason+":"+e.value)')
    print('R:', R)

def verify(S, errs):
    bad = []
    if errs: bad.append('page errors %s' % errs)
    if sorted(R.get('step1_selects', [])) != ['1', '4']: bad.append('step 1 reason boxes %s, want Demo and Cal' % R.get('step1_selects'))
    if R.get('demo_after_switch') != '': bad.append('excused preset kept after switching to unexcused: %r' % R.get('demo_after_switch'))
    if 'Hospital' in R.get('demo_options', []) or 'No call, no show' not in R.get('demo_options', []): bad.append('unexcused list wrong %s' % R.get('demo_options'))
    a = R.get('after_save', {})
    if a.get(1) != ABS + ' (unexcused). Reason: No call, no show.': bad.append('Demo note %r' % a.get(1))
    if a.get(4) != ABS + ' (excused). Reason: Car broke down.': bad.append('Cal note %r' % a.get(4))
    if R.get('cal_changed') != ABS + ' (excused). Reason: Transportation.': bad.append('Cal step-2 change %r' % R.get('cal_changed'))
    if R.get('demo_cleared') != ABS + ' (unexcused).': bad.append('Demo Not known yet %r' % R.get('demo_cleared'))
    k = R.get('kept', {})
    if k.get(1) != ABS + ' (unexcused). Reason: Left early.': bad.append('a reason already on the note was not kept: %r' % k.get(1))
    if k.get(4) != ABS + ' (excused). Reason: Transportation.': bad.append('Cal changed on reopen: %r' % k.get(4))
    if '1:Left early' not in R.get('kept_selects', []): bad.append('reopened Demo box should show the kept reason: %s' % R.get('kept_selects'))
    for n in S['notes'].values():
        if n['cid'] in (1, 4) and n['part'] != 'N/A': bad.append('participation not N/A on %s' % n['cid'])
    return bad
