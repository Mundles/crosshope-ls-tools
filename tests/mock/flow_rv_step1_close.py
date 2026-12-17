# Reviewer flow: a reason picked in step 1 for someone already saved absent, then the panel is closed (or the day is
# switched) without opening step 2. Does it reach the note, or warn? Made-up people only.
S = None
ABS = 'Client was absent from group today'
def note(cid): return [n for n in S['notes'].values() if n['cid'] == cid and not n.get('eie')]
def data(cid): L = note(cid); return L[0]['data'] if L else None
R = {}
def steps(pg):
    dialogs = []
    pg.on('dialog', lambda d: dialogs.append(d.message))
    pg.click('#lsca-btn'); pg.wait_for_timeout(800)
    pg.click('#lsca [data-prog="IOP"]'); pg.wait_for_timeout(1500)
    pg.click('#lsca-who'); pg.wait_for_timeout(300)
    pg.click('#lsca [data-chip="1"]'); pg.wait_for_timeout(300)
    n0 = len(dialogs)
    pg.click('#lsca-saveatt'); pg.wait_for_timeout(4500)
    R['first'] = data(1)
    pg.click('#lsca-steps [data-step="1"]'); pg.wait_for_timeout(2500)
    n1 = len(dialogs)
    pg.select_option('#lsca [data-reason="1"]', 'Hospital'); pg.wait_for_timeout(500)
    R['status'] = pg.evaluate("() => { const e = document.getElementById('lsca-status'); return e ? (e.style.display === 'none' ? '(hidden)' : e.textContent) : '(none)'; }")
    pg.click('#lsca-x'); pg.wait_for_timeout(2500)
    R['after_close'] = data(1); R['dialogs_on_close'] = dialogs[n1:]
    R['draft'] = pg.evaluate("() => Object.keys(sessionStorage).filter(k => k.indexOf('lsca-draft') === 0).map(k => JSON.parse(sessionStorage.getItem(k)).reasons || {})")
    R['rescue'] = pg.evaluate("() => Object.keys(localStorage).filter(k => k.indexOf('lsca-rescue') === 0)")
    print('R:', R)
def verify(S, errs):
    bad = []
    if R.get('after_close') != ABS + ' (excused). Reason: Hospital.' and not R.get('dialogs_on_close'):
        bad.append('reason picked in step 1 never reached the note and closing gave no warning: note %r, status %r, draft %r, rescue %r' % (R.get('after_close'), R.get('status'), R.get('draft'), R.get('rescue')))
    return bad
