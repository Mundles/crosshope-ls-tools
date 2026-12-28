# 2.11.0 review fixes (BOTH=1). Made-up people only. Demo (1) and Tess (2) are IOP; Bea (3) and Cal (4) are PHP.
#  - A kept pick (Tess absent, No call, no show) and someone else marks Tess Here before Save: Check again drops her pick
#    and says so; Save never sends it.
#  - A reason pick, then someone else changes the absence note, then Check again: her pick goes, theirs shows.
#  - Bea is also on the IOP census today (moving): "On the PHP and IOP census today", no buttons, Everyone here skips her.
#  - Cal absent with a signed absence note comes late: Here is refused (signed), the mark stays.
#  - Demo absent whose note has the group writing: a reason pick is refused once and dropped (nothing left to save).
S = None
ABS = 'Client was absent from group today'
R = {}
def note_of(cid): return [n for n in S['notes'].values() if n['cid'] == cid][0]
def add_note(cid, mark, data, signed=False):
    S['marks'][cid] = mark
    S['notes'][S['next_note']] = {'cid': cid, 'data': data, 'part': 'N/A', 'topic': 'IOP', 'signed': signed, 'objs': set(), 'sid': 9011 if cid in (3, 4) else 9001, 'svc': '0' if cid in (3, 4) else '20'}
    S['next_note'] += 1
def body(pg): return pg.inner_text('#lsca-ta-body')
def again(pg): pg.click('#lsca-ta-again'); pg.wait_for_timeout(2500)
def steps(pg):
    S['both_cids'] = {3}
    add_note(4, 2, ABS + ' (excused). Reason: Hospital.', signed=True)
    add_note(1, 2, 'Group topic text. Individual participation and response: engaged.')
    pg.click('#lsca-ta-btn'); pg.wait_for_timeout(3000)
    b = body(pg)
    R['bea_both'] = 'On the PHP and IOP census today' in b
    R['bea_buttons'] = len(pg.query_selector_all('#lsca-ta button[data-ta^="PHP|3|"]'))
    pg.click('#lsca-ta-all'); pg.wait_for_timeout(300)
    R['all_count'] = (pg.inner_text('#lsca-ta-body').split(' to save')[0].split('\n')[-1])
    # Tess absent, No call, no show (kept, not saved); someone else marks her Here
    pg.click('#lsca-ta button[data-ta="IOP|2|3"]'); pg.wait_for_timeout(300)
    pg.select_option('#lsca-ta [data-ta-reason="IOP|2"]', 'No call, no show'); pg.wait_for_timeout(300)
    S['marks'][2] = 1
    S['notes'][S['next_note']] = {'cid': 2, 'data': '', 'part': '', 'topic': 'IOP', 'signed': False, 'objs': set(), 'sid': 9001, 'svc': '20'}; S['next_note'] += 1
    again(pg)
    R['tess_msg'] = pg.eval_on_selector('#lsca-ta-msg', 'e=>e.textContent') if pg.query_selector('#lsca-ta-msg') else ''
    R['tess_btn_here_on'] = pg.eval_on_selector('#lsca-ta button[data-ta="IOP|2|1"]', 'e=>getComputedStyle(e).color')
    # Cal (signed absence note) comes late: Here
    pg.click('#lsca-ta button[data-ta="PHP|4|1"]'); pg.wait_for_timeout(300)
    calls0 = len(S.get('mark_calls', []))
    pg.click('#lsca-ta-save'); pg.wait_for_timeout(5000)
    R['cal'] = {'mark': S['marks'][4], 'data': note_of(4)['data']}
    R['cal_msg'] = pg.eval_on_selector('#lsca-ta-msg', 'e=>e.textContent') if pg.query_selector('#lsca-ta-msg') else ''
    R['tess_mark_after'] = S['marks'][2]
    R['cal_calls'] = [c for c in S.get('mark_calls', [])[calls0:] if c[0] == 4]
    # Demo: note has the group writing; a reason pick is refused once and dropped
    pg.select_option('#lsca-ta [data-ta-reason="IOP|1"]', 'Hospital'); pg.wait_for_timeout(300)
    pg.click('#lsca-ta-save'); pg.wait_for_timeout(4000)
    R['demo_note'] = note_of(1)['data']
    R['demo_msg'] = pg.eval_on_selector('#lsca-ta-msg', 'e=>e.textContent') if pg.query_selector('#lsca-ta-msg') else ''
    R['demo_left'] = pg.query_selector('#lsca-ta-save') is not None
    # A reason pick, then someone else changes the note, then Check again: her pick goes
    for n in S['notes'].values():
        if n['cid'] == 2: n['data'] = ABS + ' (unexcused).'; n['part'] = 'N/A'
    S['marks'][2] = 3
    again(pg)
    pg.select_option('#lsca-ta [data-ta-reason="IOP|2"]', 'Refused group'); pg.wait_for_timeout(300)
    for n in S['notes'].values():
        if n['cid'] == 2: n['data'] = ABS + ' (unexcused). Reason: Left early.'
    again(pg)
    R['tess_box'] = pg.eval_on_selector('#lsca-ta [data-ta-reason="IOP|2"]', 'e=>e.value')
    R['tess_msg2'] = pg.eval_on_selector('#lsca-ta-msg', 'e=>e.textContent') if pg.query_selector('#lsca-ta-msg') else ''
    R['save_left'] = pg.query_selector('#lsca-ta-save') is not None
    R['bea_calls'] = [c for c in S.get('mark_calls', []) if c[0] == 3]
    # Second review: her mark takes but LightningStep's answer times out (504): the note still gets the line, and it is
    # never called someone else's change.
    S['mark_504'] = {2}
    pg.click('#lsca-ta button[data-ta="IOP|2|2"]'); pg.wait_for_timeout(300)
    pg.select_option('#lsca-ta [data-ta-reason="IOP|2"]', 'Transportation'); pg.wait_for_timeout(300)
    pg.click('#lsca-ta-save'); pg.wait_for_timeout(5000)
    S['mark_504'] = set()
    R['t504'] = {'mark': S['marks'][2], 'data': note_of(2)['data'], 'msg': pg.eval_on_selector('#lsca-ta-msg', 'e=>e.textContent') if pg.query_selector('#lsca-ta-msg') else ''}
    again(pg)
    R['t504_after'] = pg.eval_on_selector('#lsca-ta-msg', 'e=>e.textContent') if pg.query_selector('#lsca-ta-msg') else ''
    print('R:', R)

