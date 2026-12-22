# 2.9.3: the three new away reasons (Psychiatric or detox stay, Jail or lockup, Out of town (family visit)) are on the
# excused list only, and each goes on the absence note word for word ("... (excused). Reason: Jail or lockup."), the
# words the CEO dashboard reads to leave away days out of Showed up. Made-up people only.
S = None
ABS = 'Client was absent from group today'
AWAY = ['Psychiatric or detox stay', 'Jail or lockup', 'Out of town (family visit)']
def note(cid): return [n for n in S['notes'].values() if n['cid'] == cid]
def data(cid): L = note(cid); return L[0]['data'] if L else None
R = {}
def steps(pg):
    pg.click('#lsca-btn'); pg.wait_for_timeout(800)
    pg.click('#lsca [data-prog="IOP"]'); pg.wait_for_timeout(1500)
    pg.click('#lsca-who'); pg.wait_for_timeout(300)
    pg.click('#lsca [data-chip="1"]'); pg.wait_for_timeout(300)   # Demo absent (excused by default)
    pg.click('#lsca [data-chip="4"]'); pg.wait_for_timeout(300)   # Cal absent (excused)
    # Unexcused first: none of the away reasons are offered; then back to excused
    pg.click('#lsca button[data-cid="1"][data-t="3"]'); pg.wait_for_timeout(300)
    R['unexcused_options'] = pg.eval_on_selector_all('#lsca [data-reason="1"] option', 'es=>es.map(e=>e.textContent)')
    pg.click('#lsca button[data-cid="1"][data-t="2"]'); pg.wait_for_timeout(300)
    R['excused_options'] = pg.eval_on_selector_all('#lsca [data-reason="1"] option', 'es=>es.map(e=>e.textContent)')
    pg.select_option('#lsca [data-reason="1"]', 'Jail or lockup'); pg.wait_for_timeout(300)
    pg.select_option('#lsca [data-reason="4"]', 'Out of town (family visit)'); pg.wait_for_timeout(300)
    pg.click('#lsca-saveatt'); pg.wait_for_timeout(4500)
    R['after_save'] = {1: data(1), 4: data(4)}
    # Step 2: Demo's reason changes to the third away reason and saves by itself
    pg.select_option('#lsca [data-reason="1"]', 'Psychiatric or detox stay'); pg.wait_for_timeout(2500)
    R['demo_changed'] = data(1)
    print('R:', R)

def verify(S, errs):
    bad = []
    if errs: bad.append('page errors %s' % errs)
    ex = R.get('excused_options', [])
    for w in AWAY + ['Hospital']:
        if w not in ex: bad.append('excused list is missing %r: %s' % (w, ex))
    un = R.get('unexcused_options', [])
    if not un or any(w in un for w in AWAY): bad.append('unexcused list should not have the away reasons: %s' % un)
    a = R.get('after_save', {})
    if a.get(1) != ABS + ' (excused). Reason: Jail or lockup.': bad.append('Demo note %r' % a.get(1))
    if a.get(4) != ABS + ' (excused). Reason: Out of town (family visit).': bad.append('Cal note %r' % a.get(4))
    if R.get('demo_changed') != ABS + ' (excused). Reason: Psychiatric or detox stay.': bad.append('Demo step-2 change %r' % R.get('demo_changed'))
    for n in S['notes'].values():
        if n['cid'] in (1, 4) and n['part'] != 'N/A': bad.append('participation not N/A on %s' % n['cid'])
    return bad
