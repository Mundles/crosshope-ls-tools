# 2.6.0: LightningStep's own group note page has no box saves (only Save). Typing there now saves the note the way
# Save does, never signing (even with Sign and Lock ticked), and never over someone else's newer change.
S = None
SCRIPTS = None
R = {}

def inject(pg):
    for sc in SCRIPTS: pg.add_script_tag(content=sc)

def steps(pg):
    S['notes'][7001] = {'cid': 1, 'data': '', 'part': 'Active/Engaged', 'topic': 'IOP', 'signed': False, 'objs': set()}
    S['marks'][1] = 1
    pg.goto('https://chtc.lightningstep.com/groupnote/7001/edit'); pg.wait_for_timeout(300); inject(pg); pg.wait_for_timeout(2500)
    pg.check('#dss')  # she ticked Sign and Lock but never clicked Save
    pg.click('textarea[name=data]'); pg.keyboard.type("TEST group note text typed on LightningStep's own page.")
    pg.wait_for_timeout(6000)
    R['saved'] = S['notes'][7001]['data']; R['signed'] = S['notes'][7001]['signed']
    R['dss_posted'] = any('dss' in x for x in S.get('gn_posts', []))
    R['status'] = pg.inner_text('#lskw-status')
    S['notes'][7001]['data'] = 'Changed by someone else.'
    pg.fill('textarea[name=data]', 'TEST mine, typed after their change.'); pg.wait_for_timeout(6000)
    R['after_conflict'] = S['notes'][7001]['data']
    R['yellow'] = pg.inner_text('.lskw-box') if pg.query_selector('.lskw-box') else ''
    pg.click('.lskw-box [data-kw-put="0"]'); pg.wait_for_timeout(6000)
    R['after_mine'] = S['notes'][7001]['data']; R['signed2'] = S['notes'][7001]['signed']
    R['copies_left'] = pg.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('lskw|'))")
    print('RESULTS:', R)

def verify(S, errs):
    bad = ['page errors %s' % errs] if errs else []
    if R.get('saved') != "TEST group note text typed on LightningStep's own page.": bad.append('not saved: %r' % R.get('saved'))
    if R.get('signed') or R.get('signed2') or R.get('dss_posted'): bad.append('signed or dss sent')
    if '(not signed)' not in R.get('status', ''): bad.append('status %r' % R.get('status'))
    if R.get('after_conflict') != 'Changed by someone else.': bad.append('written over their change: %r' % R.get('after_conflict'))
    if 'Someone changed this note' not in R.get('yellow', ''): bad.append('no yellow box %r' % R.get('yellow'))
    if R.get('after_mine') != 'TEST mine, typed after their change.': bad.append('Put mine back failed %r' % R.get('after_mine'))
    if R.get('copies_left'): bad.append('copies left %s' % R.get('copies_left'))
    return bad
