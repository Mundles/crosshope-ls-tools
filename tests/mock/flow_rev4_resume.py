# 2.5.12 review of 2.5.11: when the C.A. box reopens by itself after a page change. Run with MANY=1 PROG=PHP.
# Never the next morning on yesterday's day, never in a pop-up or copied tab, never under another login; a past day she
# chose today does come back; a saved step 2 with no attendance goes through "Save attendance first"; the date picker
# always reaches today; the C.A. button never closes the box it just reopened. Made-up people only.
import json
from datetime import date, timedelta
S = None
R = {}

def load(pg, path='/home', wait=3200):
    pg.goto('https://chtc.lightningstep.com' + path); pg.wait_for_timeout(500)
    for sc in SCRIPTS: pg.add_script_tag(content=sc)
    pg.wait_for_timeout(wait)

def setrec(pg, rec):
    pg.evaluate("r => { if (!window.name) window.name = 'lsca-test1'; r.tab = window.name; sessionStorage.setItem('lsca-panel', JSON.stringify(r)); }", rec)

def steps(pg):
    from run_mock import TODAY
    y = (date.fromisoformat(TODAY) - timedelta(days=1)).isoformat()
    now = pg.evaluate('Date.now()')
    # A. Yesterday's place, last touched 10 hours ago (a tab left open overnight).
    load(pg)
    setrec(pg, {'date': y, 'program': 'PHP', 'step': 3, 'at': now - 10 * 3600 * 1000, 'day': y, 'uid': '218'})
    load(pg)
    R['A_popped'] = bool(pg.query_selector('#lsca'))
    pg.click('#lsca-btn'); pg.wait_for_timeout(2500)
    R['A_date'] = pg.eval_on_selector('#lsca-date', 'e=>e.value'); R['A_max'] = pg.eval_on_selector('#lsca-date', 'e=>e.max')
    R['A_step1'] = not pg.query_selector('#lsca-group')
    pg.click('#lsca-x'); pg.wait_for_timeout(1500)
    # B. Today's place, but someone else is signed in on this tab now.
    setrec(pg, {'date': TODAY, 'program': 'PHP', 'step': 1, 'at': now, 'day': TODAY, 'uid': '218'})
    S['uid'] = '92'
    load(pg)
    R['B_popped'] = bool(pg.query_selector('#lsca'))
    S['uid'] = '218'
    # C. A pop-up gets a copy of this tab's sessionStorage: no box there.
    setrec(pg, {'date': TODAY, 'program': 'PHP', 'step': 1, 'at': now, 'day': TODAY, 'uid': '218'})
    with pg.context.expect_page() as pop:
        pg.evaluate("window.open('about:blank', '_blank')")
    w = pop.value
    R['C_copied'] = bool(w.evaluate("sessionStorage.getItem('lsca-panel')"))
    w.goto('https://chtc.lightningstep.com/home'); w.wait_for_timeout(500)
    for sc in SCRIPTS: w.add_script_tag(content=sc)
    w.wait_for_timeout(3200)
    R['C_popped'] = bool(w.query_selector('#lsca'))
    w.close()
    # D. A past day she chose today comes back after a page change.
    load(pg)
    if pg.query_selector('#lsca'): pg.click('#lsca-x'); pg.wait_for_timeout(1500)
    pg.evaluate("sessionStorage.removeItem('lsca-panel')")
    pg.click('#lsca-btn'); pg.wait_for_timeout(2000)
    pg.click('#lsca [data-prog="PHP"]'); pg.wait_for_timeout(1500)
    pg.eval_on_selector('#lsca-date', "(e, v) => { e.value = v; e.dispatchEvent(new Event('change', {bubbles: true})); }", y)
    pg.wait_for_timeout(2000)
    rec = json.loads(pg.evaluate("sessionStorage.getItem('lsca-panel')") or '{}')
    R['D_rec_day'] = rec.get('day'); R['D_rec_date'] = rec.get('date')
    load(pg)
    R['D_popped'] = bool(pg.query_selector('#lsca'))
    R['D_date'] = pg.eval_on_selector('#lsca-date', 'e=>e.value') if R['D_popped'] else ''
    R['D_max'] = pg.eval_on_selector('#lsca-date', 'e=>e.max') if R['D_popped'] else ''
    # E. A saved step 2 for today with nobody marked: back on step 1 with "Save attendance first".
    rec = json.loads(pg.evaluate("sessionStorage.getItem('lsca-panel')") or '{}')
    rec.update({'date': TODAY, 'step': 2}); pg.evaluate("r => sessionStorage.setItem('lsca-panel', JSON.stringify(r))", rec)
    load(pg, wait=4500)
    R['E_popped'] = bool(pg.query_selector('#lsca'))
    R['E_text'] = pg.inner_text('#lsca')[:600] if R['E_popped'] else ''
    R['E_step2'] = bool(pg.query_selector('#lsca-group'))
    # F. She clicks "for C.A." just as the box reopens by itself: it stays open.
    pg.goto('https://chtc.lightningstep.com/home'); pg.wait_for_timeout(500)
    for sc in SCRIPTS: pg.add_script_tag(content=sc)
    pg.wait_for_timeout(1700)
    R['F_open_before_click'] = bool(pg.query_selector('#lsca'))
    pg.click('#lsca-btn'); pg.wait_for_timeout(1500)
    R['F_open_after_click'] = bool(pg.query_selector('#lsca'))
    pg.click('#lsca-btn'); pg.wait_for_timeout(1500)
    R['F_open_after_2nd'] = bool(pg.query_selector('#lsca'))
    R['F_rec_kept'] = bool(pg.evaluate("sessionStorage.getItem('lsca-panel')"))
    R['today'] = TODAY; R['y'] = y
    print('RESULTS:', {k: (v[:200] if isinstance(v, str) else v) for k, v in R.items()})

def verify(S, errs):
    bad = []
    if errs: bad.append('page errors %s' % errs)
    t, y = R.get('today'), R.get('y')
    if R.get('A_popped'): bad.append("A: the box reopened by itself on yesterday's place")
    if R.get('A_date') != t or not R.get('A_step1'): bad.append('A: the button opened %s (step 1: %s), want today step 1' % (R.get('A_date'), R.get('A_step1')))
    if R.get('A_max') != t: bad.append('A: date picker max %s, want today %s' % (R.get('A_max'), t))
    if R.get('B_popped'): bad.append('B: the box reopened under another login')
    if not R.get('C_copied'): bad.append('C: test setup, the pop-up did not get a copy of sessionStorage')
    if R.get('C_popped'): bad.append('C: the box opened by itself in a pop-up tab')
    if R.get('D_rec_day') != t or R.get('D_rec_date') != y: bad.append('D: place saved as %s/%s' % (R.get('D_rec_date'), R.get('D_rec_day')))
    if not R.get('D_popped') or R.get('D_date') != y: bad.append('D: a past day chosen today did not come back (%s, %s)' % (R.get('D_popped'), R.get('D_date')))
    if R.get('D_max') != t: bad.append('D: restored on a past day, the date picker max is %s, want today' % R.get('D_max'))
    if not R.get('E_popped'): bad.append('E: the box did not reopen')
    if R.get('E_step2') or 'Save attendance first' not in R.get('E_text', ''): bad.append('E: step 2 restored with no attendance: %r' % R.get('E_text', '')[:200])
    if not R.get('F_open_before_click'): bad.append('F: test setup, the box had not reopened at 1.7 s')
    if not R.get('F_open_after_click') or not R.get('F_open_after_2nd') or not R.get('F_rec_kept'): bad.append('F: the C.A. button closed the box or lost her place')
    return bad
