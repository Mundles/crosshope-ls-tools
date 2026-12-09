# 2.5.9 overwrite guard (run with MANY=1 PROG=PHP). Made-up people only.
# The panel saves, then "someone else" changes Tess's note and the group's topic behind its back. The next click-out
# must not overwrite them: a yellow box says who and when; Keep mine replaces theirs, Load their version takes theirs.
S = None
R = {}

def notes(S): return {n['cid']: n for n in S['notes'].values()}

def steps(pg):
    pg.click('#lsca-btn'); pg.wait_for_timeout(800)
    pg.click('#lsca [data-prog="PHP"]'); pg.wait_for_timeout(1500)
    pg.click('#lsca-all'); pg.wait_for_timeout(300)
    pg.click('#lsca-saveatt'); pg.wait_for_timeout(6000)
    pg.fill('#lsca-topic', 'TEST topic'); pg.press('#lsca-topic', 'Tab')
    pg.fill('#lsca-group', 'TEST group text. The group did a check-in and practiced one skill together.'); pg.press('#lsca-group', 'Tab')
    pg.fill('#lsca [data-line="2"]', 'TEST line for Tess.'); pg.press('#lsca [data-line="2"]', 'Tab')
    pg.fill('#lsca [data-line="4"]', 'TEST line for Cal.'); pg.press('#lsca [data-line="4"]', 'Tab')
    pg.wait_for_timeout(9000)
    # Someone else (another panel, or LightningStep's own screen) changes Tess's note and Cal's, and the group topic.
    by = notes(S)
    by[2]['data'] = 'Written by someone else in LightningStep.'; by[2]['part'] = 'Inattentive'
    by[4]['data'] = 'Cal note changed by someone else.'
    S['sess']['topic'] = 'Topic someone else set'
    S['other_name'] = 'Connie Taute'
    # Our panel: change the group text (writes every note) and the topic, then click out.
    pg.fill('#lsca-group', 'TEST group text, second version. The group did a check-in and practiced two skills.'); pg.press('#lsca-group', 'Tab')
    pg.fill('#lsca-topic', 'TEST topic changed here'); pg.press('#lsca-topic', 'Tab')
    pg.wait_for_timeout(10000)
    R['tess_after'] = notes(S)[2]['data']; R['tess_part'] = notes(S)[2]['part']
    R['cal_after'] = notes(S)[4]['data']
    R['demo_after'] = notes(S)[1]['data']
    R['topic_after'] = S['sess']['topic']
    R['status'] = pg.inner_text('#lsca-status')
    R['boxes'] = pg.eval_on_selector_all('#lsca [id^="lsca-conf-"]', 'es=>es.map(e=>e.id+": "+e.innerText.slice(0,90))')
    # Keep mine on Tess: replaces theirs with ours.
    pg.click('#lsca [data-conf-keep="2"]'); pg.wait_for_timeout(4000)
    R['tess_keep'] = notes(S)[2]['data']
    # Load their version on Cal: our box now shows their text (not in our shape, so our line is cleared).
    pg.click('#lsca [data-conf-load="4"]'); pg.wait_for_timeout(1500)
    R['cal_box_after_load'] = pg.eval_on_selector('#lsca [data-line="4"]', 'e=>e.value')
    R['cal_note_after_load'] = notes(S)[4]['data']
    # Session: Load their version puts their topic in the box.
    pg.click('#lsca [data-conf-load="session"]'); pg.wait_for_timeout(1500)
    R['topic_box'] = pg.eval_on_selector('#lsca-topic', 'e=>e.value')
    R['status_end'] = pg.inner_text('#lsca-status')
    print('RESULTS:', R)

def verify(S, errs):
    bad = []
    if errs: bad.append('page errors %s' % errs)
    if R.get('tess_after') != 'Written by someone else in LightningStep.' or R.get('tess_part') != 'Inattentive': bad.append('Tess overwritten without asking: %r' % R.get('tess_after'))
    if R.get('cal_after') != 'Cal note changed by someone else.': bad.append('Cal overwritten without asking')
    if 'second version' not in R.get('demo_after', ''): bad.append('an untouched note did not get the new group text: %r' % R.get('demo_after'))
    if R.get('topic_after') != 'Topic someone else set': bad.append('topic overwritten without asking: %r' % R.get('topic_after'))
    if 'not saved' not in R.get('status', '').lower(): bad.append('status did not warn: %r' % R.get('status'))
    if not any('lsca-conf-2' in b and 'Connie Taute' in b and '9:42 AM' in b for b in R.get('boxes', [])): bad.append('no yellow box with who and when for Tess: %s' % R.get('boxes'))
    if 'second version' not in R.get('tess_keep', '') or 'TEST line for Tess.' not in R.get('tess_keep', ''): bad.append('Keep mine did not replace theirs: %r' % R.get('tess_keep'))
    if R.get('cal_note_after_load') != 'Cal note changed by someone else.': bad.append('Load their version changed the note')
    if R.get('cal_box_after_load') != '': bad.append('Load their version left our line in the box: %r' % R.get('cal_box_after_load'))
    if R.get('topic_box') != 'Topic someone else set': bad.append('Load their version (topic) did not load: %r' % R.get('topic_box'))
    if any(n['signed'] for n in S['notes'].values()): bad.append('a note was signed')
    return bad
