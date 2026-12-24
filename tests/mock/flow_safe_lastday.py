# 2.10.0 (24 Dec 2026): flags when the last open day isn't finished, on an ordinary day. Run with TODAY=2026-12-22
# (Tuesday; the last open day is Monday 12/21). Made-up people only.
#   A. Monday has its group but 3 people aren't marked, one of them Demo W. (never counted): the banner says so; Save attendance on today asks with a WAIT
#      first, naming Monday and TODAY.
#   B. Monday's notes aren't written: Check again shows it.
#   C. No group today yet: Make asks with a WAIT first and names TODAY, Tuesday 12/22/2026.
#   D. An older day (Friday 12/18) with no group: no Make button, "Ask Mendy for this day".
#   E. Making Monday's group when LightningStep won't move the date: the box says the group is still on today and to
#      tell Mendy; nothing is marked.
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

def open_box(pg):
    pg.click('#lsca-btn'); pg.wait_for_timeout(800)
    pg.click('#lsca [data-prog="PHP"]'); pg.wait_for_timeout(4000)

def steps(pg):
    pg.on('dialog', lambda d: R['dialogs'].append(d.message))
    # A. Monday: a group, 2 of 4 not marked (Demo W. is one of the 4 and is never counted).
    S['prev'] = {'sess': True, 'marks': {1: 0, 2: 1, 3: 0, 4: 0}, 'written': True}  # 3 unmarked, one of them Demo W.
    load(pg); open_box(pg)
    R['a_text'] = text(pg); R['a_banner'] = text(pg, '#lsca-lastday')
    pg.click('#lsca-all'); pg.wait_for_timeout(400)
    n = len(R['dialogs']); pg.click('#lsca-saveatt'); pg.wait_for_timeout(5000)
    R['a_save_dialog'] = R['dialogs'][n:]
    R['a_marks'] = dict(S['marks'])
    # B. Monday: everyone marked, notes not written. Check again reads it fresh.
    S['prev'] = {'sess': True, 'marks': None, 'written': False}
    pg.click('#lsca-again'); pg.wait_for_timeout(5000)
    R['b_banner'] = text(pg, '#lsca-lastday')
    # C. No group today: Make asks with a WAIT first.
    pg.click('#lsca-x'); pg.wait_for_timeout(500)
    S['nosess'] = True; S['created'] = 0; S['marks'] = {k: 0 for k in S['marks']}
    load(pg); open_box(pg)
    R['c_make_btn'] = bool(pg.query_selector('#lsca-make'))
    n = len(R['dialogs'])
    if R['c_make_btn']: pg.click('#lsca-make'); pg.wait_for_timeout(6000)
    R['c_make_dialog'] = R['dialogs'][n:]; R['c_created'] = S.get('created', 0); R['c_msg'] = text(pg)
    # D. An older day with no group.
    set_day(pg, '2026-12-18'); pg.wait_for_timeout(3500)
    R['d_text'] = text(pg); R['d_makepast'] = bool(pg.query_selector('#lsca-makepast'))
    # E. Monday with no group, and LightningStep refuses the date move.
    pg.click('#lsca-x'); pg.wait_for_timeout(500)
    S['nosess'] = True; S['created'] = 0; S['sdate'] = '2026-12-22'; S['prev'] = {'sess': False}; S['move_mode'] = 'fail'; S['moves'] = []
    S['notes'] = {}; S['marks'] = {k: 0 for k in S['marks']}  # a new group has nobody marked and no notes (case A left notes behind)
    load(pg); open_box(pg)
    set_day(pg, '2026-12-21'); pg.wait_for_timeout(3500)
    R['e_makepast'] = bool(pg.query_selector('#lsca-makepast'))
    if R['e_makepast']: pg.click('#lsca-makepast'); pg.wait_for_timeout(6000)
    R['e_msg'] = text(pg); R['e_created'] = S.get('created', 0); R['e_moves'] = list(S.get('moves', [])); R['e_all_btn'] = bool(pg.query_selector('#lsca-all'))
    S['move_mode'] = ''
    print('RESULTS:', {k: (v[:400] if isinstance(v, str) else v) for k, v in R.items() if k != 'dialogs'})

def verify(S, errs):
    bad = []
    if errs: bad.append('page errors %s' % errs)
    if 'Tuesday 12/22/2026' not in R.get('a_text', '') or 'TODAY' not in R.get('a_text', ''): bad.append('day not shown: %r' % R.get('a_text', '')[:300])
    if "Monday 12/21/2026 isn't finished" not in R.get('a_banner', '') or '2 not marked' not in R.get('a_banner', ''):
        bad.append('A: banner wrong (Demo W. must not count): %r' % R.get('a_banner', ''))
    sd = ' '.join(R.get('a_save_dialog', []))
    if 'WAIT: Monday 12/21/2026' not in sd or 'really for TODAY' not in sd or 'Tuesday 12/22/2026 (TODAY)' not in sd: bad.append('A: save question wrong: %r' % sd[:400])
    if any(v != 1 for v in R.get('a_marks', {}).values()): bad.append('A: marks not saved after OK: %s' % R.get('a_marks'))
    if '3 notes not written' not in R.get('b_banner', ''): bad.append('B: notes not flagged: %r' % R.get('b_banner', ''))
    md = ' '.join(R.get('c_make_dialog', []))
    if not R.get('c_make_btn'): bad.append('C: no Make button')
    if 'WAIT: Monday 12/21/2026' not in md or 'Make the PHP group for TODAY, Tuesday 12/22/2026' not in md: bad.append('C: make question wrong: %r' % md[:400])
    if R.get('c_created') != 1: bad.append('C: made %s groups after OK' % R.get('c_created'))
    if R.get('d_makepast') or 'Ask Mendy for this day' not in R.get('d_text', '') or 'Monday 12/21/2026' not in R.get('d_text', ''): bad.append('D: older day wrong: %r' % R.get('d_text', '')[:400])
    if not R.get('e_makepast'): bad.append("E: no Make Monday's group button")
    if 'still on today' not in R.get('e_msg', '') or 'Tell Mendy' not in R.get('e_msg', ''): bad.append('E: failed move not reported: %r' % R.get('e_msg', '')[:500])
    if R.get('e_created') != 1 or R.get('e_moves') != [(9001, '2026-12-21')]: bad.append('E: created %s moves %s' % (R.get('e_created'), R.get('e_moves')))
    if R.get('e_all_btn'): bad.append('E: Monday shows a group to mark after the failed move')
    return bad
