# 2.5.10 review test: clicking the purple "for C.A." button while the panel is open closes it through open()
# (old.remove()), skipping the x button's save-first and the "N change(s) were not saved" confirm.
S = None
R = {}
def notes(S): return {n['cid']: n for n in S['notes'].values()}
def steps(pg):
    dialogs = []
    pg.on('dialog', lambda d: dialogs.append(d.message[:80]))
    pg.click('#lsca-btn'); pg.wait_for_timeout(800)
    pg.click('#lsca [data-prog="IOP"]'); pg.wait_for_timeout(1500)
    pg.click('#lsca-all'); pg.wait_for_timeout(300)
    pg.click('#lsca-saveatt'); pg.wait_for_timeout(4000)
    pg.fill('#lsca-topic', 'TEST topic'); pg.press('#lsca-topic', 'Tab')
    pg.fill('#lsca-group', 'TEST group text. The group did a check-in and practiced one skill together.'); pg.press('#lsca-group', 'Tab')
    pg.fill('#lsca [data-line="2"]', 'TEST line for Tess.'); pg.press('#lsca [data-line="2"]', 'Tab')
    pg.wait_for_timeout(5000)
    notes(S)[2]['data'] = 'Connie rewrote Tess note.'
    pg.fill('#lsca [data-line="2"]', 'TEST line for Tess, second try.'); pg.press('#lsca [data-line="2"]', 'Tab')
    pg.wait_for_timeout(4000)
    R['box'] = bool(pg.query_selector('#lsca-conf-2'))
    del dialogs[:]
    pg.click('#lsca-btn'); pg.wait_for_timeout(1000)
    R['panel_open'] = bool(pg.query_selector('#lsca')); R['dialogs'] = list(dialogs)
    print('RESULTS:', R)
def verify(S, errs):
    bad = []
    if errs: bad.append('page errors %s' % errs)
    if R.get('box') and not R.get('panel_open') and not R.get('dialogs'):
        bad.append('BUG: a yellow box was open; the for C.A. button closed the panel with no question')
    return bad
