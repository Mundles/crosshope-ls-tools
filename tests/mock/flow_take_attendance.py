# 2.11.0: Take attendance (Mendy, 28 Dec 2026). Run with BOTH=1 (a PHP group and an IOP group the same day).
# Demo (1) and Tess (2) are IOP; Bea (3) and Cal (4) are PHP. Made-up people only.
#  - Neither group is made yet: one Start button makes both, with one question.
#  - Everyone here, then Tess absent unexcused (No call, no show) and Bea absent excused (Hospital): one Save marks all
#    four in their own groups, and the two absence notes get the line with the reason at once (participation N/A).
#  - A pick not saved yet survives a page change.
#  - The C.A. box doesn't open over it.
#  - Bea comes late: Here, Save: same note, the absence line comes off.
#  - Tess's reason changes on her saved absence: the note follows.
#  - Someone else changes Tess's note after the list loaded: her pick isn't written, theirs is kept.
#  - "Write the PHP notes" opens for C.A. on PHP, step 2.
S = None
ABS = 'Client was absent from group today'
R = {'dialogs': []}
def notes(cid): return [n for n in S['notes'].values() if n['cid'] == cid]
def data(cid): L = notes(cid); return L[0]['data'] if L else None
def nid(cid): return [k for k, n in S['notes'].items() if n['cid'] == cid]
def open_ta(pg):
    pg.click('#lsca-ta-btn'); pg.wait_for_timeout(2500)

def steps(pg):
    pg.on('dialog', lambda d: R['dialogs'].append(d.message))
    S['nosess_p'] = {'PHP', 'IOP'}
    open_ta(pg)
    R['start_text'] = pg.eval_on_selector('#lsca-ta-start', 'e=>e.textContent')
    n0 = len(R['dialogs'])
    pg.click('#lsca-ta-start'); pg.wait_for_timeout(5000)
    R['start_dialogs'] = R['dialogs'][n0:]
    R['created_p'] = dict(S.get('created_p', {}))
    R['after_start_msg'] = pg.eval_on_selector('#lsca-ta-msg', 'e=>e.textContent') if pg.query_selector('#lsca-ta-msg') else ''
    pg.click('#lsca-ta-all'); pg.wait_for_timeout(300)
    pg.click('#lsca-ta button[data-ta="IOP|2|3"]'); pg.wait_for_timeout(300)
    pg.click('#lsca-ta button[data-ta="PHP|3|2"]'); pg.wait_for_timeout(300)
    R['reason_boxes'] = pg.eval_on_selector_all('#lsca-ta [data-ta-reason]', 'es=>es.map(e=>e.dataset.taReason)')
    pg.select_option('#lsca-ta [data-ta-reason="IOP|2"]', 'No call, no show'); pg.wait_for_timeout(300)
    pg.select_option('#lsca-ta [data-ta-reason="PHP|3"]', 'Hospital'); pg.wait_for_timeout(300)
    n1 = len(R['dialogs'])
    pg.click('#lsca-ta-save'); pg.wait_for_timeout(6000)
    R['save_dialogs'] = R['dialogs'][n1:]
    R['marks1'] = dict(S['marks'])
    R['notes1'] = {c: data(c) for c in (1, 2, 3, 4)}
    R['parts1'] = {c: (notes(c)[0]['part'] if notes(c) else None) for c in (2, 3)}
    R['sids1'] = {c: (notes(c)[0].get('sid') if notes(c) else None) for c in (1, 2, 3, 4)}
    R['msg1'] = pg.eval_on_selector('#lsca-ta-msg', 'e=>e.textContent') if pg.query_selector('#lsca-ta-msg') else ''
    R['notes_btns'] = pg.eval_on_selector_all('#lsca-ta [data-ta-notes]', 'es=>es.map(e=>e.dataset.taNotes)')
    # A pick not saved yet survives a page change (Cal absent excused, not saved)
    pg.click('#lsca-ta button[data-ta="PHP|4|2"]'); pg.wait_for_timeout(300)
    pg.reload(); [pg.add_script_tag(content=sc) for sc in SCRIPTS]; pg.wait_for_timeout(2000)
    open_ta(pg)
    R['kept_pick'] = pg.eval_on_selector('#lsca-ta button[data-ta="PHP|4|2"]', 'e=>getComputedStyle(e).color')
    R['kept_count'] = pg.inner_text('#lsca-ta-body')
    pg.click('#lsca-ta button[data-ta="PHP|4|1"]'); pg.wait_for_timeout(300)  # back to Here (as saved): nothing to save
    R['kept_reset'] = pg.query_selector('#lsca-ta-save') is None
    # The C.A. box doesn't open over it
    pg.click('#lsca-btn'); pg.wait_for_timeout(1500)
    R['ca_over'] = pg.query_selector('#lsca') is not None
    # Bea came late: Here, Save
    bea_note = nid(3)
    pg.click('#lsca-ta button[data-ta="PHP|3|1"]'); pg.wait_for_timeout(300)
    pg.click('#lsca-ta-save'); pg.wait_for_timeout(5000)
    R['bea'] = {'mark': S['marks'][3], 'notes': nid(3), 'was': bea_note, 'data': data(3), 'part': notes(3)[0]['part']}
    # Tess's reason changes on her saved absence
    pg.select_option('#lsca-ta [data-ta-reason="IOP|2"]', 'Refused group'); pg.wait_for_timeout(300)
    pg.click('#lsca-ta-save'); pg.wait_for_timeout(4000)
    R['tess_changed'] = data(2)
    # Someone else changes Tess's note after the list loaded: her new pick isn't written
    for n in S['notes'].values():
        if n['cid'] == 2: n['data'] = ABS + ' (unexcused). Reason: Left early.'
    pg.select_option('#lsca-ta [data-ta-reason="IOP|2"]', 'No call, no show'); pg.wait_for_timeout(300)
    pg.click('#lsca-ta-save'); pg.wait_for_timeout(4000)
    R['tess_kept'] = data(2)
    R['msg_stale'] = pg.eval_on_selector('#lsca-ta-msg', 'e=>e.textContent') if pg.query_selector('#lsca-ta-msg') else ''
    R['tess_box_after'] = pg.eval_on_selector('#lsca-ta [data-ta-reason="IOP|2"]', 'e=>e.value')
    # Write the PHP notes -> for C.A., PHP, step 2
    pg.click('#lsca-ta [data-ta-notes="PHP"]'); pg.wait_for_timeout(3500)
    R['ta_closed'] = pg.query_selector('#lsca-ta') is None
    R['ca_head'] = pg.inner_text('#lsca-body')[:200] if pg.query_selector('#lsca-body') else ''
    R['ca_step'] = pg.eval_on_selector('#lsca-steps [data-step="2"]', 'e=>getComputedStyle(e).color') if pg.query_selector('#lsca-steps [data-step="2"]') else ''
    R['mark_calls'] = S.get('mark_calls', [])
    print('R:', {k: v for k, v in R.items() if k not in ('kept_count',)})

