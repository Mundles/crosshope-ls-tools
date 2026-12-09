# 2.5.10 review 2 test: saveOne's new "already says it" skip compares with attStrip, which deletes anything between < and >
# and folds all whitespace. Clinical text like "<5 hours ... >6" or a new paragraph break then counts as "no change":
# nothing is sent and the bar says Saved. 2.5.9 sent these. Made-up people only.
S = None
R = {}
G = 'TEST group text. The group did a check-in and practiced one skill together.'
def notes(S): return {n['cid']: n for n in S['notes'].values()}
def steps(pg):
    pg.click('#lsca-btn'); pg.wait_for_timeout(800)
    pg.click('#lsca [data-prog="IOP"]'); pg.wait_for_timeout(1500)
    pg.click('#lsca-all'); pg.wait_for_timeout(300)
    pg.click('#lsca-saveatt'); pg.wait_for_timeout(4000)
    pg.fill('#lsca-topic', 'TEST topic'); pg.press('#lsca-topic', 'Tab')
    pg.fill('#lsca-group', G); pg.press('#lsca-group', 'Tab')
    pg.fill('#lsca [data-line="2"]', 'Reports sleeping <5 hours a night; mood >6 of 10.'); pg.press('#lsca [data-line="2"]', 'Tab')
    pg.fill('#lsca [data-line="4"]', 'Shared about work. Asked for help.'); pg.press('#lsca [data-line="4"]', 'Tab')
    pg.wait_for_timeout(5000)
    R['tess_1'] = notes(S)[2]['data']
    pg.fill('#lsca [data-line="2"]', 'Reports sleeping <3 hours a night; mood >6 of 10.'); pg.press('#lsca [data-line="2"]', 'Tab')
    pg.fill('#lsca [data-line="4"]', 'Shared about work.\nAsked for help.'); pg.press('#lsca [data-line="4"]', 'Tab')
    pg.wait_for_timeout(5000)
    R['tess_2'] = notes(S)[2]['data']; R['cal_2'] = notes(S)[4]['data']
    R['status'] = pg.inner_text('#lsca-status')
    print('RESULTS:', R)
def verify(S, errs):
    bad = []
    if errs: bad.append('page errors %s' % errs)
    if '<5 hours' not in R.get('tess_1', ''): bad.append('test setup: first line not saved')
    if '<3 hours' not in R.get('tess_2', ''):
        bad.append('BUG: "<5" changed to "<3" was never sent (bar says %r); note still %r' % (R.get('status'), R.get('tess_2')[-52:]))
    if 'work.\nAsked' not in R.get('cal_2', '').replace('\r\n', '\n'):
        bad.append('BUG: a new line break was never sent: %r' % R.get('cal_2')[-40:])
    return bad
