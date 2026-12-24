# 2.10.0 (24 Dec 2026): Wednesday's attendance went on a group made on Christmas Eve. Run with TODAY=2026-12-24
# (a clinic holiday; the last open day is Wednesday 12/23). Made-up people only.
#   - On a closed day the box says so (TODAY badge, "Clinic closed: Christmas Eve"), has no Make button, and Make in
#     Connie's Group attendance is refused too. Nothing is made.
#   - The last open day (Wednesday, no group) shows as not finished, with a button that goes there.
#   - On Wednesday the box offers to make Wednesday's group: it is made the way LightningStep's own page does it
#     (create, then the date box moves it to Wednesday), and marks and notes then land on Wednesday.
#   - Back on today, Wednesday shows its notes as not written.
S = None
R = {'dialogs': []}

def load(pg):
    pg.goto('https://chtc.lightningstep.com/home'); pg.wait_for_timeout(600)
    pg.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('lsca-')).forEach(k=>localStorage.removeItem(k)); Object.keys(sessionStorage).forEach(k=>sessionStorage.removeItem(k))")
    for sc in SCRIPTS: pg.add_script_tag(content=sc)
    pg.wait_for_timeout(2000)

def text(pg, sel='#lsca'):
    return pg.inner_text(sel) if pg.query_selector(sel) else ''

def set_day(pg, d):
    pg.evaluate("(v)=>{const e=document.getElementById('lsca-date'); e.value=v; e.dispatchEvent(new Event('change'))}", d)

def steps(pg):
    pg.on('dialog', lambda d: R['dialogs'].append(d.message))
    S['nosess'] = True; S['created'] = 0; S['prev'] = {'sess': False}
    load(pg)
    pg.click('#lsca-btn'); pg.wait_for_timeout(800)
    pg.click('#lsca [data-prog="PHP"]'); pg.wait_for_timeout(4000)
    R['today_text'] = text(pg)
    R['today_make_btn'] = bool(pg.query_selector('#lsca-make'))
    R['banner'] = text(pg, '#lsca-lastday')
    # Connie's own Group attendance (LS Forms only): Make is refused on a closed day as well.
    R['has_ga'] = bool(pg.query_selector('#lsga-btn'))
    if R['has_ga']:
        pg.click('#lsca-x'); pg.wait_for_timeout(800)
        pg.click('#lsga-btn'); pg.wait_for_timeout(800)
        pg.click('#lsga [data-prog="PHP"]'); pg.wait_for_timeout(2000)
        if pg.query_selector('#lsga-make'): pg.click('#lsga-make'); pg.wait_for_timeout(2500)
        R['ga_msg'] = text(pg, '#lsga')
        pg.click('#lsga-x') if pg.query_selector('#lsga-x') else None
        pg.wait_for_timeout(500)
        pg.click('#lsca-btn'); pg.wait_for_timeout(800)
        pg.click('#lsca [data-prog="PHP"]'); pg.wait_for_timeout(4000)
    R['created_on_holiday'] = S.get('created', 0)
    # The banner's button goes to Wednesday.
    pg.click('#lsca-golast'); pg.wait_for_timeout(3000)
    R['day_after_go'] = pg.eval_on_selector('#lsca-date', 'e => e.value')
    R['wed_text'] = text(pg)
    R['makepast_btn'] = bool(pg.query_selector('#lsca-makepast'))
    n0 = len(R['dialogs'])
    if R['makepast_btn']: pg.click('#lsca-makepast'); pg.wait_for_timeout(6000)
    R['make_dialog'] = R['dialogs'][n0:]
    R['after_make'] = text(pg)
    R['created'] = S.get('created', 0); R['moves'] = list(S.get('moves', [])); R['sdate'] = S['sdate']
    # Everyone here on Wednesday, then Save attendance: the question names Wednesday and has no WAIT.
    if pg.query_selector('#lsca-all'):
        pg.click('#lsca-all'); pg.wait_for_timeout(400)
        n1 = len(R['dialogs'])
        pg.click('#lsca-saveatt'); pg.wait_for_timeout(5000)
        R['save_dialog'] = R['dialogs'][n1:]
    R['marks'] = dict(S['marks']); R['notes'] = len([n for n in S['notes'].values() if not n.get('eie')])
    # Back to today: Wednesday now has its group and marks, but the notes aren't written.
    set_day(pg, '2026-12-24'); pg.wait_for_timeout(6000)
    R['banner_after'] = text(pg, '#lsca-lastday')
    print('RESULTS:', {k: (v[:300] if isinstance(v, str) else v) for k, v in R.items()})

def verify(S, errs):
    bad = []
    if errs: bad.append('page errors %s' % errs)
    t = R.get('today_text', '')
    if 'TODAY' not in t or 'Clinic closed: Christmas Eve' not in t: bad.append('today badge or closed badge missing: %r' % t[:300])
    if 'closed today (Christmas Eve)' not in t: bad.append('no closed-today line: %r' % t[:300])
    if R.get('today_make_btn'): bad.append('Make button shown on a closed day')
    if "Wednesday 12/23/2026 isn't finished" not in R.get('banner', '') or 'no group in LightningStep' not in R.get('banner', ''):
        bad.append('last-day banner wrong: %r' % R.get('banner', ''))
    if R.get('has_ga') and 'closed today' not in R.get('ga_msg', ''): bad.append('Group attendance Make not refused on a closed day: %r' % R.get('ga_msg', '')[:300])
    if R.get('created_on_holiday') != 0: bad.append('a group was made on the holiday (%s)' % R.get('created_on_holiday'))
    if R.get('day_after_go') != '2026-12-23': bad.append('Go to Wednesday went to %r' % R.get('day_after_go'))
    if 'PAST DAY' not in R.get('wed_text', ''): bad.append('no PAST DAY badge on Wednesday: %r' % R.get('wed_text', '')[:300])
    if not R.get('makepast_btn'): bad.append("no Make Wednesday's group button")
    md = ' '.join(R.get('make_dialog', []))
    if 'WEDNESDAY 12/23/2026, a past day' not in md: bad.append('make question wrong: %r' % md[:300])
    if R.get('created') != 1 or R.get('moves') != [(9001, '2026-12-23')] or R.get('sdate') != '2026-12-23':
        bad.append('not made and moved once to Wednesday: created %s moves %s date %s' % (R.get('created'), R.get('moves'), R.get('sdate')))
    if "Wednesday 12/23/2026's PHP group is made" not in R.get('after_make', ''): bad.append('no made message: %r' % R.get('after_make', '')[:400])
    sd = ' '.join(R.get('save_dialog', []))
    if 'Wednesday 12/23/2026' not in sd or 'WAIT' in sd or 'TODAY' in sd: bad.append('save question wrong: %r' % sd[:300])
    if any(v != 1 for v in R.get('marks', {}).values()): bad.append('not everyone marked: %s' % R.get('marks'))
    if R.get('notes') != len(R.get('marks', {})): bad.append('notes made: %s' % R.get('notes'))
    if 'notes not written' not in R.get('banner_after', ''): bad.append('back on today, Wednesday notes not flagged: %r' % R.get('banner_after', ''))
    return bad
