# 2.5.10 review test: Review & sign's 15-minute warning.
# (a) Connie reads a note; the C.A.'s panel autosaves it; Sign says "The note changed since you read it" but does not
#     re-run the recent check (recentChecked stays true), so no yellow box, and the next Sign signs with no confirm.
# (b) A newest audit row one minute "ahead" of the PC's clock (PC 20 s slow, HH:MM truncation) gives ago = -1, which is
#     dropped by `ago >= 0`, so the freshest edits get no warning.
from datetime import datetime, timedelta
now_ct = None  # set by run_mock.py
from zoneinfo import ZoneInfo
S = None
R = {}
ACT = {'delta': -60}
def notes(S): return {n['cid']: n for n in S['notes'].values()}
def seed(S):
    nid = 7001
    for cid in (1, 2, 3, 4):
        S['marks'][cid] = 1
        S['notes'][nid] = {'cid': cid, 'data': 'TEST group text. The group did a check-in.\n\nIndividual participation and response: TEST line %d.' % cid, 'part': 'Active/Engaged', 'topic': 'IOP', 'signed': False, 'objs': set()}; nid += 1
    S['next_note'] = nid
def steps(pg):
    import json
    dialogs = []
    pg.on('dialog', lambda d: dialogs.append(d.message[:60]))
    def act(route, req):
        t = (now_ct() + timedelta(minutes=ACT['delta'])).strftime('%Y-%m-%d %H:%M')  # 2.10.0: the practice copy's clock (pinned on closed days)
        return route.fulfill(status=200, content_type='application/json', body=json.dumps({'data': [{'created_at': t, 'name': 'Christy Test', 'description': 'Data updated'}]}))
    pg.route('**/activity/datatable/**', act)
    seed(S)
    pg.click('#lsrv-btn'); pg.wait_for_timeout(800)
    pg.click('#lsrv-find'); pg.wait_for_timeout(4000)
    pg.click('#lsrv-start'); pg.wait_for_timeout(2500)
    R['first_box'] = bool(pg.query_selector('#lsrv-recent'))
    first = pg.inner_text('#lsrv-body')[:120]
    # The C.A.'s panel autosaves this note now.
    cid = [c for c in (1, 2, 3, 4) if ('TEST line %d.' % c) in pg.inner_text('#lsrv-body')][0]
    notes(S)[cid]['data'] = 'TEST group text. The group did a check-in.\n\nIndividual participation and response: TEST line %d, half wri' % cid
    ACT['delta'] = 0
    pg.click('#lsrv-sign'); pg.wait_for_timeout(2500)
    R['msg_after_sign1'] = pg.inner_text('.lsrv-msg') if pg.query_selector('.lsrv-msg') else ''
    R['box_after_changed'] = bool(pg.query_selector('#lsrv-recent'))
    del dialogs[:]
    ACT['delta'] = 1   # (b) PC clock a little behind LightningStep's
    pg.click('#lsrv-sign'); pg.wait_for_timeout(3000)
    R['dialogs_sign2'] = list(dialogs)
    R['signed_half_written'] = notes(S)[cid]['signed']
    R['next_note_box'] = bool(pg.query_selector('#lsrv-recent'))
    print('RESULTS:', R)
def verify(S, errs):
    bad = []
    if errs: bad.append('page errors %s' % errs)
    if 'changed since you read' in R.get('msg_after_sign1', '') and not R.get('box_after_changed'):
        bad.append('BUG (a): note just changed by the C.A., Sign refused once, but no "changed X minutes ago" box')
    if R.get('signed_half_written') and not R.get('dialogs_sign2'):
        bad.append('BUG (a): the second Sign signed the half-written note with no confirm')
    if not R.get('next_note_box'):
        bad.append('BUG (b): next note last changed "1 minute in the future" (small clock skew) shows no warning')
    return bad