def verify(S, errs):
    bad = []
    if errs: bad.append('page errors %s' % errs)
    if not R.get('bea_both') or R.get('bea_buttons'): bad.append('someone on both lists can be marked (%s, %s buttons)' % (R.get('bea_both'), R.get('bea_buttons')))
    if R.get('bea_calls'): bad.append('Bea was marked: %s' % R.get('bea_calls'))
    if 'Changed by someone else since you picked: Tess A. Their' not in R.get('tess_msg', ''): bad.append('kept pick not dropped after someone else marked Tess: %r' % R.get('tess_msg'))
    if R.get('tess_mark_after') != 1: bad.append('Tess re-marked over someone else: %s' % R.get('tess_mark_after'))
    if R.get('cal', {}).get('mark') != 2 or R.get('cal_calls'): bad.append('Cal marked over a signed note: %s %s' % (R.get('cal'), R.get('cal_calls')))
    if 'note is signed' not in R.get('cal_msg', ''): bad.append('signed message %r' % R.get('cal_msg'))
    if not R.get('demo_note', '').startswith('Group topic text'): bad.append('Demo group writing overwritten: %r' % R.get('demo_note'))
    if 'already has the group note' not in R.get('demo_msg', ''): bad.append('Demo message %r' % R.get('demo_msg'))
    if R.get('demo_left'): bad.append('a refused reason pick is still waiting to save')
    if R.get('tess_box') != 'Left early' or 'Changed by someone else since you picked: Tess A. Their' not in R.get('tess_msg2', ''): bad.append('reason pick kept over their change: %r %r' % (R.get('tess_box'), R.get('tess_msg2')))
    if R.get('save_left'): bad.append('something still to save at the end')
    x = R.get('t504', {})
    if x.get('mark') != 2 or x.get('data') != ABS + ' (excused). Reason: Transportation.': bad.append('a mark that took with a 504 answer: %s' % x)
    if 'Changed by someone else' in x.get('msg', '') + R.get('t504_after', ''): bad.append('her own mark called someone else\'s change: %r %r' % (x.get('msg'), R.get('t504_after')))
    return bad
