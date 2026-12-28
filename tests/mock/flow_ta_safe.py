# 2.11.0 Take attendance safeguards (BOTH=1). Made-up people only.
#  - Two PHP groups today: PHP is locked (nothing to mark there), IOP still works.
#  - Someone else marks a person between her list loading and Save: that person is left alone, the rest are saved.
#  - With LS Forms and C.A. Tools both installed: one Take attendance button.
#  - On a clinic holiday (TODAY=2026-12-24 run): no Start button, it says the clinic is closed.
import os
S = None
R = {}
def steps(pg):
    R['buttons'] = len(pg.query_selector_all('#lsca-ta-btn'))
    if os.environ.get('TODAY') == '2026-12-24':
        S['nosess_p'] = {'PHP', 'IOP'}
        pg.click('#lsca-ta-btn'); pg.wait_for_timeout(2500)
        R['closed_text'] = pg.inner_text('#lsca-ta-body')
        R['start'] = pg.query_selector('#lsca-ta-start') is not None
        print('R:', R); return
    S['extra_p'] = ['PHP']
    pg.click('#lsca-ta-btn'); pg.wait_for_timeout(2500)
    R['body'] = pg.inner_text('#lsca-ta-body')
    R['php_buttons'] = len(pg.query_selector_all('#lsca-ta button[data-ta^="PHP|"]'))
    pg.click('#lsca-ta-all'); pg.wait_for_timeout(300)
    # someone else marks Demo absent excused meanwhile
    S['marks'][1] = 2
    S['notes'][S['next_note']] = {'cid': 1, 'data': '', 'part': '', 'topic': 'IOP', 'signed': False, 'objs': set(), 'sid': 9001, 'svc': '20'}; S['next_note'] += 1
    pg.click('#lsca-ta-save'); pg.wait_for_timeout(5000)
    R['marks'] = dict(S['marks'])
    R['msg'] = pg.eval_on_selector('#lsca-ta-msg', 'e=>e.textContent') if pg.query_selector('#lsca-ta-msg') else ''
    R['calls'] = S.get('mark_calls', [])
    print('R:', R)

def verify(S, errs):
    bad = []
    if errs: bad.append('page errors %s' % errs)
    if R.get('buttons') != 1: bad.append('%s Take attendance buttons' % R.get('buttons'))
    if os.environ.get('TODAY') == '2026-12-24':
        if R.get('start'): bad.append('Start offered on a closed day')
        if 'clinic is closed today' not in R.get('closed_text', ''): bad.append('closed day text %r' % R.get('closed_text', '')[:300])
        return bad
    if 'There are 2 PHP groups today. PHP is locked.' not in R.get('body', ''): bad.append('PHP not locked: %r' % R.get('body', '')[:400])
    if R.get('php_buttons'): bad.append('PHP rows can be marked while locked')
    if R.get('marks', {}).get(1) != 2 or R.get('marks', {}).get(2) != 1: bad.append('marks %s (Demo must stay theirs, Tess Here)' % R.get('marks'))
    if R.get('marks', {}).get(3) or R.get('marks', {}).get(4): bad.append('PHP marked while locked %s' % R.get('marks'))
    if 'marked by someone else meanwhile' not in R.get('msg', ''): bad.append('message %r' % R.get('msg'))
    if R.get('calls') != [(2, 1)]: bad.append('mark calls %s' % R.get('calls'))
    return bad
