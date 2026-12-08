# Notes that already have text: own-shape notes come back into the boxes; hand-written text is shown and kept;
# a note set up as PHP inside the IOP group is refused. Made-up people only.
S = None
def steps(pg):
    pg.click('#lsca-btn'); pg.wait_for_timeout(800)
    pg.click('#lsca [data-prog="IOP"]'); pg.wait_for_timeout(1500)
    pg.click('#lsca-all'); pg.wait_for_timeout(300)
    pg.click('#lsca-saveatt'); pg.wait_for_timeout(3500)
    pg.fill('#lsca-topic', 'TEST topic')
    pg.fill('#lsca-group', 'TEST group text. The group did a check-in and practiced one skill together.')
    pg.check('#lsca-dayok')
    for c in ('1', '2', '3', '4'): pg.fill('#lsca [data-line="%s"]' % c, 'TEST line %s.' % c)
    pg.click('#lsca-savenotes'); pg.wait_for_timeout(4000)
    # Someone edits Bea's note by hand in LightningStep; Cal's note gets set up as PHP.
    for n in S['notes'].values():
        if n['cid'] == 3: n['data'] = 'Hand-written TEST note by the clinician.'
        if n['cid'] == 4: n['svc'] = '219'
    # A new browser session: the draft is gone, so the boxes must come from the notes.
    pg.evaluate("sessionStorage.clear()")
    pg.click('#lsca-x'); pg.wait_for_timeout(300)
    pg.click('#lsca-btn'); pg.wait_for_timeout(1500)
    pg.click('#lsca-steps [data-step="2"]'); pg.wait_for_timeout(2500)
    body = pg.inner_text('#lsca-body')
    print('group box:', repr(pg.input_value('#lsca-group')))
    print('line boxes:', {c: pg.input_value('#lsca [data-line="%s"]' % c) for c in ('1', '2') })
    print('Bea box present:', bool(pg.query_selector('#lsca [data-line="3"]')), '| preview shown:', 'Hand-written TEST note' in body)
    print('Cal refused:', [l for l in body.split('\n') if 'Cal' in l])
    print('already-written labels:', body.count('Already written'))
    pg.fill('#lsca-group', 'TEST group text, edited. The group did a check-in and practiced one skill together.')
    pg.fill('#lsca [data-line="2"]', 'TEST line 2, edited.')
    pg.check('#lsca-dayok')
    pg.click('#lsca-savenotes'); pg.wait_for_timeout(4000)
    print('MSG:', pg.inner_text('#lsca-msg') if pg.query_selector('#lsca-msg') else '')
    for n in S['notes'].values(): print(' ', n['cid'], n.get('svc', '20'), repr(n['data'][:90]))

def verify(S, errs):
    bad = []
    by = {n['cid']: n for n in S['notes'].values()}
    if errs: bad.append('page errors %s' % errs)
    if 'edited' in by[4]['data']: bad.append('the PHP-service note in the IOP group was changed')
    if by[3]['data'] != 'Hand-written TEST note by the clinician.': bad.append('hand-written note was not kept')
    if 'edited' not in by[1]['data'] or 'TEST line 2, edited.' not in by[2]['data']: bad.append('own-shape notes were not rewritten')
    return bad
