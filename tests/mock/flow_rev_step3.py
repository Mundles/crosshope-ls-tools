# 2.5.10 review test: go(3) starts flush() without waiting. A conflict found by that save is drawn nowhere
# (no status bar, no box on step 3), and closing the panel from step 3 skips the conflict/err check entirely.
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
    del dialogs[:]
    pg.fill('#lsca [data-line="2"]', 'TEST line for Tess, second try.')   # typing, then straight to step 3
    pg.click('#lsca-steps [data-step="3"]'); pg.wait_for_timeout(4000)
    R['step3_text'] = pg.inner_text('#lsca-body')[:300]
    R['visible_warning'] = ('NOT saved' in pg.inner_text('#lsca')) or bool(pg.query_selector('#lsca [id^="lsca-conf-"]'))
    pg.click('#lsca-x'); pg.wait_for_timeout(800)
    R['panel_open'] = bool(pg.query_selector('#lsca'))
    R['dialogs_on_close'] = list(dialogs)
    R['tess'] = notes(S)[2]['data']
    print('RESULTS:', R)
def verify(S, errs):
    bad = []
    if errs: bad.append('page errors %s' % errs)
    if R.get('tess') == 'Connie rewrote Tess note.' and not R.get('visible_warning') and not R.get('dialogs_on_close'):
        bad.append("BUG: the C.A.'s second line for Tess was not saved (conflict), nothing on step 3 says so, and closing the panel asked nothing")
    return bad
