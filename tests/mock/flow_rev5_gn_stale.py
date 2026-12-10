# 2.6.1 review (fresh eyes, 10 Dec 2026): group note page autosave posts the live page's stale fields other than data/topic.
S = None; SCRIPTS = None; R = {}
def inject(pg):
    for sc in SCRIPTS: pg.add_script_tag(content=sc)
def steps(pg):
    S['notes'][7001] = {'cid': 1, 'data': '', 'part': 'Active/Engaged', 'topic': 'IOP', 'signed': False, 'objs': set()}
    S['marks'][1] = 1
    pg.goto('https://chtc.lightningstep.com/groupnote/7001/edit'); pg.wait_for_timeout(300); inject(pg); pg.wait_for_timeout(2500)
    S['notes'][7001]['part'] = 'Inattentive'   # someone else (e.g. the C.A. panel) changes participation after the page loaded
    pg.click('textarea[name=data]'); pg.keyboard.type('TEST text typed on the page.')
    pg.wait_for_timeout(6000)
    R['data'] = S['notes'][7001]['data']; R['part'] = S['notes'][7001]['part']
    R['yellow'] = pg.inner_text('.lskw-box') if pg.query_selector('.lskw-box') else ''
    print('RESULTS:', R)
def verify(S, errs):
    bad = []
    if R.get('part') != 'Inattentive': bad.append("other person's participation written over: now %r (data=%r, yellow=%r)" % (R.get('part'), R.get('data'), R.get('yellow')))
    return bad
