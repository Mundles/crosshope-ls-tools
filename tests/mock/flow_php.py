# PHP day: real PHP notes store service_id 0; the panel must not refuse them (bug found 8 Dec, fixed 2.5.3).
# Absent -> Here and Here -> Absent after notes were written. Made-up people only.
S = None
def t(pg): return pg.inner_text('#lsca-body')
def steps(pg):
    pg.click('#lsca-btn'); pg.wait_for_timeout(800)
    pg.click('#lsca [data-prog="PHP"]'); pg.wait_for_timeout(1500)
    pg.click('#lsca-who'); pg.wait_for_timeout(300)
    pg.click('#lsca [data-chip="1"]'); pg.wait_for_timeout(300)   # Demo absent
    pg.click('#lsca-saveatt'); pg.wait_for_timeout(3500)
    pg.fill('#lsca-topic', 'TEST topic')
    pg.fill('#lsca-summary', 'TEST summary for the group.')
    pg.fill('#lsca-group', 'TEST group text. The group did a check-in and practiced one skill together.')
    pg.check('#lsca-dayok')
    for c in ('2', '3', '4'): pg.fill('#lsca [data-line="%s"]' % c, 'TEST line %s.' % c)
    pg.check('#lsca [data-obj="4:321"]')
    pg.click('#lsca-savenotes'); pg.wait_for_timeout(4000)
    print('CAL OBJS AFTER FIRST SAVE:', [sorted(n['objs']) for n in S['notes'].values() if n['cid'] == 4])
    print('AFTER FIRST SAVE:', {n['cid']: (n['data'][:45], n['part']) for n in S['notes'].values()})
    # Fix the mistake: Demo was here, Cal was not.
    pg.click('#lsca-steps [data-step="1"]'); pg.wait_for_timeout(600)
    pg.click('#lsca button[data-cid="1"][data-t="1"]'); pg.click('#lsca button[data-cid="4"][data-t="2"]'); pg.wait_for_timeout(300)
    pg.click('#lsca-saveatt'); pg.wait_for_timeout(4000)
    body = t(pg)
    print('STEP2 says-absent shown:', 'still says absent' in body)
    print('STEP2 Cal line:', [l for l in body.split('\n') if 'Cal' in l])
    print('Demo participation preset:', pg.eval_on_selector('#lsca [data-part="1"]', 'e=>e.value'))
    print('replace boxes:', pg.eval_on_selector_all('#lsca [data-replace]', 'es=>es.map(e=>e.dataset.replace+":"+e.checked)'))
    pg.fill('#lsca [data-line="1"]', 'TEST line 1 after the fix.')
    pg.click('#lsca-savenotes'); pg.wait_for_timeout(4000)
    print('MSG:', pg.inner_text('#lsca-msg') if pg.query_selector('#lsca-msg') else '')
    print('CAL OBJS AFTER FIX (want []):', [sorted(n['objs']) for n in S['notes'].values() if n['cid'] == 4])
    print('AFTER FIX:', {n['cid']: (n['data'][:60].replace('\n', ' '), n['part']) for n in S['notes'].values()})
    # Review & sign flags on a mismatch: none expected now.
    pg.click('#lsca-x'); pg.wait_for_timeout(300)

def verify(S, errs):
    bad = []
    by = {n['cid']: n for n in S['notes'].values()}
    if errs: bad.append('page errors %s' % errs)
    if not by[4]['data'].startswith('Client was absent from group today') or by[4]['part'] != 'N/A': bad.append('Cal not the absence line')
    if by[4]['objs']: bad.append('Cal kept objectives %s' % sorted(by[4]['objs']))
    if 'Individual participation and response: TEST line 1 after the fix.' not in by[1]['data']: bad.append('Demo not rewritten after the fix')
    # Every save must send the note's stored service back unchanged (PHP 0, IOP 20). Real PHP and IOP note forms
    # carry service_id as a hidden field and the same 26 fields (checked on notes 6263, 6294, 6176, 8 Dec).
    want = '0'  # run with PROG=PHP (flow_switch checks IOP's 20)
    sent = sorted({v for n in S['notes'].values() for v in n.get('posted_svc', [])})
    if not sent: bad.append('no note saves seen')
    elif sent != [want]: bad.append('note saves sent service %s, want only %s' % (sent, want))
    return bad