def verify(S, errs):
    bad = []
    if errs: bad.append('page errors %s' % errs)
    if 'PHP and IOP groups' not in R.get('start_text', ''): bad.append('Start button text %r' % R.get('start_text'))
    if R.get('created_p') != {'PHP': 1, 'IOP': 1}: bad.append('groups made %s, want one of each' % R.get('created_p'))
    if len([d for d in R.get('start_dialogs', []) if 'Make' in d]) != 1: bad.append('one question for both groups, got %s' % R.get('start_dialogs'))
    if sorted(R.get('reason_boxes', [])) != ['IOP|2', 'PHP|3']: bad.append('reason boxes %s' % R.get('reason_boxes'))
    sd = ' '.join(R.get('save_dialogs', []))
    if 'PHP\nHere: Cal' not in sd or 'IOP\nHere: Demo' not in sd: bad.append('save question %r' % sd)
    if 'Hospital' not in sd or 'No call, no show' not in sd: bad.append('save question has no reasons %r' % sd)
    if R.get('marks1') != {1: 1, 2: 3, 3: 2, 4: 1}: bad.append('marks after save %s' % R.get('marks1'))
    n1 = R.get('notes1', {})
    if n1.get(2) != ABS + ' (unexcused). Reason: No call, no show.': bad.append('Tess note %r' % n1.get(2))
    if n1.get(3) != ABS + ' (excused). Reason: Hospital.': bad.append('Bea note %r' % n1.get(3))
    if n1.get(1) != '' or n1.get(4) != '': bad.append('present notes should stay blank %s' % n1)
    if R.get('parts1') != {2: 'N/A', 3: 'N/A'}: bad.append('participation %s' % R.get('parts1'))
    if R.get('sids1') != {1: 9001, 2: 9001, 3: 9011, 4: 9011}: bad.append('notes in the wrong group %s' % R.get('sids1'))
    if 'Attendance saved' not in R.get('msg1', '') or 'PHP: 1 here, 1 not there' not in R.get('msg1', ''): bad.append('save message %r' % R.get('msg1'))
    if sorted(R.get('notes_btns', [])) != ['IOP', 'PHP']: bad.append('notes buttons %s' % R.get('notes_btns'))
    if R.get('kept_pick') != 'rgb(255, 255, 255)' or '1 to save' not in R.get('kept_count', ''): bad.append('unsaved pick lost on a page change (%s)' % R.get('kept_pick'))
    if not R.get('kept_reset'): bad.append('a pick back to the saved mark still counts as a change')
    if R.get('ca_over'): bad.append('for C.A. opened over Take attendance')
    b = R.get('bea', {})
    if b.get('mark') != 1 or b.get('notes') != b.get('was') or b.get('data') != '' or b.get('part') != '': bad.append('late arrival %s' % b)
    if R.get('tess_changed') != ABS + ' (unexcused). Reason: Refused group.': bad.append('reason change %r' % R.get('tess_changed'))
    if R.get('tess_kept') != ABS + ' (unexcused). Reason: Left early.': bad.append('someone else\'s change overwritten: %r' % R.get('tess_kept'))
    if 'theirs is kept' not in R.get('msg_stale', ''): bad.append('stale message %r' % R.get('msg_stale'))
    if R.get('tess_box_after') != 'Left early': bad.append('box should show theirs after Check: %r' % R.get('tess_box_after'))
    if not R.get('ta_closed') or 'PHP' not in R.get('ca_head', ''): bad.append('Write the PHP notes did not open for C.A. on PHP: %r' % R.get('ca_head'))
    if R.get('ca_step') != 'rgb(255, 255, 255)': bad.append('for C.A. not on step 2')
    if len(R.get('mark_calls', [])) != 5: bad.append('mark calls %s (want 4 then 1)' % R.get('mark_calls'))
    return bad
