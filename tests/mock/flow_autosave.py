# 2.5.7: step 2 saves by itself (run with MANY=1 PROG=PHP for a 19-person PHP day). Made-up people only.
# Each box saves to LightningStep when the C.A. clicks out of it; participation and objectives save at once; closing the
# panel saves what's waiting; the status bar stays in view at the bottom of a long list; nothing is ever signed.
S = None
R = {}

def notes(S): return {n['cid']: n for n in S['notes'].values()}

def steps(pg):
    pg.click('#lsca-btn'); pg.wait_for_timeout(800)
    pg.click('#lsca [data-prog="PHP"]'); pg.wait_for_timeout(1500)
    pg.click('#lsca-who'); pg.wait_for_timeout(300)
    pg.click('#lsca [data-chip="3"]'); pg.wait_for_timeout(300)   # Bea absent
    pg.click('#lsca-saveatt'); pg.wait_for_timeout(5000)
    # Opening step 2 puts the absence line in Bea's note without a click.
    pg.wait_for_timeout(2500)
    R['absent_auto'] = notes(S)[3]['data']
    # Type the group part, then click out of the box: it saves into every present note.
    pg.fill('#lsca-topic', 'TEST topic'); pg.press('#lsca-topic', 'Tab')
    pg.fill('#lsca-summary', 'TEST summary for the group.'); pg.press('#lsca-summary', 'Tab')
    pg.fill('#lsca-group', 'TEST group text. The group did a check-in and practiced one skill together.')
    R['before_blur'] = notes(S)[1]['data']
    pg.press('#lsca-group', 'Tab'); pg.wait_for_timeout(9000)
    R['after_group_blur'] = {c: n['data'][:20] for c, n in notes(S).items()}
    R['status_after_group'] = pg.inner_text('#lsca-status')
    # One patient's line: clicking out saves that note.
    pg.fill('#lsca [data-line="1"]', 'TEST line for Demo.'); pg.press('#lsca [data-line="1"]', 'Tab'); pg.wait_for_timeout(1500)
    R['demo_line'] = notes(S)[1]['data']
    # Participation and an objective save at once.
    pg.select_option('#lsca [data-part="2"]', 'Passive'); pg.wait_for_timeout(1500)
    R['tess_part'] = notes(S)[2]['part']
    pg.check('#lsca [data-obj="4:321"]'); pg.wait_for_timeout(1500)
    R['cal_objs'] = sorted(notes(S)[4]['objs'])
    R['cal_obj_disabled'] = pg.eval_on_selector('#lsca [data-obj="4:321"]', 'e=>e.disabled')
    # Status bar: scroll to the bottom of the long list; it must still be in view.
    pg.eval_on_selector('#lsca', 'e=>{e.scrollTop=e.scrollHeight}'); pg.wait_for_timeout(300)
    R['status_visible'] = pg.evaluate("""()=>{const p=document.getElementById('lsca').getBoundingClientRect(),s=document.getElementById('lsca-status').getBoundingClientRect();return s.top>=p.top-1&&s.bottom<=p.bottom+1}""")
    R['status_text'] = pg.inner_text('#lsca-status')
    # Typing with no click out, then closing the panel: it saves before it closes.
    pg.fill('#lsca [data-line="19"]', 'TEST line typed then panel closed.')
    pg.click('#lsca-x'); pg.wait_for_timeout(4000)
    R['closed'] = pg.query_selector('#lsca') is None
    R['pat19'] = notes(S)[19]['data']
    # Reopen: the boxes show what was saved, and a missing group text warning shows by the button (not just at the top).
    pg.click('#lsca-btn'); pg.wait_for_timeout(1500)
    pg.click('#lsca-steps [data-step="2"]'); pg.wait_for_timeout(6000)
    R['reopen_group'] = pg.eval_on_selector('#lsca-group', 'e=>e.value')[:20]
    pg.fill('#lsca-group', 'short'); pg.eval_on_selector('#lsca', 'e=>{e.scrollTop=e.scrollHeight}')
    pg.click('#lsca-savenotes'); pg.wait_for_timeout(5000)
    R['near_msg'] = pg.inner_text('#lsca-msg-near') if pg.query_selector('#lsca-msg-near') else ''
    R['near_visible'] = pg.evaluate("""()=>{const n=document.getElementById('lsca-msg-near');if(!n)return false;const p=document.getElementById('lsca').getBoundingClientRect(),r=n.getBoundingClientRect();return r.top>=p.top&&r.bottom<=p.bottom}""")
    print('RESULTS:', R)

def verify(S, errs):
    bad = []
    by = notes(S)
    if errs: bad.append('page errors %s' % errs)
    if not R.get('absent_auto', '').startswith('Client was absent'): bad.append('absent note not filled by itself: %r' % R.get('absent_auto'))
    if R.get('before_blur'): bad.append('saved before clicking out (while typing)')
    if any(not v.startswith('TEST group text') for c, v in R['after_group_blur'].items() if c != 3): bad.append('group text not in every present note after click-out: %s' % R['after_group_blur'])
    if 'Individual participation and response: TEST line for Demo.' not in R.get('demo_line', ''): bad.append('Demo line not saved on click-out')
    if R.get('tess_part') != 'Passive': bad.append('participation not saved at once: %r' % R.get('tess_part'))
    if R.get('cal_objs') != [321]: bad.append('objective not saved at once: %s' % R.get('cal_objs'))
    if not R.get('cal_obj_disabled'): bad.append('saved objective can still be ticked again')
    if not R.get('status_visible'): bad.append('status bar not in view at the bottom of the list')
    if 'Saved to LightningStep' not in R.get('status_text', ''): bad.append('status not saved: %r' % R.get('status_text'))
    if not R.get('closed'): bad.append('panel did not close')
    if 'TEST line typed then panel closed.' not in R.get('pat19', ''): bad.append('closing did not save the waiting line')
    if not R.get('reopen_group', '').startswith('TEST group text'): bad.append('reopen lost the group text')
    if 'Write the group note' not in R.get('near_msg', '') or not R.get('near_visible'): bad.append('warning not shown by the button: %r' % R.get('near_msg'))
    if any(n['signed'] for n in by.values()): bad.append('a note was signed')
    if by[3]['part'] != 'N/A': bad.append('absent note participation %r' % by[3]['part'])
    return bad
