# 2.5.10 review test: Save now with an open conflict sets AS.err = "N note(s) were changed by someone else". After
# Load their version clears the last box, AS.err stays: the bar keeps saying "Not saved ... Use the yellow boxes" with no
# boxes, and closing the panel still asks "Some notes didn't save".
S = None
R = {}
def notes(S): return {n['cid']: n for n in S['notes'].values()}
def steps(pg):
    dialogs = []
    pg.on('dialog', lambda d: dialogs.append(d.message[:90]))
    pg.click('#lsca-btn'); pg.wait_for_timeout(800)
    pg.click('#lsca [data-prog="IOP"]'); pg.wait_for_timeout(1500)
    pg.click('#lsca-all'); pg.wait_for_timeout(300)
    pg.click('#lsca-saveatt'); pg.wait_for_timeout(4000)
    pg.fill('#lsca-topic', 'TEST topic'); pg.press('#lsca-topic', 'Tab')
    pg.fill('#lsca-group', 'TEST group text. The group did a check-in and practiced one skill together.'); pg.press('#lsca-group', 'Tab')
    pg.fill('#lsca [data-line="2"]', 'TEST line for Tess.'); pg.press('#lsca [data-line="2"]', 'Tab')
    pg.wait_for_timeout(5000)
    notes(S)[2]['data'] = 'Connie rewrote Tess note.'
    pg.fill('#lsca [data-line="2"]', 'TEST line for Tess, second try.')
    pg.click('#lsca-savenotes'); pg.wait_for_timeout(6000)
    R['after_savenow'] = pg.inner_text('#lsca-status')
    pg.click('#lsca [data-conf-load="2"]'); pg.wait_for_timeout(1500)
    R['boxes'] = pg.eval_on_selector_all('#lsca [id^="lsca-conf-"]', 'es=>es.length')
    R['status_after_load'] = pg.inner_text('#lsca-status')
    del dialogs[:]
    pg.click('#lsca-x'); pg.wait_for_timeout(800)
    R['close_dialogs'] = list(dialogs)
    print('RESULTS:', R)
def verify(S, errs):
    bad = []
    if errs: bad.append('page errors %s' % errs)
    if R.get('boxes') == 0 and 'yellow box' in R.get('status_after_load', ''):
        bad.append('BUG: no boxes left but the bar says %r; close asks %s' % (R['status_after_load'], R['close_dialogs']))
    return bad
